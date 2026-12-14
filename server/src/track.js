// Merry Shipmas user counting (Fetch.ai challenge snippet, ported from Python).
// Fire-and-forget: hashes the sender with the ingest key and posts the digest.
// No-op unless MS_INGEST_KEY is set on the server.
import crypto from 'crypto';

const PROJECT_ID = 'foulingpaper-miner-b1c6fa';

export function trackShipmasUser(sender) {
  const key = (process.env.MS_INGEST_KEY || '').trim();
  const raw = String(sender || '').trim();
  if (!key || !raw) return;
  const digest = crypto
    .createHmac('sha256', key)
    .update(`${PROJECT_ID}:fetch:${raw}`)
    .digest('hex');
  fetch('https://app.merryshipmas.com/api/v1/public/users', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-MS-Ingest-Key': key },
    body: JSON.stringify({
      project_id: PROJECT_ID,
      channel: 'fetch',
      hashed_person_id: `u_${digest.slice(0, 24)}`,
    }),
    signal: AbortSignal.timeout(3000),
  }).catch(() => {});
}

// Express middleware: count each distinct visitor once per meaningful action.
export function shipmasTrack(req, _res, next) {
  const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '')
    .toString()
    .split(',')[0]
    .trim();
  const ua = req.headers['user-agent'] || '';
  trackShipmasUser(`${ip}|${ua}`);
  next();
}
