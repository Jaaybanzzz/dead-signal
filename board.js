// The leaderboard: one row per player, kept by the small server in ../server. Nothing here may ever stop the game: every call can fail and the page just says so.
export const URL_LIVE = 'https://dead-signal-board.deadsignal.workers.dev';
const home = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), base = home ? '/api' : URL_LIVE; export const ready = () => !!base;
async function call(path, body) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 8000);
  try { const r = await fetch(base + path, { signal: c.signal, cache: 'no-store', ...(body && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }) }), j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'The leaderboard is not answering. Try again in a minute.'); return j; }
  catch (e) { throw new Error(e.name === 'AbortError' || e instanceof TypeError ? 'No connection to the leaderboard. Your progress is safe on this phone.' : e.message); } finally { clearTimeout(t); }
}
export const goodName = (n) => /^[A-Za-z0-9][A-Za-z0-9 _-]{1,12}[A-Za-z0-9]$/.test(n) && !/ {2}/.test(n);
export const newKey = () => [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, '0')).join('');
export const claim = (name, key, row) => call('/claim', { name, key, ...row }), post = (key, row) => call('/score', { key, ...row }), leave = (key) => call('/leave', { key }), top = (by, name) => call(`/top?by=${by}&name=${encodeURIComponent(name || '')}`);
