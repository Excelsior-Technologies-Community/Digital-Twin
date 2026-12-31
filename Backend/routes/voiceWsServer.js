const { WebSocketServer } = require('ws');
const { createVoiceSession } = require('../services/voiceLiveService');

const VOICE_PATH_PATTERN = /^\/ws\/voice\/([a-z0-9-]{1,120})$/;
const MAX_CONCURRENT_PER_IP = 2;
const MAX_CONNECTIONS_PER_WINDOW = 10;
const RATE_WINDOW_MS = 15 * 60 * 1000;

const writeHttpRejection = (socket, statusCode, statusText, message) => {
  if (socket.destroyed) return;
  const body = JSON.stringify({ success: false, error: message, message });
  socket.write(
    `HTTP/1.1 ${statusCode} ${statusText}\r\n` +
      'Content-Type: application/json\r\n' +
      `Content-Length: ${Buffer.byteLength(body)}\r\n` +
      'Connection: close\r\n\r\n' +
      body
  );
  socket.destroy();
};

const resolveClientIp = (req) => {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
};

const isOriginAllowed = (req, allowedOrigins) => {
  const origin = req.headers.origin;
  if (!origin) {
    if (process.env.NODE_ENV !== 'production') {
      return true;
    }
    const host = String(req.headers.host || '').trim().toLowerCase();
    return host.startsWith('localhost') || host.startsWith('127.0.0.1');
  }

  const normalizedOrigin = String(origin).trim().replace(/\/+$/, '');
  if (Array.isArray(allowedOrigins) && allowedOrigins.includes(normalizedOrigin)) {
    return true;
  }

  const host = String(req.headers.host || '').trim();
  if (host) {
    if (normalizedOrigin === `http://${host}` || normalizedOrigin === `https://${host}`) {
      return true;
    }
  }

  return false;
};

const attachVoiceWebSocketServer = (httpServer, { allowedOrigins = [] } = {}) => {
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 128 * 1024,
  });

  const activeByIp = new Map();
  const historyByIp = new Map();
  const activeSockets = new Set();

  const pruneHistory = (ip, now) => {
    const entries = historyByIp.get(ip) || [];
    const fresh = entries.filter((ts) => now - ts < RATE_WINDOW_MS);
    if (fresh.length > 0) {
      historyByIp.set(ip, fresh);
    } else {
      historyByIp.delete(ip);
    }
    return fresh;
  };

  const handleUpgrade = (req, socket, head) => {
    let parsedUrl;
    try {
      parsedUrl = new URL(req.url || '/', 'http://localhost');
    } catch {
      return;
    }

    const match = VOICE_PATH_PATTERN.exec(parsedUrl.pathname);
    if (!match) {
      return;
    }

    if (!isOriginAllowed(req, allowedOrigins)) {
      writeHttpRejection(socket, 403, 'Forbidden', 'Origin not allowed for voice WebSocket.');
      return;
    }

    const clientIp = resolveClientIp(req);
    const now = Date.now();
    const recentConnections = pruneHistory(clientIp, now);
    if (recentConnections.length >= MAX_CONNECTIONS_PER_WINDOW) {
      writeHttpRejection(
        socket,
        429,
        'Too Many Requests',
        'Too many voice session attempts. Please wait a few minutes and try again.'
      );
      return;
    }

    const currentActive = activeByIp.get(clientIp) || 0;
    if (currentActive >= MAX_CONCURRENT_PER_IP) {
      writeHttpRejection(
        socket,
        429,
        'Too Many Requests',
        'Maximum concurrent voice sessions reached for this IP.'
      );
      return;
    }

    recentConnections.push(now);
    historyByIp.set(clientIp, recentConnections);
    activeByIp.set(clientIp, currentActive + 1);

    const slug = match[1];
    const visitorName = parsedUrl.searchParams.get('visitorName') || undefined;

    wss.handleUpgrade(req, socket, head, (ws) => {
      activeSockets.add(ws);
      let released = false;
      const releaseIpSlot = () => {
        if (released) return;
        released = true;
        activeSockets.delete(ws);
        const remaining = (activeByIp.get(clientIp) || 1) - 1;
        if (remaining <= 0) {
          activeByIp.delete(clientIp);
        } else {
          activeByIp.set(clientIp, remaining);
        }
      };

      ws.on('close', releaseIpSlot);
      ws.on('error', releaseIpSlot);

      createVoiceSession({
        slug,
        visitorName,
        clientWs: ws,
        onClose: releaseIpSlot,
      }).catch((err) => {
        console.error('Voice session initialization error:', err?.message || 'Unknown error');
        releaseIpSlot();
        if (ws.readyState === ws.OPEN) {
          ws.close(4500, 'Initialization error');
        }
      });
    });
  };

  httpServer.on('upgrade', handleUpgrade);

  const closeAll = () => {
    httpServer.removeListener('upgrade', handleUpgrade);
    for (const ws of activeSockets) {
      try {
        ws.close(1001, 'Server shutting down');
      } catch {}
    }
    try {
      wss.close();
    } catch {}
  };

  return { wss, closeAll };
};

module.exports = {
  attachVoiceWebSocketServer,
};
