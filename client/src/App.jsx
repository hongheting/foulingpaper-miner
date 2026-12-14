import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, NavLink } from 'react-router-dom';
import Library from './pages/Library.jsx';
import RecordDetail from './pages/RecordDetail.jsx';
import Upload from './pages/Upload.jsx';
import Settings from './pages/Settings.jsx';

function ServiceStatus() {
  const [down, setDown] = useState(false);
  const check = async () => {
    try {
      const r = await fetch('/api/health');
      setDown(!r.ok);
    } catch {
      setDown(true);
    }
  };
  useEffect(() => {
    check();
    const t = setInterval(check, 30000);
    return () => clearInterval(t);
  }, []);
  if (!down) return null;
  return (
    <div style={{ background: '#7f1d1d', color: '#fff', padding: '10px 16px', textAlign: 'center', fontSize: 14 }}>
      ⚠️ The extraction service is temporarily unreachable. Your saved records are safe — please retry in a moment.{' '}
      <button onClick={check} style={{ marginLeft: 8, padding: '2px 12px', cursor: 'pointer' }}>Retry</button>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <nav className="nav">
        <span className="nav-brand">🔬 FoulingPaper Miner</span>
        <NavLink to="/" end className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}>Library</NavLink>
        <NavLink to="/upload" className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}>Upload</NavLink>
        <NavLink to="/settings" className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}>Settings</NavLink>
      </nav>
      <ServiceStatus />
      <Routes>
        <Route path="/" element={<Library />} />
        <Route path="/records/:id" element={<RecordDetail />} />
        <Route path="/upload" element={<Upload />} />
        <Route path="/settings" element={<Settings />} />
      </Routes>
    </BrowserRouter>
  );
}
