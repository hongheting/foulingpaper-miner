import React, { useState, useEffect } from 'react';
import { loadLlmSettings, saveLlmSettings } from '../api.js';

// Nebius Token Factory preset (OpenAI-compatible). Fills endpoint + model;
// the visitor pastes their own Nebius API key (localStorage only).
// Model id is editable — Token Factory's catalog rotates, so verify the
// current id via GET https://api.tokenfactory.nebius.com/v1/models.
const NEBIUS_PRESET = {
  llm_endpoint: 'https://api.tokenfactory.nebius.com/v1/chat/completions',
  llm_model: 'Qwen/Qwen3-30B-A3B-Instruct-2507',
};

export default function Settings() {
  const [form, setForm] = useState({
    llm_endpoint: '',
    llm_api_key: '',
    llm_model: '',
  });
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const s = loadLlmSettings();
    setForm({
      llm_endpoint: s.llm_endpoint || '',
      llm_api_key: s.llm_api_key || '',
      llm_model: s.llm_model || '',
    });
  }, []);

  function handleChange(k, v) {
    setForm(f => ({ ...f, [k]: v }));
  }

  function handleSave(e) {
    e.preventDefault();
    saveLlmSettings(form);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  }

  return (
    <div className="page">
      <h1 style={{ fontSize: 20, fontWeight: 700, marginBottom: 20 }}>Settings</h1>

      {saved && <div className="alert success mb-3">Settings saved in this browser.</div>}

      <div className="card" style={{ maxWidth: 560 }}>
        <div className="section-title">LLM Configuration (bring your own key)</div>
        <div className="alert info mb-4">
          Your API key is stored only in this browser (localStorage) and sent
          with your upload requests. It is never stored on the server.
          No key? Use the <a href="/upload">no-key demo</a> instead.
        </div>

        <div className="mb-4">
          <button
            type="button"
            onClick={() => setForm(f => ({ ...f, ...NEBIUS_PRESET }))}
          >
            Use Nebius Token Factory preset
          </button>
          <span className="text-sm text-muted" style={{ marginLeft: 8 }}>
            Fills the Token Factory endpoint + model; paste your own Nebius API key below.
          </span>
        </div>

        <form onSubmit={handleSave}>
          <div className="form-group mb-3">
            <label>Endpoint URL</label>
            <input
              type="url"
              placeholder="https://api.openai.com/v1/chat/completions"
              value={form.llm_endpoint}
              onChange={e => handleChange('llm_endpoint', e.target.value)}
            />
            <span className="text-sm text-muted">
              Defaults to <code>https://api.openai.com/v1/chat/completions</code> if left blank.
              Any OpenAI-compatible endpoint works.
            </span>
          </div>

          <div className="form-group mb-3">
            <label>API Key</label>
            <input
              type="password"
              placeholder="sk-…"
              value={form.llm_api_key}
              onChange={e => handleChange('llm_api_key', e.target.value)}
              autoComplete="off"
            />
          </div>

          <div className="form-group mb-4">
            <label>Model name</label>
            <input
              placeholder="gpt-4o-mini"
              value={form.llm_model}
              onChange={e => handleChange('llm_model', e.target.value)}
            />
            <span className="text-sm text-muted">
              Any chat model that supports JSON output. <code>gpt-4o-mini</code> is a good default.
            </span>
          </div>

          <button type="submit" className="primary">
            Save settings
          </button>
        </form>
      </div>
    </div>
  );
}
