# FoulingPaper Miner

Extract structured antifouling / biofouling literature records from research-paper PDFs — automatically, with an LLM, and without inventing values the paper does not state.

**Live demo:** https://miner.jassyhong.top — click **Try the demo** on the Upload page to run the full flow with no API key (a pre-extracted record from a real published paper, clearly labelled DEMO).

## What it does

Marine biofouling researchers still copy coating data out of PDFs by hand: binder resin, active agent and loading, substrate, test organisms, immersion duration, fouling outcome, release rate, adhesion strength, contact angle… FoulingPaper Miner turns that into one upload:

1. Upload one or more paper PDFs.
2. The server extracts the full text and sends it to an LLM in overlapping chunks (see below).
3. The model returns one structured record per paper against a fixed 25-field schema (bibliographic data, coating system, test setup, results, assessment). Fields the paper does not state stay `null` — the extractor is instructed never to invent or infer values.
4. Review and edit records in the library, search and filter them, and export to CSV or JSON for your own analysis.

## Starting point and what changed during Merry Shipmas

This project started as a prototype built during **Kiroween 2026** (early December 2026): a local-first, single-user tool — React + Vite frontend, Node/Express backend, SQLite storage, PDF text extraction, and single-call LLM extraction truncated to the first 12,000 characters of each paper.

During **Merry Shipmas** (Dec 12–20, 2026) it was turned into a public, hireable agent service:

- **Chunked full-text extraction** — papers are split into overlapping 10,000-character chunks, extracted per chunk, and merged (first non-null scalar wins; arrays are unioned and de-duplicated). A 67,475-character paper that was previously 18% covered is now extracted end to end.
- **Public deployment** at https://miner.jassyhong.top with a no-key demo mode, so anyone can try the flow before bringing their own LLM key.
- **Bring-your-own-key, browser-only** — visitor LLM keys live in the visitor's browser localStorage and are sent per request; they are never stored server-side.
- **Nebius Token Factory support** — extraction can run on open models served by Nebius Token Factory (OpenAI-compatible API); see Configuration.
- **Agentverse agent** — the extractor is also exposed as a Fetch.ai agent on Agentverse, callable from ASI:One (link in the Shipmas submission).
- **Service-status banner** — added after tester feedback during a hosting outage, so backend failures are shown clearly with a retry instead of failing silently.

## Quick start

```bash
# 1. Install dependencies and build the frontend
npm run setup

# 2. Start the server (serves the built frontend + API on port 3001)
npm start
```

Then open <http://localhost:3001> in your browser.

## Configuration

Go to **Settings** in the app and set your LLM endpoint, API key, and model. Any OpenAI-compatible chat-completions endpoint works (OpenAI, Groq, Ollama, …). In the public deployment the key is stored only in your browser; in a local install it is stored in `server/data/library.db` on your machine and sent only to the endpoint you configure.

### Nebius Token Factory

Extraction also runs on open-weight models via [Nebius Token Factory](https://tokenfactory.nebius.com) (OpenAI-compatible):

- Endpoint: `https://api.tokenfactory.nebius.com/v1/chat/completions`
- Model: e.g. `Qwen/Qwen3-30B-A3B-Instruct-2507` (model catalogue changes often — check `GET https://api.tokenfactory.nebius.com/v1/models` for the current list)
- API key: your Nebius Token Factory key

The server-side extraction code is provider-agnostic: `server/src/extract.js` posts `{model, messages, temperature: 0}` with a Bearer key to whatever endpoint is configured, so switching providers is a settings change, not a code change.

## Stack

| Layer | Tech |
|-------|------|
| Frontend | React 18 + React Router 6 + Vite |
| Backend | Node 20+ / Express 4 |
| Storage | SQLite via better-sqlite3 |
| PDF text | pdf-parse |
| LLM | User-configured OpenAI-compatible API (incl. Nebius Token Factory) |
| Agent | Fetch.ai uAgents on Agentverse (ASI:One callable) |

## API

| Endpoint | Description |
|----------|-------------|
| `GET /api/health` | Health check |
| `POST /api/upload` | Upload PDFs (`pdfs` multipart field); LLM config via `x-llm-endpoint` / `x-llm-api-key` / `x-llm-model` headers; returns `{job_id}` |
| `GET /api/upload/progress/:jobId` | SSE progress stream |
| `GET /api/records` · `GET /api/records/:id` | List / fetch records |
| `POST /api/records` · `PUT /api/records/:id` · `DELETE /api/records/:id` | Create / edit / delete |
| `GET /api/export/csv` · `GET /api/export/json` | Export the library |
| `GET /api/demo` · `POST /api/demo/run` | No-key demo record |


## MCP Server

FoulingPaper Miner is also available as a [Model Context Protocol](https://modelcontextprotocol.io) server, so MCP clients (Claude, Cursor, Cline, …) can search the record library and run extractions directly:

```
https://mcp.jassyhong.top/gradio_api/mcp/sse
```

| Tool | Description | API key |
|------|-------------|---------|
| `search_records` | Search the library of structured antifouling-paper records (free text + organism / resin / active-agent / year filters) | No |
| `get_record` | Fetch one full record by id | No |
| `get_demo_paper` | Get the pre-extracted demo record (a real published paper) | No |
| `extract_paper_text` | Extract a structured record from paper text against the same 25-field schema; unstated fields stay `null` | Bring your own OpenAI-compatible key (passed per call, never stored) |

**Cursor / Cline** — add a remote MCP server with the URL above, or in config:

```json
{
  "mcpServers": {
    "foulingpaper-miner": {
      "url": "https://mcp.jassyhong.top/gradio_api/mcp/sse"
    }
  }
}
```

**Claude Desktop** — bridge with `mcp-remote`:

```json
{
  "mcpServers": {
    "foulingpaper-miner": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "https://mcp.jassyhong.top/gradio_api/mcp/sse"]
    }
  }
}
```

Built with Gradio (`mcp_server=True`) as the Unit 2–3 project for the Hugging Face × Anthropic MCP Course.

## Data location

`server/data/library.db` — SQLite database (records + settings)
`server/data/uploads/` — uploaded PDFs (kept for reference)

## Schema

See `SPEC.md` for the full record schema.

## Notes

- One sample record is seeded on first run, clearly labelled **SAMPLE**. Delete it once you have real records.
- No OCR: text-based PDFs only.
- The public demo database is shared and unauthenticated — do not upload anything private to the live site. Run it locally for real work.
