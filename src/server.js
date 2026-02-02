#!/usr/bin/env node
/**
 * Agent Lightning HTTP API Server
 * 
 * A lightweight HTTP server for trace collection and conversion.
 * Uses Node.js built-in http module (no Express dependency).
 * 
 * Usage: node server.js --port 3456
 */

const http = require('http');
const { spawn } = require('child_process');
const path = require('path');

// In-memory storage
const storage = {
  traces: new Map(),
  stats: {
    tracesCreated: 0,
    spansAdded: 0,
    rewardsRecorded: 0,
    conversions: 0,
    startedAt: new Date().toISOString()
  }
};

// Parse CLI arguments
function parseArgs() {
  const args = process.argv.slice(2);
  const config = { port: 3456 };
  
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--port' || args[i] === '-p') {
      config.port = parseInt(args[i + 1], 10) || 3456;
      i++;
    } else if (args[i] === '--help' || args[i] === '-h') {
      console.log(`
Agent Lightning HTTP API Server

Usage: node server.js [options]

Options:
  --port, -p <port>  Port to listen on (default: 3456)
  --help, -h         Show this help message

Endpoints:
  GET  /health              Health check
  POST /traces              Create a new trace session
  POST /spans               Add a span to a trace
  POST /rewards             Record a reward signal
  GET  /traces/:sessionId   Get trace for a session
  POST /convert             Convert trace to Agent Lightning format
  GET  /stats               Get storage statistics

Example:
  node server.js --port 3456
`);
      process.exit(0);
    }
  }
  
  return config;
}

// Generate unique ID
function generateId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

// Parse JSON body from request
function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch (e) {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

// Send JSON response
function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data, null, 2));
}

// Route handlers
const handlers = {
  // GET /health
  'GET /health': async (req, res) => {
    sendJson(res, 200, {
      status: 'ok',
      version: '1.0.0',
      uptime: process.uptime()
    });
  },

  // POST /traces - Create new trace session
  'POST /traces': async (req, res) => {
    const body = await parseBody(req);
    const sessionId = body.sessionId || generateId();
    
    if (storage.traces.has(sessionId)) {
      // Update existing trace
      const trace = storage.traces.get(sessionId);
      if (body.metadata) {
        trace.metadata = { ...trace.metadata, ...body.metadata };
      }
      sendJson(res, 200, {
        sessionId,
        traceId: trace.traceId,
        message: 'Trace updated',
        spanCount: trace.spans.length
      });
      return;
    }
    
    const traceId = generateId();
    const trace = {
      traceId,
      sessionId,
      metadata: body.metadata || {},
      spans: [],
      rewards: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    
    storage.traces.set(sessionId, trace);
    storage.stats.tracesCreated++;
    
    sendJson(res, 201, {
      sessionId,
      traceId,
      message: 'Trace created'
    });
  },

  // POST /spans - Add span to trace
  'POST /spans': async (req, res) => {
    const body = await parseBody(req);
    
    if (!body.sessionId) {
      sendJson(res, 400, { error: 'sessionId is required' });
      return;
    }
    
    // Auto-create trace if doesn't exist
    if (!storage.traces.has(body.sessionId)) {
      storage.traces.set(body.sessionId, {
        traceId: generateId(),
        sessionId: body.sessionId,
        metadata: {},
        spans: [],
        rewards: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
      storage.stats.tracesCreated++;
    }
    
    const trace = storage.traces.get(body.sessionId);
    const spanId = generateId();
    
    const span = {
      spanId,
      kind: body.kind || 'generic',
      name: body.name || 'unnamed',
      duration: body.duration || 0,
      input: body.input,
      output: body.output,
      metadata: body.metadata || {},
      timestamp: new Date().toISOString()
    };
    
    trace.spans.push(span);
    trace.updatedAt = new Date().toISOString();
    storage.stats.spansAdded++;
    
    sendJson(res, 201, {
      spanId,
      sessionId: body.sessionId,
      spanIndex: trace.spans.length - 1,
      message: 'Span added'
    });
  },

  // POST /rewards - Record reward signal
  'POST /rewards': async (req, res) => {
    const body = await parseBody(req);
    
    if (!body.sessionId) {
      sendJson(res, 400, { error: 'sessionId is required' });
      return;
    }
    
    if (typeof body.value !== 'number') {
      sendJson(res, 400, { error: 'value (number) is required' });
      return;
    }
    
    // Auto-create trace if doesn't exist
    if (!storage.traces.has(body.sessionId)) {
      storage.traces.set(body.sessionId, {
        traceId: generateId(),
        sessionId: body.sessionId,
        metadata: {},
        spans: [],
        rewards: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
      storage.stats.tracesCreated++;
    }
    
    const trace = storage.traces.get(body.sessionId);
    const rewardId = generateId();
    
    const reward = {
      rewardId,
      value: body.value,
      source: body.source || 'unknown',
      spanId: body.spanId,
      metadata: body.metadata || {},
      timestamp: new Date().toISOString()
    };
    
    trace.rewards.push(reward);
    trace.updatedAt = new Date().toISOString();
    storage.stats.rewardsRecorded++;
    
    sendJson(res, 201, {
      rewardId,
      sessionId: body.sessionId,
      value: body.value,
      message: 'Reward recorded'
    });
  },

  // GET /traces/:sessionId - Get trace
  'GET /traces/:sessionId': async (req, res, params) => {
    const { sessionId } = params;
    
    if (!storage.traces.has(sessionId)) {
      sendJson(res, 404, { error: 'Trace not found', sessionId });
      return;
    }
    
    const trace = storage.traces.get(sessionId);
    sendJson(res, 200, trace);
  },

  // POST /convert - Convert to Agent Lightning format
  'POST /convert': async (req, res) => {
    const body = await parseBody(req);
    
    if (!body.sessionId) {
      sendJson(res, 400, { error: 'sessionId is required' });
      return;
    }
    
    if (!storage.traces.has(body.sessionId)) {
      sendJson(res, 404, { error: 'Trace not found', sessionId: body.sessionId });
      return;
    }
    
    const trace = storage.traces.get(body.sessionId);
    
    // Convert to Agent Lightning format
    // This is a simplified conversion - in production would use Python bridge
    const lightningFormat = convertToLightningFormat(trace);
    storage.stats.conversions++;
    
    sendJson(res, 200, {
      sessionId: body.sessionId,
      format: 'agent-lightning-v1',
      converted: lightningFormat,
      message: 'Converted to Agent Lightning format'
    });
  },

  // GET /stats - Storage statistics
  'GET /stats': async (req, res) => {
    const memUsage = process.memoryUsage();
    
    sendJson(res, 200, {
      ...storage.stats,
      activeSessions: storage.traces.size,
      totalSpans: Array.from(storage.traces.values()).reduce((sum, t) => sum + t.spans.length, 0),
      totalRewards: Array.from(storage.traces.values()).reduce((sum, t) => sum + t.rewards.length, 0),
      memoryMB: Math.round(memUsage.heapUsed / 1024 / 1024 * 100) / 100,
      uptime: process.uptime()
    });
  }
};

// Convert trace to Agent Lightning format
function convertToLightningFormat(trace) {
  return {
    version: '1.0',
    trace_id: trace.traceId,
    session_id: trace.sessionId,
    metadata: trace.metadata,
    trajectory: trace.spans.map((span, idx) => ({
      step: idx,
      type: span.kind,
      action: span.name,
      duration_ms: span.duration,
      input: span.input,
      output: span.output,
      timestamp: span.timestamp
    })),
    rewards: trace.rewards.map(r => ({
      value: r.value,
      source: r.source,
      step: r.spanId ? trace.spans.findIndex(s => s.spanId === r.spanId) : -1,
      timestamp: r.timestamp
    })),
    created_at: trace.createdAt,
    updated_at: trace.updatedAt
  };
}

// Route matching
function matchRoute(method, url) {
  const key = `${method} ${url}`;
  
  // Exact match
  if (handlers[key]) {
    return { handler: handlers[key], params: {} };
  }
  
  // Pattern match for /traces/:sessionId
  const traceMatch = url.match(/^\/traces\/([^\/]+)$/);
  if (traceMatch && method === 'GET') {
    return {
      handler: handlers['GET /traces/:sessionId'],
      params: { sessionId: decodeURIComponent(traceMatch[1]) }
    };
  }
  
  return null;
}

// Create server
function createServer(port) {
  const server = http.createServer(async (req, res) => {
    // CORS headers
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    
    // Handle preflight
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }
    
    // Parse URL (strip query string)
    const urlPath = req.url.split('?')[0];
    
    try {
      const route = matchRoute(req.method, urlPath);
      
      if (route) {
        await route.handler(req, res, route.params);
      } else {
        sendJson(res, 404, {
          error: 'Not found',
          path: urlPath,
          method: req.method
        });
      }
    } catch (err) {
      console.error(`Error handling ${req.method} ${urlPath}:`, err);
      sendJson(res, err.message === 'Invalid JSON' ? 400 : 500, {
        error: err.message || 'Internal server error'
      });
    }
  });
  
  server.listen(port, () => {
    console.log(`
╔══════════════════════════════════════════════════════════╗
║       Agent Lightning HTTP API Server v1.0.0             ║
╠══════════════════════════════════════════════════════════╣
║  Listening on: http://localhost:${port.toString().padEnd(25)}║
╠══════════════════════════════════════════════════════════╣
║  Endpoints:                                              ║
║    GET  /health              - Health check              ║
║    POST /traces              - Create trace session      ║
║    POST /spans               - Add span to trace         ║
║    POST /rewards             - Record reward signal      ║
║    GET  /traces/:sessionId   - Get trace                 ║
║    POST /convert             - Convert to Lightning fmt  ║
║    GET  /stats               - Storage statistics        ║
╚══════════════════════════════════════════════════════════╝
`);
  });
  
  return server;
}

// Main
if (require.main === module) {
  const config = parseArgs();
  createServer(config.port);
}

module.exports = { createServer, storage };
