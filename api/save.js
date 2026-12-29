// /api/save — 雲端存檔（Upstash Redis）。只存遊戲進度：存檔碼 → { kev-key: { v: 字串, t: 修改時間 } }
// GET  ?code=XXXXXX         → { exists, data }
// POST { code, data }       → 合併後存起來，回傳合併結果
// 合併規則跟 sync.js 一樣：新的蓋舊的；圖鑑、經驗值取較大值，遊玩天數取聯集。
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

async function redis(cmd) {
  const r = await fetch(URL_, { method: 'POST', headers: { Authorization: `Bearer ${TOKEN}` }, body: JSON.stringify(cmd) });
  const j = await r.json();
  if (j.error) throw new Error(j.error);
  return j.result;
}

const maxObj = (a, b) => { const o = { ...a }; for (const k of Object.keys(b || {})) o[k] = Math.max(Number(o[k]) || 0, Number(b[k]) || 0); return o; };
const MERGE = {
  'kev-dex': maxObj,
  'kev-pets': maxObj,
  'kev-days': (a, b) => [...new Set([...(a || []), ...(b || [])])].sort().slice(-400),
};

function mergeEntry(k, stored, incoming) {
  if (!stored) return incoming;
  if (MERGE[k]) {
    try { return { v: JSON.stringify(MERGE[k](JSON.parse(stored.v), JSON.parse(incoming.v))), t: Math.max(stored.t, incoming.t) }; } catch {}
  }
  return incoming.t > stored.t ? incoming : stored;
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'content-type');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (!URL_ || !TOKEN) return res.status(503).json({ error: 'storage not configured' });

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  const code = String((req.method === 'GET' ? req.query.code : body?.code) || '').toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(code)) return res.status(400).json({ error: 'bad code' });
  const key = `save:${code}`;

  try {
    const stored = JSON.parse((await redis(['GET', key])) || 'null');
    if (req.method === 'GET') return res.json({ exists: !!stored, data: stored || {} });
    if (req.method !== 'POST') return res.status(405).json({ error: 'method' });

    const incoming = body?.data;
    if (!incoming || typeof incoming !== 'object' || JSON.stringify(incoming).length > 300000) return res.status(400).json({ error: 'bad data' });
    const merged = { ...(stored || {}) };
    for (const [k, e] of Object.entries(incoming)) {
      if (!/^kev-[a-z0-9-]+$/.test(k) || k.startsWith('kev-sync-') || typeof e?.v !== 'string' || typeof e?.t !== 'number') continue;
      merged[k] = mergeEntry(k, merged[k], e);
    }
    await redis(['SET', key, JSON.stringify(merged)]);
    return res.json({ data: merged });
  } catch (e) {
    return res.status(500).json({ error: 'storage error' });
  }
};
