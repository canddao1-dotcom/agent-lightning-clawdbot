/**
 * @canddao/agent-lightning-clawdbot
 * 
 * Agent Lightning tracing integration for Clawdbot.
 * Provides OpenTelemetry-compatible telemetry with RL reward signals.
 * 
 * @module @canddao/agent-lightning-clawdbot
 * @example
 * // Quick start with Clawdbot adapter
 * const adapter = require('@canddao/agent-lightning-clawdbot/adapter');
 * 
 * await adapter.initialize({ enabled: true });
 * await adapter.onSessionStart('session-123', { channel: 'telegram' });
 * // ... your agent code ...
 * await adapter.onSessionEnd('session-123');
 * 
 * @example
 * // Full control with bootstrap
 * const { initialize, shutdown } = require('@canddao/agent-lightning-clawdbot');
 * 
 * const modules = await initialize();
 * const trace = await modules.startTrace({ sessionId: 'my-session' });
 * // ... emit spans, record rewards ...
 * await shutdown();
 */

// Re-export all modules for convenient access

// Clawdbot Adapter - Primary high-level API
const adapter = require('./clawdbot-adapter.js');

// Bootstrap - Lifecycle management
const bootstrap = require('./bootstrap.js');

// Core tracing modules
const toolTracer = require('./tool-tracer.js');
const rewardCollector = require('./reward-collector.js');
const traceStorage = require('./trace-storage.js');
const configLoader = require('./config-loader.js');

// Note: trace-emitter uses ESM exports, load dynamically
let _traceEmitter = null;

/**
 * Get the trace emitter module (lazy-loaded ESM)
 * @returns {Promise<Object>}
 */
async function getTraceEmitter() {
  if (!_traceEmitter) {
    _traceEmitter = await import('./trace-emitter.js');
  }
  return _traceEmitter;
}

// ============================================================================
// Exports
// ============================================================================

module.exports = {
  // Lifecycle
  initialize: bootstrap.initialize,
  shutdown: bootstrap.shutdown,
  getHealth: bootstrap.getHealth,
  getModules: bootstrap.getModules,
  isInitialized: bootstrap.isInitialized,
  
  // Configuration
  loadConfig: bootstrap.loadConfig,
  getConfig: bootstrap.getConfig,
  getDefaults: configLoader.getDefaults,
  validateConfig: configLoader.validateConfig,
  
  // Clawdbot Adapter (recommended high-level API)
  adapter,
  
  // Core modules
  toolTracer,
  rewardCollector,
  traceStorage,
  configLoader,
  
  // Async loader for ESM trace-emitter
  getTraceEmitter,
  
  // Direct re-exports for convenience
  
  // From tool-tracer
  wrapTool: toolTracer.wrapTool,
  wrapAllTools: toolTracer.wrapAllTools,
  wrapFunction: toolTracer.wrapFunction,
  createTracedRegistry: toolTracer.createTracedRegistry,
  setEmitters: toolTracer.setEmitters,
  addEmitter: toolTracer.addEmitter,
  createFileEmitter: toolTracer.createFileEmitter,
  createBufferEmitter: toolTracer.createBufferEmitter,
  
  // From reward-collector
  recordTxOutcome: rewardCollector.recordTxOutcome,
  recordUserFeedback: rewardCollector.recordUserFeedback,
  recordEfficiency: rewardCollector.recordEfficiency,
  computeReward: rewardCollector.computeReward,
  loadRewards: rewardCollector.loadRewards,
  getRewardStats: rewardCollector.getRewardStats,
  SKILL_WEIGHTS: rewardCollector.SKILL_WEIGHTS,
  
  // From trace-storage
  getTraceStorage: traceStorage.getTraceStorage,
  appendSpan: traceStorage.appendSpan,
  rotateOldTraces: traceStorage.rotateOldTraces,
  getStorageStats: traceStorage.getStorageStats,
};
