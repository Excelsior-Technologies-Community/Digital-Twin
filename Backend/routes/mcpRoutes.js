const express = require('express');
const { StreamableHTTPServerTransport } = require('@modelcontextprotocol/sdk/server/streamableHttp.js');
const { createDigitalTwinMcpServer } = require('../mcp/digitalTwinMcpServer');

const router = express.Router();

const sendMethodNotAllowed = (res) =>
  res.status(405).json({
    jsonrpc: '2.0',
    error: {
      code: -32000,
      message: 'Method not allowed. Use POST /mcp for stateless Streamable HTTP requests.',
    },
    id: null,
  });

router.post('/', async (req, res) => {
  const server = createDigitalTwinMcpServer();
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
  });

  let isClosed = false;
  const cleanup = () => {
    if (isClosed) return;
    isClosed = true;
    Promise.resolve(transport.close()).catch(() => {});
    Promise.resolve(server.close()).catch(() => {});
  };

  res.on('close', cleanup);

  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (err) {
    console.error('MCP request error:', err?.message || 'Unknown error');
    cleanup();
    if (!res.headersSent) {
      return res.status(500).json({
        jsonrpc: '2.0',
        error: {
          code: -32603,
          message: 'Internal server error',
        },
        id: null,
      });
    }
  }
  return undefined;
});

router.get('/', (_req, res) => sendMethodNotAllowed(res));
router.delete('/', (_req, res) => sendMethodNotAllowed(res));

module.exports = router;
