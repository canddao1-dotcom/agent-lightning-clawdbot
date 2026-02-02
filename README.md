# 🔬 Agent Lightning Trace Collector

[![npm version](https://img.shields.io/npm/v/agent-lightning-traces.svg)](https://www.npmjs.com/package/agent-lightning-traces)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)
[![Tests](https://img.shields.io/badge/tests-passing-brightgreen.svg)](./test)

> **Automatic Prompt Optimization (APO) for AI Agents** — Collect traces, measure outcomes, optimize prompts.

Turn your AI agent conversations into training data. Agent Lightning Trace Collector captures every LLM call, tool execution, and user interaction, then exports them in [Agent Lightning](https://github.com/microsoft/agent-lightning) format for prompt optimization.

```
User Message → LLM Call → Tool Execution → Response
      ↓            ↓            ↓            ↓
   [TRACE]     [TRACE]      [TRACE]      [TRACE]
                    ↓
            APO Optimization
                    ↓
            Better Prompts 🚀
```

---

## ✨ Why Agent Lightning?

| Problem | Solution |
|---------|----------|
| Prompts written by intuition | **Data-driven optimization** from real usage |
| No visibility into agent behavior | **Full observability** of every decision |
| Manual prompt iteration | **Automatic prompt tuning** via APO algorithm |
| Token costs spiral up | **Identify inefficiencies** and reduce waste |

---

## 🚀 Quick Start

### Installation

```bash
npm install agent-lightning-traces
```

### 5-Line Integration

```javascript
import { startTrace, emitSpan, endTrace, flush } from 'agent-lightning-traces';

// Start tracing a conversation
const traceId = startTrace({ sessionId: 'user-123', channel: 'api' });

// Emit spans for LLM calls, tool usage, etc.
emitSpan(traceId, { name: 'llm:request', model: 'gpt-4', tokens: 150 });

// End trace and flush to disk
endTrace(traceId, { outcome: 'success', score: 0.95 });
await flush();
```

---

## 🔌 REST API

Start the trace collection server for remote agents:

```bash
npx agent-lightning-server --port 3000
```

### Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/health` | Health check |
| `POST` | `/traces` | Submit a trace |
| `POST` | `/convert` | Convert trace to Agent Lightning format |

---

## 📡 curl Examples

### Health Check

```bash
curl http://localhost:3000/health
```

```json
{
  "status": "ok",
  "version": "1.0.0",
  "uptime": 3600,
  "traces_collected": 1547
}
```

### Submit a Trace

```bash
curl -X POST http://localhost:3000/traces \
  -H "Content-Type: application/json" \
  -d '{
    "trace_id": "conv-abc123",
    "session_id": "user-456",
    "channel": "telegram",
    "model": "claude-sonnet-4-20250514",
    "messages": [
      {
        "role": "user",
        "content": "What is the weather in Tokyo?",
        "timestamp": "2025-02-03T10:00:00Z"
      },
      {
        "role": "assistant",
        "content": "Let me check that for you.",
        "timestamp": "2025-02-03T10:00:01Z",
        "tokens_in": 45,
        "tokens_out": 12,
        "tool_calls": [
          {
            "name": "web_search",
            "parameters": {"query": "weather Tokyo today"},
            "result": "Sunny, 18°C",
            "duration_ms": 230
          }
        ]
      },
      {
        "role": "assistant",
        "content": "The weather in Tokyo is sunny and 18°C.",
        "timestamp": "2025-02-03T10:00:02Z",
        "tokens_in": 85,
        "tokens_out": 28
      }
    ],
    "outcome": "success",
    "outcome_score": 1.0
  }'
```

```json
{
  "status": "accepted",
  "trace_id": "conv-abc123",
  "spans_created": 4,
  "stored_at": "data/traces/2025-02-03/conv-abc123.jsonl"
}
```

### Convert to Agent Lightning Format

```bash
curl -X POST http://localhost:3000/convert \
  -H "Content-Type: application/json" \
  -d '{
    "trace_id": "conv-abc123",
    "format": "apo"
  }'
```

```json
{
  "version": "1.0",
  "format": "agent-lightning-apo",
  "trace_id": "conv-abc123",
  "spans": [
    {
      "span_id": "s1a2b3c4",
      "name": "agent_session",
      "kind": "session",
      "start_time": "2025-02-03T10:00:00Z",
      "status": "ok",
      "attributes": {
        "session.message_count": 3,
        "session.tool_count": 1,
        "session.total_tokens": 170
      }
    },
    {
      "span_id": "s2d5e6f7",
      "parent_span_id": "s1a2b3c4",
      "name": "tool:web_search",
      "kind": "tool",
      "duration_ms": 230,
      "attributes": {
        "tool.name": "web_search",
        "tool.success": true
      }
    }
  ],
  "outcome": "success",
  "score": 1.0
}
```

### Batch Convert Directory

```bash
curl -X POST http://localhost:3000/convert \
  -H "Content-Type: application/json" \
  -d '{
    "path": "data/traces/2025-02-03/",
    "format": "apo",
    "output": "training_dataset.json"
  }'
```

```json
{
  "status": "complete",
  "traces_converted": 147,
  "output_file": "training_dataset.json",
  "stats": {
    "total_spans": 892,
    "unique_tools": ["web_search", "read", "exec"],
    "avg_tokens_per_trace": 245
  }
}
```

---

## 🏗️ Architecture

```
┌──────────────────────────────────────────────────────────────────────────┐
│                           YOUR AI AGENT                                  │
│                                                                          │
│  ┌──────────┐     ┌──────────┐     ┌──────────┐     ┌──────────┐       │
│  │  User    │────▶│   LLM    │────▶│  Tools   │────▶│ Response │       │
│  │  Input   │     │  Call    │     │ Execute  │     │  Output  │       │
│  └────┬─────┘     └────┬─────┘     └────┬─────┘     └────┬─────┘       │
│       │                │                │                │              │
│       ▼                ▼                ▼                ▼              │
│  ┌─────────────────────────────────────────────────────────────┐       │
│  │                    TRACE COLLECTOR                          │       │
│  │                                                             │       │
│  │   startTrace() ──▶ emitSpan() ──▶ emitSpan() ──▶ endTrace()│       │
│  │                                                             │       │
│  └──────────────────────────┬──────────────────────────────────┘       │
└─────────────────────────────┼────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                         TRACE STORAGE                                   │
│                                                                         │
│   data/traces/                                                          │
│   ├── 2025-02-01/                                                       │
│   │   ├── session-001.jsonl    ← Raw trace spans                       │
│   │   └── session-002.jsonl                                             │
│   ├── 2025-02-02/                                                       │
│   │   └── session-003.jsonl                                             │
│   └── ...                                                               │
│                                                                         │
└────────────────────────────┬────────────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                      SPAN CONVERTER                                     │
│                                                                         │
│   ┌─────────────┐      ┌─────────────┐      ┌─────────────┐            │
│   │   Parse     │─────▶│  Transform  │─────▶│   Export    │            │
│   │   Traces    │      │  to Spans   │      │  APO JSON   │            │
│   └─────────────┘      └─────────────┘      └─────────────┘            │
│                                                                         │
│   Input: JSONL traces         Output: Agent Lightning format            │
│                                                                         │
└────────────────────────────┬────────────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    AGENT LIGHTNING APO                                  │
│                                                                         │
│   ┌─────────────┐      ┌─────────────┐      ┌─────────────┐            │
│   │  Training   │─────▶│   Optimize  │─────▶│  Improved   │            │
│   │  Dataset    │      │   Prompts   │      │   Prompts   │            │
│   └─────────────┘      └─────────────┘      └─────────────┘            │
│                                                                         │
│   pip install agent-lightning                                           │
│   agl optimize --input dataset.json --output prompts.json               │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 📖 API Reference

### Programmatic API

#### `startTrace(options)`

Begin a new trace session.

```javascript
const traceId = startTrace({
  sessionId: 'user-123',      // Required: unique session identifier
  channel: 'telegram',        // Optional: source channel
  model: 'gpt-4',             // Optional: default model
  metadata: { userId: 'abc' } // Optional: custom metadata
});
```

#### `emitSpan(traceId, span)`

Emit a span within an active trace.

```javascript
emitSpan(traceId, {
  name: 'llm:request',           // Span name (llm:*, tool:*, user:*, etc.)
  kind: 'llm',                   // Span kind: session, llm, tool, user
  model: 'claude-sonnet-4-20250514',
  tokens_in: 150,
  tokens_out: 42,
  duration_ms: 1200,
  attributes: {                  // Optional: custom attributes
    'llm.temperature': 0.7,
    'llm.max_tokens': 4096
  }
});
```

#### `endTrace(traceId, outcome)`

End a trace and record the outcome.

```javascript
endTrace(traceId, {
  outcome: 'success',    // success | partial | failure
  score: 0.95,           // 0.0 to 1.0
  feedback: 'User goal achieved'
});
```

#### `flush()`

Flush all pending traces to disk.

```javascript
await flush(); // Call before shutdown
```

### REST API

#### `GET /health`

Returns server health and statistics.

**Response:**
```json
{
  "status": "ok",
  "version": "1.0.0",
  "uptime": 3600,
  "traces_collected": 1547,
  "storage": {
    "path": "data/traces",
    "size_mb": 42.5,
    "oldest_trace": "2025-01-15"
  }
}
```

#### `POST /traces`

Submit a complete trace.

**Request Body:**
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `trace_id` | string | Yes | Unique trace identifier |
| `session_id` | string | Yes | Session identifier |
| `channel` | string | No | Source channel (api, telegram, etc.) |
| `model` | string | No | Primary model used |
| `messages` | array | Yes | Array of message objects |
| `outcome` | string | No | success, partial, or failure |
| `outcome_score` | number | No | 0.0 to 1.0 |

**Response:**
```json
{
  "status": "accepted",
  "trace_id": "conv-abc123",
  "spans_created": 4,
  "stored_at": "data/traces/2025-02-03/conv-abc123.jsonl"
}
```

#### `POST /convert`

Convert traces to Agent Lightning format.

**Request Body:**
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `trace_id` | string | No* | Single trace to convert |
| `path` | string | No* | Directory of traces to convert |
| `format` | string | No | Output format: `apo` (default), `jsonl`, `spans` |
| `output` | string | No | Output file path |

*One of `trace_id` or `path` is required.

**Response:**
```json
{
  "version": "1.0",
  "format": "agent-lightning-apo",
  "spans": [...],
  "outcome": "success",
  "score": 0.95
}
```

---

## ⚙️ Configuration

Create `config.json` in your project root:

```json
{
  "enabled": true,
  
  "storage": {
    "path": "data/traces",
    "format": "jsonl",
    "retention": {
      "maxAgeDays": 30,
      "maxSizeGB": 5,
      "compressAfterDays": 7
    }
  },
  
  "hooks": {
    "message": true,
    "llm": true,
    "tool": true,
    "session": true
  },
  
  "capture": {
    "content": false,
    "toolParams": true,
    "toolResults": false,
    "redactPatterns": [
      "(?i)api[_-]?key",
      "(?i)password",
      "0x[a-fA-F0-9]{64}"
    ]
  },
  
  "performance": {
    "bufferSize": 100,
    "flushIntervalMs": 5000,
    "asyncWrites": true
  }
}
```

### Key Options

| Option | Default | Description |
|--------|---------|-------------|
| `storage.path` | `data/traces` | Where traces are stored |
| `storage.retention.maxAgeDays` | `30` | Auto-delete old traces |
| `capture.content` | `false` | Store raw message content (privacy!) |
| `capture.toolParams` | `true` | Store tool input parameters |
| `capture.toolResults` | `false` | Store tool output (can be large) |
| `performance.bufferSize` | `100` | Spans buffered before flush |
| `performance.flushIntervalMs` | `5000` | Auto-flush interval |

### Environment Variables

```bash
# Override config file settings
TRACE_STORAGE_PATH=/var/log/traces
TRACE_VERBOSE=true
TRACE_RETENTION_DAYS=7
```

---

## 🎯 Running APO Optimization

### Step 1: Collect Traces

Run your agent with tracing enabled. Traces accumulate automatically.

```bash
# Check collected traces
ls data/traces/
# 2025-02-01/  2025-02-02/  2025-02-03/

wc -l data/traces/2025-02-03/*.jsonl
# 147 conversations today
```

### Step 2: Label Outcomes

Create `outcomes.json` mapping trace IDs to results:

```json
{
  "trace-001": ["success", 1.0, "Perfect execution"],
  "trace-002": ["partial", 0.6, "Needed one retry"],
  "trace-003": ["failure", 0.0, "Wrong tool selected"]
}
```

> 💡 **Tip:** Automate labeling using reward functions or user feedback signals.

### Step 3: Export for APO

```bash
# Using the REST API
curl -X POST http://localhost:3000/convert \
  -H "Content-Type: application/json" \
  -d '{"path": "data/traces/", "format": "apo", "output": "dataset.json"}'

# Or using the Python bridge
python span_converter.py ./data/traces/ dataset.json --format=apo --outcomes=outcomes.json
```

### Step 4: Run Agent Lightning

```bash
pip install agent-lightning

agl optimize \
  --input dataset.json \
  --output optimized_prompts.json \
  --iterations 50 \
  --metric accuracy
```

### Step 5: Apply Optimized Prompts

Review `optimized_prompts.json` and update your agent's system prompts!

---

## 📊 Trace Format

### Input Trace Schema

```json
{
  "trace_id": "string",
  "session_id": "string", 
  "channel": "telegram | discord | api | ...",
  "model": "gpt-4 | claude-sonnet-4-20250514 | ...",
  "start_time": "ISO8601",
  "end_time": "ISO8601",
  "messages": [
    {
      "role": "user | assistant | system",
      "content": "string",
      "timestamp": "ISO8601",
      "tokens_in": 0,
      "tokens_out": 0,
      "tool_calls": [
        {
          "name": "tool_name",
          "parameters": {},
          "result": "string | object",
          "duration_ms": 0,
          "success": true
        }
      ]
    }
  ],
  "outcome": "success | partial | failure",
  "outcome_score": 0.0
}
```

### Output Span Schema (Agent Lightning)

```json
{
  "span_id": "string",
  "trace_id": "string",
  "parent_span_id": "string | null",
  "name": "agent_session | llm:request | tool:name | user_input",
  "kind": "session | llm | tool | user",
  "start_time": "ISO8601",
  "end_time": "ISO8601",
  "status": "ok | error",
  "attributes": {
    "session.id": "string",
    "session.channel": "string",
    "llm.model": "string",
    "llm.tokens_in": 0,
    "llm.tokens_out": 0,
    "tool.name": "string",
    "tool.success": true
  }
}
```

---

## 🔒 Privacy & Security

- **Content is off by default** — Set `capture.content: true` to store messages
- **Automatic redaction** — Patterns like API keys, passwords, private keys are redacted
- **Local storage only** — Traces stay on your machine unless you export them
- **Retention limits** — Auto-delete old traces to manage disk space

### Custom Redaction Patterns

```json
{
  "capture": {
    "redactPatterns": [
      "(?i)api[_-]?key[\"']?\\s*[:=]",
      "(?i)bearer\\s+[a-zA-Z0-9\\-._~+/]+=*",
      "0x[a-fA-F0-9]{64}",
      "your-custom-pattern"
    ]
  }
}
```

---

## 🧪 Testing

```bash
# Run tests
npm test

# Run with coverage
npm run test:coverage

# Test trace submission
curl -X POST http://localhost:3000/traces \
  -H "Content-Type: application/json" \
  -d '{"trace_id":"test-001","session_id":"test","messages":[]}'
```

---

## 📚 Related Projects

- [Agent Lightning](https://github.com/microsoft/agent-lightning) — Microsoft's APO algorithm
- [Agent Lightning Docs](https://microsoft.github.io/agent-lightning/) — Full documentation
- [APO Paper](https://arxiv.org/abs/2508.03680) — Research paper on Automatic Prompt Optimization
- [OpenTelemetry](https://opentelemetry.io/) — Observability standards

---

## 🤝 Contributing

Contributions welcome! Please read [CONTRIBUTING.md](./CONTRIBUTING.md) first.

```bash
# Clone and install
git clone https://github.com/your-org/agent-lightning-traces.git
cd agent-lightning-traces
npm install

# Run in development
npm run dev

# Run tests
npm test
```

---

## 📄 License

MIT License — see [LICENSE](./LICENSE) for details.

---

## 🙏 Credits

Built on top of [Microsoft's Agent Lightning](https://github.com/microsoft/agent-lightning) framework for Automatic Prompt Optimization.

> "The best prompts aren't written — they're discovered from data."

---

<p align="center">
  <sub>Made with ⚡ for AI agents that learn</sub>
</p>
