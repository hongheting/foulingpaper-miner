import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';

export default function Library() {
  const navigate = useNavigate();
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filter state
  const [q, setQ] = useState('');
  const [organism, setOrganism] = useState('');
  const [resin, setResin] = useState('');
  const [activeAgent, setActiveAgent] = useState('');
  const [year, setYear] = useState('');

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.listRecords({ q, organism, resin, active_agent: activeAgent, year });
      setRecords(data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [q, organism, resin, activeAgent, year]);

  useEffect(() => { fetchRecords(); }, [fetchRecords]);

  function handleExport(fmt) {
    window.location.href = api.exportUrl(fmt);
  }

  return (
    <div className="page">
      <div className="flex items-center justify-between mb-4">
        <h1 style={{ fontSize: 20, fontWeight: 700 }}>Library</h1>
        <div className="flex gap-2">
          <button onClick={() => handleExport('json')}>Export JSON</button>
          <button onClick={() => handleExport('csv')}>Export CSV</button>
        </div>
      </div>

      {/* Search + filters */}
      <div className="card mb-4">
        <div className="form-row">
          <div className="form-group" style={{ flex: '2 1 200px' }}>
            <label>Full-text search</label>
            <input
              placeholder="Search title, authors, results…"
              value={q}
              onChange={e => setQ(e.target.value)}
            />
          </div>
          <div className="form-group" style={{ flex: '1 1 140px' }}>
            <label>Organism</label>
            <input placeholder="e.g. Ulva linza" value={organism} onChange={e => setOrganism(e.target.value)} />
          </div>
          <div className="form-group" style={{ flex: '1 1 140px' }}>
            <label>Binder resin</label>
            <input placeholder="e.g. silyl acrylate" value={resin} onChange={e => setResin(e.target.value)} />
          </div>
          <div className="form-group" style={{ flex: '1 1 140px' }}>
            <label>Active agent</label>
            <input placeholder="e.g. zinc pyrithione" value={activeAgent} onChange={e => setActiveAgent(e.target.value)} />
          </div>
          <div className="form-group" style={{ flex: '0 1 100px' }}>
            <label>Year</label>
            <input placeholder="2021" value={year} onChange={e => setYear(e.target.value)} type="number" />
          </div>
          <div className="form-group" style={{ justifyContent: 'flex-end' }}>
            <button className="primary" onClick={fetchRecords}>Search</button>
          </div>
        </div>
      </div>

      {error && <div className="alert error">{error}</div>}

      <div className="card">
        {loading ? (
          <div style={{ padding: 24, textAlign: 'center' }}><span className="spinner" /></div>
        ) : records.length === 0 ? (
          <div style={{ padding: 24, textAlign: 'center', color: 'var(--muted)' }}>
            No records found. <a href="/upload">Upload a PDF</a> to get started.
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Authors</th>
                  <th>Year</th>
                  <th>Journal</th>
                  <th>Binder resin</th>
                  <th>Active agent</th>
                  <th>Organisms</th>
                  <th>Test type</th>
                </tr>
              </thead>
              <tbody>
                {records.map(r => (
                  <tr key={r.id} onClick={() => navigate(`/records/${r.id}`)}>
                    <td style={{ maxWidth: 280 }}>
                      <span style={{ fontWeight: 500 }}>{r.title || <em className="text-muted">Untitled</em>}</span>
                      {r.source_pdf?.startsWith('SAMPLE') && (
                        <span className="badge orange" style={{ marginLeft: 6 }}>sample</span>
                      )}
                    </td>
                    <td style={{ maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {r.authors?.join(', ') || <span className="text-muted">—</span>}
                    </td>
                    <td>{r.year || <span className="text-muted">—</span>}</td>
                    <td style={{ maxWidth: 160 }}>{r.journal || <span className="text-muted">—</span>}</td>
                    <td>{r.binder_resin || <span className="text-muted">—</span>}</td>
                    <td>{r.active_agent || <span className="text-muted">—</span>}</td>
                    <td style={{ maxWidth: 160 }}>{r.organisms?.join(', ') || <span className="text-muted">—</span>}</td>
                    <td>
                      {r.test_type ? (
                        <span className={`badge ${r.test_type === 'lab' ? '' : r.test_type === 'field' ? 'green' : 'orange'}`}>
                          {r.test_type}
                        </span>
                      ) : <span className="text-muted">—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div style={{ padding: '10px 12px', color: 'var(--muted)', fontSize: 12 }}>
              {records.length} record{records.length !== 1 ? 's' : ''}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
