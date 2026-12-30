const express = require('express');
const { isEphemeralSigningKey } = require('../utils/a2aSigning');
const { A2ACardError, buildTwinAgentCard } = require('../services/a2aCardService');
const { a2aDiscoveryLimiter, a2aRpcLimiter } = require('../middlewares/rateLimiters');
const {
  A2A_METHODS,
  jsonRpcEnvelopeSchema,
  messageSendParamsSchema,
  tasksGetParamsSchema,
  tasksCancelParamsSchema,
  formatFirstZodError,
} = require('../schemas/a2aSchemas');
const {
  A2A_ERROR_CODES,
  A2ARpcError,
  buildJsonRpcSuccess,
  buildJsonRpcError,
  executeTwinA2AMessage,
  executeTwinA2AStream,
  getTwinA2ATask,
  cancelTwinA2ATask,
  executePlatformA2AMessage,
  executePlatformA2AStream,
} = require('../services/a2aTaskService');

const router = express.Router();

const sendMethodNotAllowed = (res) =>
  res.status(405).json(
    buildJsonRpcError(
      null,
      -32000,
      'Method not allowed. Use POST for A2A JSON-RPC requests.'
    )
  );

const parseJsonRpcEnvelope = (body) => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return {
      error: {
        httpStatus: 400,
        payload: buildJsonRpcError(
          null,
          A2A_ERROR_CODES.INVALID_REQUEST,
          'Invalid Request: body must be a JSON-RPC 2.0 object.'
        ),
      },
    };
  }

  const parsedEnvelope = jsonRpcEnvelopeSchema.safeParse(body);
  if (!parsedEnvelope.success) {
    const safeId =
      typeof body.id === 'string' || (typeof body.id === 'number' && Number.isFinite(body.id))
        ? body.id
        : null;
    return {
      error: {
        httpStatus: 400,
        payload: buildJsonRpcError(
          safeId,
          A2A_ERROR_CODES.INVALID_REQUEST,
          formatFirstZodError(parsedEnvelope.error, 'Invalid JSON-RPC 2.0 request envelope.')
        ),
      },
    };
  }

  if (!A2A_METHODS.includes(parsedEnvelope.data.method)) {
    return {
      error: {
        httpStatus: 200,
        payload: buildJsonRpcError(
          parsedEnvelope.data.id,
          A2A_ERROR_CODES.METHOD_NOT_FOUND,
          `Method "${parsedEnvelope.data.method}" is not supported.`
        ),
      },
    };
  }

  return { envelope: parsedEnvelope.data };
};

const createSseController = (req, res, rpcId) => {
  let started = false;
  let disconnected = false;

  res.on('close', () => {
    if (!res.writableEnded) {
      disconnected = true;
    }
  });
  req.on('aborted', () => {
    disconnected = true;
  });

  const ensureStarted = () => {
    if (started || res.headersSent) {
      return;
    }
    started = true;
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();
  };

  const emit = async (eventPayload) => {
    if (disconnected || res.writableEnded || res.destroyed) {
      return;
    }
    ensureStarted();
    res.write(`data: ${JSON.stringify(buildJsonRpcSuccess(rpcId, eventPayload))}\n\n`);
  };

  const finish = () => {
    if (started && !res.writableEnded && !res.destroyed) {
      res.end();
    }
  };

  return {
    emit,
    finish,
    hasStarted: () => started,
  };
};

const handleRpcException = (res, rpcId, err, next) => {
  if (err instanceof A2ARpcError) {
    return res
      .status(err.httpStatus || 200)
      .json(buildJsonRpcError(rpcId, err.code, err.message, err.data));
  }
  console.error('A2A RPC error:', err?.message || 'Unknown error');
  if (!res.headersSent) {
    return res
      .status(500)
      .json(
        buildJsonRpcError(rpcId, A2A_ERROR_CODES.INTERNAL_ERROR, 'Internal server error.')
      );
  }
  return next(err);
};

const handleTwinAgentCard = async (req, res, next) => {
  try {
    const signedCard = await buildTwinAgentCard(req.params.slug, req);
    res.setHeader(
      'Cache-Control',
      isEphemeralSigningKey() ? 'no-store' : 'public, max-age=60, must-revalidate'
    );
    return res.status(200).json(signedCard);
  } catch (err) {
    if (err instanceof A2ACardError) {
      return res.status(err.statusCode).json({
        success: false,
        code: err.code,
        message: err.message,
        error: err.message,
      });
    }
    return next(err);
  }
};

const handlePlatformRpc = async (req, res, next) => {
  const { envelope, error } = parseJsonRpcEnvelope(req.body);
  if (error) {
    return res.status(error.httpStatus).json(error.payload);
  }

  const { id: rpcId, method, params } = envelope;

  if (method !== 'message/send' && method !== 'message/stream') {
    return res
      .status(200)
      .json(
        buildJsonRpcError(
          rpcId,
          A2A_ERROR_CODES.METHOD_NOT_FOUND,
          `Method "${method}" is not supported on the platform discovery endpoint.`
        )
      );
  }

  const parsedParams = messageSendParamsSchema.safeParse(params);
  if (!parsedParams.success) {
    return res
      .status(200)
      .json(
        buildJsonRpcError(
          rpcId,
          A2A_ERROR_CODES.INVALID_PARAMS,
          formatFirstZodError(parsedParams.error, 'Invalid message parameters.')
        )
      );
  }

  if (method === 'message/stream') {
    const sse = createSseController(req, res, rpcId);
    try {
      await executePlatformA2AStream({
        params: parsedParams.data,
        req,
        emit: sse.emit,
      });
      sse.finish();
      return undefined;
    } catch (err) {
      if (sse.hasStarted()) {
        sse.finish();
        return undefined;
      }
      return handleRpcException(res, rpcId, err, next);
    }
  }

  try {
    const result = await executePlatformA2AMessage({
      params: parsedParams.data,
      req,
    });
    return res.status(200).json(buildJsonRpcSuccess(rpcId, result));
  } catch (err) {
    return handleRpcException(res, rpcId, err, next);
  }
};

const handleTwinRpc = async (req, res, next) => {
  const { envelope, error } = parseJsonRpcEnvelope(req.body);
  if (error) {
    return res.status(error.httpStatus).json(error.payload);
  }

  const { id: rpcId, method, params } = envelope;
  const slug = req.params.slug;

  try {
    if (method === 'message/send') {
      const parsedParams = messageSendParamsSchema.safeParse(params);
      if (!parsedParams.success) {
        return res
          .status(200)
          .json(
            buildJsonRpcError(
              rpcId,
              A2A_ERROR_CODES.INVALID_PARAMS,
              formatFirstZodError(parsedParams.error, 'Invalid message parameters.')
            )
          );
      }
      const task = await executeTwinA2AMessage({ slug, params: parsedParams.data });
      return res.status(200).json(buildJsonRpcSuccess(rpcId, task));
    }

    if (method === 'message/stream') {
      const parsedParams = messageSendParamsSchema.safeParse(params);
      if (!parsedParams.success) {
        return res
          .status(200)
          .json(
            buildJsonRpcError(
              rpcId,
              A2A_ERROR_CODES.INVALID_PARAMS,
              formatFirstZodError(parsedParams.error, 'Invalid message parameters.')
            )
          );
      }
      const sse = createSseController(req, res, rpcId);
      try {
        await executeTwinA2AStream({
          slug,
          params: parsedParams.data,
          emit: sse.emit,
        });
        sse.finish();
        return undefined;
      } catch (err) {
        if (sse.hasStarted()) {
          sse.finish();
          return undefined;
        }
        return handleRpcException(res, rpcId, err, next);
      }
    }

    if (method === 'tasks/get') {
      const parsedParams = tasksGetParamsSchema.safeParse(params);
      if (!parsedParams.success) {
        return res
          .status(200)
          .json(
            buildJsonRpcError(
              rpcId,
              A2A_ERROR_CODES.INVALID_PARAMS,
              formatFirstZodError(parsedParams.error, 'Invalid tasks/get parameters.')
            )
          );
      }
      const task = await getTwinA2ATask({
        slug,
        id: parsedParams.data.id,
        historyLength: parsedParams.data.historyLength,
      });
      return res.status(200).json(buildJsonRpcSuccess(rpcId, task));
    }

    if (method === 'tasks/cancel') {
      const parsedParams = tasksCancelParamsSchema.safeParse(params);
      if (!parsedParams.success) {
        return res
          .status(200)
          .json(
            buildJsonRpcError(
              rpcId,
              A2A_ERROR_CODES.INVALID_PARAMS,
              formatFirstZodError(parsedParams.error, 'Invalid tasks/cancel parameters.')
            )
          );
      }
      const task = await cancelTwinA2ATask({
        slug,
        id: parsedParams.data.id,
      });
      return res.status(200).json(buildJsonRpcSuccess(rpcId, task));
    }

    return res
      .status(200)
      .json(
        buildJsonRpcError(
          rpcId,
          A2A_ERROR_CODES.METHOD_NOT_FOUND,
          `Method "${method}" is not supported.`
        )
      );
  } catch (err) {
    return handleRpcException(res, rpcId, err, next);
  }
};

router.get('/:slug/.well-known/agent-card.json', a2aDiscoveryLimiter, handleTwinAgentCard);
router.get('/:slug/.well-known/agent.json', a2aDiscoveryLimiter, handleTwinAgentCard);

router.post('/', a2aRpcLimiter, handlePlatformRpc);
router.all('/', (_req, res) => sendMethodNotAllowed(res));

router.post('/:slug', a2aRpcLimiter, handleTwinRpc);
router.all('/:slug', (_req, res) => sendMethodNotAllowed(res));

module.exports = router;
