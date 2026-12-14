import React, { useState, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';

const STATUS_LABEL = {
  queued: 'Queued',
  parsing: 'Parsing…',
  extracting: 'Extracting…',
  done: 'Done',
  error: 'Error',
};

function StatusBadge({ status }) {
  const cls = {
    queued: 'status-queued',
    parsing: 'status-parsing',
    extracting: 'status-extracting',
    done: 'status-done',
    error: 'status-error',
  }[status] || '';
  return (
    <span className={`progress-status ${cls}`}>
      {['parsing', 'extracting'].includes(status) && <span className="spinner" style={{ marginRight: 5 }} />}
      {STATUS_LABEL[status] || status}
    </span>
  );
}

export default function Upload() {
  const navigate = useNavigate();
  const [files, setFiles] = useState([]); // { file, status, error, recordId }
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [globalError, setGlobalError] = useState('');
  const [demoRunning, setDemoRunning] = useState(false);
  const fileInputRef = useRef();
  const eventSourceRef = useRef(null);

  function addFiles(newFiles) {
    const toAdd = Array.from(newFiles).filter(f => f.type === 'application/pdf' || f.name.endsWith('.pdf'));
    if (toAdd.length === 0) return;
    setFiles(prev => [
      ...prev,
      ...toAdd.map(f => ({ file: f, status: 'queued', error: null, recordId: null })),
    ]);
  }

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    setDragOver(false);
    addFiles(e.dataTransfer.files);
  }, []);

  const handleDragOver = (e) => { e.preventDefault(); setDragOver(true); };
  const handleDragLeave = () => setDragOver(false);

  async function handleUpload() {
    if (files.length === 0) return;
    setUploading(true);
    setGlobalError('');

    // Reset statuses
    setFiles(prev => prev.map(f => ({ ...f, status: 'queued', error: null, recordId: null })));

    try {
      const { job_id } = await api.uploadPdfs(files.map(f => f.file));

      // Open SSE stream
      const es = new EventSource(api.progressUrl(job_id));
      eventSourceRef.current = es;

      es.addEventListener('state', (e) => {
        const job = JSON.parse(e.data);
        setFiles(prev => prev.map((f, i) => {
          const jf = job.files[i];
          if (!jf) return f;
          return { ...f, status: jf.status, error: jf.error, recordId: jf.recordId, extraction: jf.extraction };
        }));

        if (job.status === 'done') {
          es.close();
          setUploading(false);

          // Navigate to the first successfully created record
          const first = job.files.find(f => f.recordId);
          if (first) {
            setTimeout(() => navigate(`/records/${first.recordId}`), 800);
          }
        }
      });

      es.onerror = () => {
        es.close();
        setUploading(false);
        setGlobalError('Lost connection to server during processing.');
      };
    } catch (err) {
      setUploading(false);
      setGlobalError(err.message);
    }
  }

  async function handleDemo() {
    setDemoRunning(true);
    setGlobalError('');
    try {
      const { record } = await api.runDemo();
      navigate(`/records/${record.id}`);
    } catch (err) {
      setGlobalError(err.message);
      setDemoRunning(false);
    }
  }

  function handleRemove(idx) {
    setFiles(prev => prev.filter((_, i) => i !== idx));
  }

  function handleClear() {
    setFiles([]);
    setGlobalError('');
  }

  const hasFiles = files.length > 0;
  const allDone = hasFiles && files.every(f => f.status === 'done' || f.status === 'error');

  return (
    <div className="page">
      <h1 style={{ fontSize: 20, fontWeight: 700, marginBottom: 20 }}>Upload PDFs</h1>

      {globalError && <div className="alert error mb-3">{globalError}</div>}

      <div className="card mb-4">
        <div style={{ fontWeight: 600, marginBottom: 6 }}>🎄 No API key? Try the demo</div>
        <div className="text-sm text-muted mb-3">
          One click inserts a pre-extracted record for a real paper
          (Hong et al., <em>npj Materials Degradation</em> 2025,
          DOI 10.1038/s41529-025-00699-z), labelled [DEMO]. You can then
          browse, edit and export it — the full flow, no key needed.
        </div>
        <button className="primary" onClick={handleDemo} disabled={demoRunning}>
          {demoRunning ? 'Running demo…' : 'Run demo extraction'}
        </button>
      </div>

      <div className="card mb-4">
        <div
          className={`drop-zone${dragOver ? ' drag-over' : ''}`}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onClick={() => fileInputRef.current?.click()}
        >
          <div style={{ fontSize: 32, marginBottom: 8 }}>📄</div>
          <div style={{ fontWeight: 500 }}>Drop PDF files here, or click to browse</div>
          <div className="text-sm text-muted mt-3">Only PDF files are accepted. Up to 50 MB each.</div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            multiple
            style={{ display: 'none' }}
            onChange={e => addFiles(e.target.files)}
          />
        </div>
      </div>

      {hasFiles && (
        <div className="card mb-4">
          <div className="flex items-center justify-between mb-3">
            <span style={{ fontWeight: 600 }}>{files.length} file{files.length !== 1 ? 's' : ''} selected</span>
            <button onClick={handleClear} disabled={uploading}>Clear all</button>
          </div>

          {files.map((f, i) => (
            <div key={i} className="progress-row">
              <StatusBadge status={f.status} />
              <span style={{ flex: 1, fontSize: 13 }}>{f.file.name}</span>
              <span className="text-sm text-muted">{(f.file.size / 1024).toFixed(0)} KB</span>
              {f.extraction && f.extraction.chunks > 1 && (
                <span className="text-sm text-muted">
                  {f.extraction.covered_chars
                    ? `${f.extraction.chunks} chunks · ${f.extraction.covered_chars.toLocaleString()} chars`
                    : `chunk ${f.extraction.chunk}/${f.extraction.chunks}`}
                </span>
              )}
              {f.error && (
                <span style={{ color: 'var(--danger)', fontSize: 12, maxWidth: 300 }} title={f.error}>
                  {f.error.length > 60 ? f.error.slice(0, 60) + '…' : f.error}
                </span>
              )}
              {f.recordId && (
                <a href={`/records/${f.recordId}`} style={{ fontSize: 12 }}>View record →</a>
              )}
              {!uploading && f.status === 'queued' && (
                <button onClick={() => handleRemove(i)} style={{ padding: '2px 8px', fontSize: 12 }}>✕</button>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-2">
        <button
          className="primary"
          onClick={handleUpload}
          disabled={!hasFiles || uploading || allDone}
        >
          {uploading ? 'Processing…' : 'Upload & Extract'}
        </button>
        {allDone && (
          <button onClick={handleClear}>Upload more</button>
        )}
      </div>

      <div className="alert info mt-4">
        <strong>How it works:</strong> each PDF is parsed on the backend and the full text is
        extracted in overlapping chunks (no 12k-character truncation), then merged into one
        structured record by your configured LLM (see <a href="/settings">Settings</a>).
        The LLM is instructed to leave any field null if the paper does not state a value —
        it never invents data.
      </div>
    </div>
  );
}
