import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../api.js';

// Inline editable field
function Field({ label, value, name, type = 'text', onChange, editing }) {
  const display = value == null || value === '' || (Array.isArray(value) && value.length === 0);

  if (!editing) {
    return (
      <div>
        <div className="field-label">{label}</div>
        <div className="field-value">
          {display ? (
            <span className="field-null">—</span>
          ) : Array.isArray(value) ? (
            <div className="tags">
              {value.map((v, i) => <span key={i} className="badge gray">{v}</span>)}
            </div>
          ) : (
            value
          )}
        </div>
      </div>
    );
  }

  if (Array.isArray(value)) {
    // Edit as newline-separated list
    return (
      <div className="form-group">
        <label className="field-label">{label}</label>
        <textarea
          value={value.join('\n')}
          onChange={e => onChange(name, e.target.value.split('\n').map(s => s.trim()).filter(Boolean))}
        />
        <span style={{ fontSize: 11, color: 'var(--muted)' }}>One item per line</span>
      </div>
    );
  }

  if (name === 'test_type') {
    return (
      <div className="form-group">
        <label className="field-label">{label}</label>
        <select value={value || ''} onChange={e => onChange(name, e.target.value || null)}>
          <option value="">—</option>
          <option value="lab">lab</option>
          <option value="field">field</option>
          <option value="both">both</option>
        </select>
      </div>
    );
  }

  if (name === 'immersion_mode') {
    return (
      <div className="form-group">
        <label className="field-label">{label}</label>
        <select value={value || ''} onChange={e => onChange(name, e.target.value || null)}>
          <option value="">—</option>
          <option value="static">static</option>
          <option value="dynamic">dynamic</option>
        </select>
      </div>
    );
  }

  return (
    <div className="form-group">
      <label className="field-label">{label}</label>
      {type === 'textarea' ? (
        <textarea value={value || ''} onChange={e => onChange(name, e.target.value || null)} />
      ) : (
        <input type={type} value={value || ''} onChange={e => onChange(name, e.target.value || null)} />
      )}
    </div>
  );
}

const SECTIONS = [
  {
    title: 'Bibliographic',
    fields: [
      { name: 'title', label: 'Title' },
      { name: 'authors', label: 'Authors' },
      { name: 'year', label: 'Year', type: 'number' },
      { name: 'journal', label: 'Journal' },
      { name: 'doi', label: 'DOI' },
    ],
  },
  {
    title: 'Coating System',
    fields: [
      { name: 'binder_resin', label: 'Binder resin' },
      { name: 'active_agent', label: 'Active agent' },
      { name: 'agent_loading', label: 'Agent loading' },
      { name: 'additives', label: 'Additives' },
      { name: 'substrate', label: 'Substrate' },
      { name: 'application_method', label: 'Application method' },
    ],
  },
  {
    title: 'Test Setup',
    fields: [
      { name: 'organisms', label: 'Organisms' },
      { name: 'test_type', label: 'Test type' },
      { name: 'immersion_mode', label: 'Immersion mode' },
      { name: 'duration', label: 'Duration' },
      { name: 'test_location', label: 'Test location' },
      { name: 'conditions_notes', label: 'Conditions / notes', type: 'textarea' },
    ],
  },
  {
    title: 'Results',
    fields: [
      { name: 'fouling_outcome', label: 'Fouling outcome', type: 'textarea' },
      { name: 'release_rate', label: 'Release rate' },
      { name: 'adhesion_strength', label: 'Adhesion strength' },
      { name: 'contact_angle', label: 'Contact angle' },
      { name: 'key_results', label: 'Key results' },
    ],
  },
  {
    title: 'Assessment',
    fields: [
      { name: 'limitations', label: 'Limitations', type: 'textarea' },
      { name: 'relevance_tags', label: 'Relevance tags' },
      { name: 'one_sentence_summary', label: 'One-sentence summary', type: 'textarea' },
    ],
  },
];

export default function RecordDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [record, setRecord] = useState(null);
  const [draft, setDraft] = useState(null);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);   const [bibtexCopied, setBibtexCopied] = useState(false);

  useEffect(() => {
    api.getRecord(id)
      .then(r => { setRecord(r); setDraft(r); })
      .catch(e => setError(e.message));
  }, [id]);

  function handleChange(name, value) {
    setDraft(d => ({ ...d, [name]: value }));
  }

  async function handleCopyBibTeX() {     if (!record) return;     const authors = Array.isArray(record.authors) ? record.authors.join(' and ') : (record.authors || '');     const firstAuthor = (Array.isArray(record.authors) ? record.authors[0] : String(record.authors || '').split(',')[0]) || 'record';     const citationKey = (firstAuthor.trim().split(/\s+/).pop() + (record.year || '')).replace(/[^A-Za-z0-9]/g, '') || 'record';     const escapeBibTeX = (value) => String(value).replace(/([{}])/g, '\$1');     const fields = [['title', record.title], ['author', authors], ['journal', record.journal], ['year', record.year], ['doi', record.doi]]       .filter(([, value]) => value !== undefined && value !== null && String(value).trim() !== '');     const bibtex = '@article{' + citationKey + ',' + String.fromCharCode(10) + fields.map(([name, value]) => '  ' + name + ' = {' + escapeBibTeX(value) + '}').join(',' + String.fromCharCode(10)) + String.fromCharCode(10) + '}';     try {       await navigator.clipboard.writeText(bibtex);       setBibtexCopied(true);       setTimeout(() => setBibtexCopied(false), 2000);     } catch (e) {       setError(e.message);     }   }    async function handleSave() {
    setSaving(true);
    setError('');
    try {
      const updated = await api.updateRecord(id, draft);
      setRecord(updated);
      setDraft(updated);
      setEditing(false);
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  function handleCancel() {
    setDraft(record);
    setEditing(false);
    setError('');
  }

  async function handleDelete() {
    if (!confirm('Delete this record? This cannot be undone.')) return;
    try {
      await api.deleteRecord(id);
      navigate('/');
    } catch (e) {
      setError(e.message);
    }
  }

  if (!record && !error) {
    return <div className="page" style={{ textAlign: 'center', paddingTop: 60 }}><span className="spinner" /></div>;
  }

  if (error && !record) {
    return <div className="page"><div className="alert error">{error}</div></div>;
  }

  const data = editing ? draft : record;

  return (
    <div className="page">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <button onClick={() => navigate('/')}>← Library</button>
          <span style={{ color: 'var(--muted)' }}>/</span>
          <span style={{ fontWeight: 600, fontSize: 15 }}>
            {record.title || 'Untitled record'}
          </span>
          {record.source_pdf?.startsWith('SAMPLE') && (
            <span className="badge orange">sample</span>
          )}
        </div>
        <div className="flex gap-2">
          {!editing ? (
            <>
              <button onClick={handleCopyBibTeX}>{bibtexCopied ? '✓ Copied' : 'Copy as BibTeX'}</button>               <button className="primary" onClick={() => setEditing(true)}>Edit</button>
              <button className="danger" onClick={handleDelete}>Delete</button>
            </>
          ) : (
            <>
              <button onClick={handleCancel}>Cancel</button>
              <button className="primary" onClick={handleSave} disabled={saving}>
                {saving ? 'Saving…' : 'Save'}
              </button>
            </>
          )}
        </div>
      </div>

      {error && <div className="alert error mb-3">{error}</div>}
      {saved && <div className="alert success mb-3">Record saved.</div>}

      {record.source_pdf && (
        <div className="text-sm text-muted mb-3">
          Source PDF: <strong>{record.source_pdf}</strong>
          &nbsp;·&nbsp;
          Last updated: {new Date(record.updated_at).toLocaleString()}
        </div>
      )}

      {SECTIONS.map(section => (
        <div key={section.title} className="card mb-4">
          <div className="section-title">{section.title}</div>
          <div className="field-grid">
            {section.fields.map(f => (
              <Field
                key={f.name}
                name={f.name}
                label={f.label}
                type={f.type}
                value={data[f.name]}
                onChange={handleChange}
                editing={editing}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
