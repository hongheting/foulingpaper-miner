const BASE = '/api';

// LLM settings live in the browser's localStorage and are sent per-request
// as headers, so a visitor's API key is never stored on the server.
const SETTINGS_KEY = 'fpm-llm-settings';

export function loadLlmSettings() {
  try {
    return JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {};
  } catch {
    return {};
  }
}

export function saveLlmSettings(settings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

async function request(method, path, body) {
  const opts = {
    method,
    headers: {},
  };
  if (body !== undefined) {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body);
  }
  const res = await fetch(`${BASE}${path}`, opts);
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`API ${method} ${path} → ${res.status}: ${text}`);
  }
  return res.json();
}

export const api = {
  // Records
  listRecords: (params = {}) => {
    const qs = new URLSearchParams(
      Object.fromEntries(Object.entries(params).filter(([, v]) => v))
    ).toString();
    return request('GET', `/records${qs ? '?' + qs : ''}`);
  },
  getRecord: (id) => request('GET', `/records/${id}`),
  createRecord: (data) => request('POST', '/records', data),
  updateRecord: (id, data) => request('PUT', `/records/${id}`, data),
  deleteRecord: (id) => request('DELETE', `/records/${id}`),

  // Demo (no API key needed)
  demoInfo: () => request('GET', '/demo'),
  runDemo: () => request('POST', '/demo/run'),

  // Upload — returns { job_id }. LLM config travels in headers.
  uploadPdfs: (files) => {
    const form = new FormData();
    for (const f of files) form.append('pdfs', f);
    const s = loadLlmSettings();
    const headers = {};
    if (s.llm_endpoint) headers['x-llm-endpoint'] = s.llm_endpoint;
    if (s.llm_api_key) headers['x-llm-api-key'] = s.llm_api_key;
    if (s.llm_model) headers['x-llm-model'] = s.llm_model;
    return fetch(`${BASE}/upload`, { method: 'POST', body: form, headers }).then(r => {
      if (!r.ok) return r.text().then(t => { throw new Error(t); });
      return r.json();
    });
  },

  // SSE progress
  progressUrl: (jobId) => `${BASE}/upload/progress/${jobId}`,

  // Export
  exportUrl: (format) => `${BASE}/export/${format}`,
};
