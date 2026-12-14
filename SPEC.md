# FoulingPaper Miner — spec

Purpose: turn antifouling / biofouling research-paper PDFs into structured,
searchable literature records for a PhD thesis literature base. Local-first,
single user, no account system.

## Core flow
1. Upload one or more paper PDFs.
2. Extract full text from each PDF.
3. An LLM (user-supplied API key, configurable endpoint/model in Settings)
   extracts one structured record per paper using the fixed schema below.
4. User reviews / edits each record; records save to a local library (SQLite).
5. Library supports search + filter; export to CSV and JSON.

## Record schema
- Bibliographic: title, authors[], year, journal, doi
- Coating system: binder_resin, active_agent, agent_loading, additives[],
  substrate, application_method
- Test setup: organisms[], test_type (lab | field | both), immersion_mode
  (static | dynamic), duration, test_location, conditions_notes
- Results: fouling_outcome (rating / coverage summary), release_rate,
  adhesion_strength, contact_angle, key_results[] (quantitative outcomes
  in the paper's own numbers)
- Assessment: limitations, relevance_tags[], one_sentence_summary

Fields the paper does not state stay null — the extractor must never invent
values. Every extracted record keeps a link to its source PDF filename.

## Screens
- Library: table of records, full-text search, filter by organism / resin /
  active agent / year; row click opens detail.
- Record detail: grouped fields, inline edit, save.
- Upload: drag-and-drop PDFs, per-file progress (parsing → extracting → done /
  error), then jumps to the new record for review.
- Settings: LLM endpoint, API key (stored locally only), model name.

## Stack
React + Vite frontend, Node + Express backend, SQLite storage, pdf text
extraction on the backend. Runs locally with one start command.

## Non-goals
No login/auth, no cloud deployment, no multi-user, no reference-manager
sync (Zotero etc.), no OCR for scanned PDFs in v1.
