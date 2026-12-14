import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';

// Import DB first so the schema and seed run before routes load
import './db.js';

import recordsRouter from './routes/records.js';
import settingsRouter from './routes/settings.js';
import uploadRouter from './routes/upload.js';
import exportRouter from './routes/export.js';
import demoRouter from './routes/demo.js';
import { shipmasTrack } from './track.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// API routes (Shipmas user counting on meaningful actions)
app.use('/api/records', shipmasTrack, recordsRouter);
app.use('/api/settings', settingsRouter);
app.use('/api/upload', shipmasTrack, uploadRouter);
app.use('/api/export', exportRouter);
app.use('/api/demo', shipmasTrack, demoRouter);

// Health check
app.get('/api/health', (_req, res) => res.json({ ok: true }));

// Serve the React build in production
const DIST = path.join(__dirname, '..', '..', 'client', 'dist');
app.use(express.static(DIST));
app.get('*', (_req, res) => {
  res.sendFile(path.join(DIST, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`FoulingPaper Miner listening on http://localhost:${PORT}`);
});
