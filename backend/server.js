/**
 * Sokastar — Safaricom Daraja C2B Server
 * ----------------------------------------
 * Receives M-Pesa payments via Safaricom Daraja Standard C2B URL Registration
 * and stores confirmed payments in Supabase so the dashboard shows them in
 * real time.
 *
 * Flow:
 *   1. (One-time) Admin calls POST /api/register-urls to register our
 *      Validation + Confirmation URLs with Safaricom
 *   2. Customer pays manually: M-Pesa → Lipa na M-Pesa → Buy Goods →
 *      enters Till Number + Amount → enters PIN
 *   3. Safaricom POSTs to /webhook/c2b/validate → we accept (ResultCode 0)
 *   4. Safaricom POSTs to /webhook/c2b/confirm → we save to Supabase
 *
 * Required env:
 *   DARAJA_CONSUMER_KEY     from developer.safaricom.co.ke
 *   DARAJA_CONSUMER_SECRET  from developer.safaricom.co.ke
 *   MPESA_SHORTCODE         your Till / Head Office number
 *   DARAJA_ENV              "sandbox" or "production" (default: sandbox)
 *   ADMIN_API_KEY           protects the dashboard + admin endpoints
 *   SUPABASE_URL / SUPABASE_KEY
 */

const express = require('express');
const path = require('path');
try { require('dotenv').config(); } catch (e) {}
const { createClient } = require('@supabase/supabase-js');
const { looksHashed, decodeHash, primeCache } = require('./msisdn-decoder');

const app  = express();
const PORT = process.env.PORT || 3000;

// ── Config ────────────────────────────────────────────────────────────────────
const ADMIN_API_KEY          = process.env.ADMIN_API_KEY || 'sokastar-20-26';
const SUPABASE_URL           = process.env.SUPABASE_URL  || 'https://fyvbcdqhimjdzegkpttn.supabase.co';
const SUPABASE_KEY           = process.env.SUPABASE_KEY  || '';
// Support both DARAJA_ and MPESA_ prefixed env var names
const DARAJA_CONSUMER_KEY    = process.env.DARAJA_CONSUMER_KEY    || process.env.MPESA_CONSUMER_KEY    || '';
const DARAJA_CONSUMER_SECRET = process.env.DARAJA_CONSUMER_SECRET || process.env.MPESA_CONSUMER_SECRET || '';
const MPESA_SHORTCODE        = process.env.MPESA_SHORTCODE        || '4053789';
const MPESA_TILL             = process.env.MPESA_TILL_NUMBER       || '6884892';
const DARAJA_ENV             = process.env.DARAJA_ENV             || process.env.MPESA_ENV || 'sandbox';

// Safaricom Daraja base URLs
const DARAJA_BASE = DARAJA_ENV === 'production'
  ? 'https://api.safaricom.co.ke'
  : 'https://sandbox.safaricom.co.ke';

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

if (!process.env.SUPABASE_KEY) {
  console.warn('\n⚠️  WARNING: SUPABASE_KEY (service_role key) environment variable is missing.');
  console.warn('   Direct Supabase writes may fail. Please configure it in your environment or .env file.\n');
}

// ── Middleware ────────────────────────────────────────────────────────────────
// Read the raw body of every request and parse JSON regardless of content-type,
// so a callback with an unexpected content-type is never silently dropped.
app.use((req, res, next) => {
  let data = '';
  req.on('data', (chunk) => { data += chunk; });
  req.on('end', () => {
    req.rawBody = data;
    if (data) { try { req.body = JSON.parse(data); } catch (_) { req.body = {}; } }
    else { req.body = {}; }
    if (req.method === 'POST') recordHit(req);
    next();
  });
});

// CORS — allow the dashboard/site origin
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Api-Key');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

// ── Debug capture ───────────────────────────────────────────────────────────
// Last 50 POSTs (any path) in memory, readable at GET /api/debug.
const recentHits = [];
function recordHit(req) {
  recentHits.unshift({
    at: new Date().toISOString(),
    method: req.method,
    path: req.path,
    ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || null,
    contentType: req.headers['content-type'] || null,
    rawBody: req.rawBody || '',
  });
  if (recentHits.length > 50) recentHits.length = 50;
}

// ── Persistent Payment Logs ─────────────────────────────────────────────────
// Every webhook hit is saved to Supabase 'payment_logs' table so we never
// lose visibility into what Safaricom sends us.
async function savePaymentLog(entry) {
  try {
    await supabase.from('payment_logs').insert([{
      id: Date.now(),
      timestamp: new Date().toISOString(),
      path: entry.path || '',
      method: entry.method || 'POST',
      ip: entry.ip || '',
      content_type: entry.contentType || '',
      raw_body: entry.rawBody || '',
      parsed: entry.parsed || null,
      status: entry.status || 'received',
      error: entry.error || null,
      result: entry.result || null,
    }]);
  } catch (e) {
    console.error('Failed to save payment log:', e.message);
  }
}

// ── MSISDN decode cache ───────────────────────────────────────────────────────
// Decoded numbers are stored in an optional Supabase 'msisdn_cache' table so a
// repeat customer never has to be brute-forced twice (survives restarts).
// Gracefully no-ops if the table doesn't exist.
async function cacheGetMsisdn(hash) {
  try {
    const { data } = await supabase.from('msisdn_cache').select('msisdn').eq('hash', hash).maybeSingle();
    return data ? data.msisdn : null;
  } catch (_) { return null; }
}
async function cachePutMsisdn(hash, msisdn) {
  try { await supabase.from('msisdn_cache').upsert([{ hash, msisdn }]); } catch (_) {}
}

// ── Package Detection ─────────────────────────────────────────────────────────
const PKG_MAP = [
  { min: 45,  max: 55,  name: 'Daily' },
  { min: 190, max: 210, name: 'Super MultiBet' },
  { min: 140, max: 160, name: 'MidWeek Jackpot' },
  { min: 290, max: 310, name: 'Mega Jackpot' },
  { min: 90,  max: 110, name: 'Half Time Full Time' },
];
function inferPackage(amount) {
  return (PKG_MAP.find(p => amount >= p.min && amount <= p.max) || {}).name || 'Unknown';
}

// ── Helpers ─────────────────────────────────────────────────────────────────
function normalizePhone(input) {
  const digits = String(input).replace(/\D/g, '');
  if (digits.startsWith('254')) return digits;
  if (digits.startsWith('0')) return '254' + digits.slice(1);
  if (digits.startsWith('7') || digits.startsWith('1')) return '254' + digits;
  return digits;
}
function toLocalPhone(msisdn) {
  return (msisdn || '').toString().replace(/^\+?254/, '0');
}
// "20260609120000" (EAT) -> ISO. Returns null if unparseable.
function parseMpesaTimestamp(ts) {
  if (ts == null) return null;
  const s = String(ts);
  if (s.length !== 14) return null;
  const iso = `${s.slice(0,4)}-${s.slice(4,6)}-${s.slice(6,8)}T${s.slice(8,10)}:${s.slice(10,12)}:${s.slice(12,14)}+03:00`;
  const d = new Date(iso);
  return isNaN(d.getTime()) ? null : d.toISOString();
}

// ── Daraja OAuth Token ────────────────────────────────────────────────────────
// Tokens expire in ~3600s. We cache and refresh at 3500s.
let cachedToken = null;
let tokenExpiresAt = 0;

async function getDarajaToken() {
  const now = Date.now();
  if (cachedToken && now < tokenExpiresAt) return cachedToken;

  if (!DARAJA_CONSUMER_KEY || !DARAJA_CONSUMER_SECRET) {
    throw new Error('Daraja credentials not configured (DARAJA_CONSUMER_KEY / DARAJA_CONSUMER_SECRET missing)');
  }

  const credentials = Buffer.from(`${DARAJA_CONSUMER_KEY}:${DARAJA_CONSUMER_SECRET}`).toString('base64');
  const url = `${DARAJA_BASE}/oauth/v1/generate?grant_type=client_credentials`;

  const res = await fetch(url, {
    method: 'GET',
    headers: { Authorization: `Basic ${credentials}` },
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Daraja OAuth failed (HTTP ${res.status}): ${body}`);
  }

  const data = await res.json();
  cachedToken = data.access_token;
  // Refresh 100s before actual expiry
  const expiresIn = parseInt(data.expires_in, 10) || 3600;
  tokenExpiresAt = now + (expiresIn - 100) * 1000;

  console.log(`Daraja OAuth token acquired (expires in ${expiresIn}s)`);
  return cachedToken;
}

// ── Routes ────────────────────────────────────────────────────────────────────

/**
 * POST /api/register-urls
 * Admin-only: Registers Validation + Confirmation URLs with Safaricom.
 * Only needs to be called once (or when your server URL changes).
 * Body (optional): { callbackBase: "https://your-domain.com" }
 */
app.post('/api/register-urls', async (req, res) => {
  const key = req.headers['x-api-key'] || req.query.key;
  if (key !== ADMIN_API_KEY) return res.status(401).json({ error: 'Unauthorized' });

  // Use the provided callbackBase or try to infer from Host header
  let callbackBase = (req.body && req.body.callbackBase) || '';
  if (!callbackBase) {
    const proto = req.headers['x-forwarded-proto'] || 'https';
    const host  = req.headers['host'];
    if (host) callbackBase = `${proto}://${host}`;
  }
  if (!callbackBase) {
    return res.status(400).json({ error: 'Could not determine server URL. Pass { callbackBase: "https://your-domain.com" } in the body.' });
  }
  callbackBase = callbackBase.replace(/\/+$/, '');

  // Allow overriding the shortcode per-request. For Buy Goods, C2B URLs must be
  // registered against the STORE / Head-Office number (e.g. 8624979), NOT the
  // customer-facing till or the STK shortcode. Falls back to MPESA_SHORTCODE.
  const shortCode = String((req.body && (req.body.shortCode || req.body.storeNumber)) || MPESA_SHORTCODE);

  try {
    const token = await getDarajaToken();
    const registerUrl = `${DARAJA_BASE}/mpesa/c2b/v2/registerurl`;

    const payload = {
      ShortCode: shortCode,
      ResponseType: 'Completed',
      ConfirmationURL: `${callbackBase}/payment/confirmation`,
      ValidationURL:   `${callbackBase}/payment/validation`,
    };

    console.log('Registering C2B URLs with Safaricom:', JSON.stringify(payload));

    const r = await fetch(registerUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      console.error('Daraja Register URL failed:', JSON.stringify(data));
      return res.status(502).json({ error: 'Safaricom rejected URL registration', response: data });
    }

    console.log('C2B URLs registered successfully:', JSON.stringify(data));
    res.json({
      status: 'ok',
      message: 'Validation & Confirmation URLs registered with Safaricom',
      confirmationUrl: payload.ConfirmationURL,
      validationUrl: payload.ValidationURL,
      safaricomResponse: data,
    });
  } catch (err) {
    console.error('Register URL error:', err.message);
    res.status(502).json({ error: err.message });
  }
});

/**
 * Validation handler — Safaricom calls this BEFORE completing a C2B transaction.
 * Return ResultCode 0 to accept, 1 to reject. Always accept for now.
 * Wired to BOTH the legacy /webhook/c2b/validate path and the clean
 * /payment/validation path (see route registration below).
 */
async function handleC2BValidation(req, res) {
  console.log('C2B Validation request:', JSON.stringify(req.body));

  // Log to Supabase
  await savePaymentLog({
    path: '/webhook/c2b/validate',
    method: 'POST',
    ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '',
    contentType: req.headers['content-type'] || '',
    rawBody: req.rawBody || '',
    parsed: req.body,
    status: 'accepted',
    result: 'Validation accepted (ResultCode 0)',
  });

  // Accept all payments by default.
  // To reject, return { ResultCode: 1, ResultDesc: "Rejected" }
  res.status(200).json({ ResultCode: 0, ResultDesc: 'Accepted' });
}

/**
 * POST /webhook/c2b/confirm  AND  POST /mpesa/callback
 * Safaricom calls this AFTER a successful C2B payment.
 * We listen on BOTH paths because the registered callback URL may vary.
 */
async function handleC2BConfirmation(req, res) {
  const ack = { ResultCode: 0, ResultDesc: 'Success' };
  console.log('C2B Confirmation received:', JSON.stringify(req.body));

  const logBase = {
    path: '/webhook/c2b/confirm',
    method: 'POST',
    ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '',
    contentType: req.headers['content-type'] || '',
    rawBody: req.rawBody || '',
    parsed: req.body,
  };

  try {
    const payload = req.body || {};

    // Extract standard C2B fields
    const transId    = payload.TransID || payload.transId || null;
    const transTime  = payload.TransTime || payload.transTime || null;
    const transAmount = parseFloat(payload.TransAmount || payload.transAmount || 0);
    const msisdn     = payload.MSISDN || payload.msisdn || null;
    const firstName  = payload.FirstName || payload.firstName || '';
    const middleName = payload.MiddleName || payload.middleName || '';
    const lastName   = payload.LastName || payload.lastName || '';
    const billRef    = payload.BillRefNumber || payload.billRefNumber || '';

    // Validate we have minimum required data
    if (!transId || transAmount <= 0) {
      const reason = !transId ? 'Missing TransID' : `Invalid amount: ${transAmount}`;
      console.warn('C2B confirm: ' + reason, payload);
      await savePaymentLog({ ...logBase, status: 'rejected', error: reason });
      return res.status(200).json(ack);
    }

    const mpesaCode = transId.toUpperCase();
    let   phone     = toLocalPhone(msisdn);
    const amount    = Math.round(transAmount);
    const fullName  = [firstName, middleName, lastName].filter(Boolean).join(' ').trim() || 'M-Pesa Customer';

    // Safaricom masks the phone in Buy Goods callbacks (SHA-256 hash). If we've
    // decoded this customer before, use the cached real number right away;
    // otherwise resolve it in the background after we ack (see below).
    let needsDecode = false;
    if (looksHashed(msisdn)) {
      const cached = await cacheGetMsisdn(String(msisdn).toLowerCase());
      if (cached) { phone = toLocalPhone(cached); primeCache(msisdn, cached); }
      else needsDecode = true;
    }

    // Parse transaction timestamp
    const txDate = parseMpesaTimestamp(transTime) ? new Date(parseMpesaTimestamp(transTime)) : new Date();
    const eat = new Date(txDate.getTime() + 3 * 60 * 60 * 1000);
    const date = eat.toISOString().split('T')[0];
    const time = eat.toISOString().slice(11, 16);

    // Deduplicate by M-Pesa receipt code
    const { data: existing } = await supabase.from('transactions').select('mpesa').eq('mpesa', mpesaCode).maybeSingle();
    if (existing) {
      console.log(`Duplicate M-Pesa code ${mpesaCode} — skipped`);
      await savePaymentLog({ ...logBase, status: 'duplicate', result: `Duplicate ${mpesaCode}` });
      return res.status(200).json(ack);
    }

    const newTx = {
      id: Date.now(),
      phone,
      name: fullName,
      mpesa: mpesaCode,
      amount,
      package: inferPackage(amount),
      date,
      time,
      notes: billRef ? `Ref: ${billRef}` : 'Auto — Daraja C2B',
      source: 'daraja',
    };

    const { error } = await supabase.from('transactions').insert([newTx]);
    if (error) {
      console.error('Supabase insert error:', error.message);
      await savePaymentLog({ ...logBase, status: 'db_error', error: error.message });
      return res.status(200).json(ack);
    }

    console.log(`Payment saved: ${mpesaCode} | ${phone} | ${fullName} | KES ${amount}`);
    await savePaymentLog({ ...logBase, status: 'saved', result: `${mpesaCode} | ${phone} | KES ${amount}` });
    res.status(200).json(ack);

    // Background: reverse the masked MSISDN to the real number and update the
    // row (the dashboard picks it up on its next sync). Cached for next time.
    if (needsDecode) {
      const hashLower = String(msisdn).toLowerCase();
      const rowId = newTx.id;
      decodeHash(hashLower).then(async (real) => {
        if (!real) { console.log(`MSISDN decode: no match for ${mpesaCode}`); return; }
        const local = toLocalPhone(real);
        await supabase.from('transactions').update({ phone: local }).eq('id', rowId);
        await cachePutMsisdn(hashLower, real);
        console.log(`MSISDN decoded for ${mpesaCode}: ${local}`);
      }).catch((e) => console.error('MSISDN decode error:', e.message));
    }
  } catch (err) {
    console.error('C2B confirm crash:', err);
    await savePaymentLog({ ...logBase, status: 'crash', error: err.message || String(err) });
    res.status(200).json(ack);
  }
}

// ── Webhook route wiring ──────────────────────────────────────────────────────
// Listen on EVERY path Safaricom might be configured to hit, so whichever URL is
// registered in the Daraja portal works without code changes:
//   • /webhook/c2b/*     — the original paths (currently in the Daraja portal)
//   • /payment/*         — the clean paths Tom requested
//   • /mpesa/callback    — the legacy MPESA_CALLBACK_URL path
app.post(['/webhook/c2b/validate', '/payment/validation'], handleC2BValidation);
app.post(['/webhook/c2b/confirm', '/payment/confirmation', '/mpesa/callback'], handleC2BConfirmation);

/**
 * GET /api/tips — Fetch all tips (Public, no API key needed)
 */
app.get('/api/tips', async (req, res) => {
  try {
    const { data: tips, error } = await supabase
      .from('tips')
      .select('*')
      .order('date', { ascending: false })
      .order('time', { ascending: false });
    if (error) throw error;
    res.json(tips || []);
  } catch (err) {
    console.error('Supabase read tips error:', err.message);
    res.status(500).json({ error: 'Database error' });
  }
});

/**
 * POST /api/tips — Admin add a new tip (X-Api-Key protected)
 */
app.post('/api/tips', async (req, res) => {
  const key = req.headers['x-api-key'] || req.query.key;
  if (key !== ADMIN_API_KEY) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const tip = req.body;
    const { data, error } = await supabase.from('tips').insert([tip]).select();
    if (error) throw error;
    res.json({ status: 'ok', tip: data ? data[0] : null });
  } catch (err) {
    console.error('Supabase insert tip error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

/**
 * PUT /api/tips/:id — Admin update a tip (X-Api-Key protected)
 */
app.put('/api/tips/:id', async (req, res) => {
  const key = req.headers['x-api-key'] || req.query.key;
  if (key !== ADMIN_API_KEY) return res.status(401).json({ error: 'Unauthorized' });
  const id = req.params.id;
  try {
    const updates = req.body;
    const { data, error } = await supabase.from('tips').update(updates).eq('id', id).select();
    if (error) throw error;
    res.json({ status: 'ok', tip: data ? data[0] : null });
  } catch (err) {
    console.error('Supabase update tip error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

/**
 * DELETE /api/tips/:id — Admin delete a tip (X-Api-Key protected)
 */
app.delete('/api/tips/:id', async (req, res) => {
  const key = req.headers['x-api-key'] || req.query.key;
  if (key !== ADMIN_API_KEY) return res.status(401).json({ error: 'Unauthorized' });
  const id = req.params.id;
  try {
    const { error } = await supabase.from('tips').delete().eq('id', id);
    if (error) throw error;
    res.json({ status: 'deleted' });
  } catch (err) {
    console.error('Supabase delete tip error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/transactions — dashboard polling (X-Api-Key protected)
 */
app.get('/api/transactions', async (req, res) => {
  const key = req.headers['x-api-key'] || req.query.key;
  if (key !== ADMIN_API_KEY) return res.status(401).json({ error: 'Unauthorized' });
  const { data: txns, error } = await supabase.from('transactions').select('*').order('id', { ascending: false });
  if (error) { console.error('Supabase read error:', error.message); return res.status(500).json({ error: 'Database error' }); }
  res.json({ transactions: txns || [], count: (txns || []).length });
});

/**
 * DELETE /api/transactions/:id — dashboard delete (X-Api-Key protected)
 */
app.delete('/api/transactions/:id', async (req, res) => {
  const key = req.headers['x-api-key'] || req.query.key;
  if (key !== ADMIN_API_KEY) return res.status(401).json({ error: 'Unauthorized' });
  const id = parseInt(req.params.id, 10);
  const { error } = await supabase.from('transactions').delete().eq('id', id);
  if (error) { console.error('Supabase delete error:', error.message); return res.status(500).json({ error: 'Database error' }); }
  res.json({ status: 'deleted' });
});

/**
 * POST /api/transactions — manual add from the dashboard (X-Api-Key protected)
 */
app.post('/api/transactions', async (req, res) => {
  const key = req.headers['x-api-key'] || req.query.key;
  if (key !== ADMIN_API_KEY) return res.status(401).json({ error: 'Unauthorized' });
  const tx = { ...req.body, id: Date.now(), source: req.body.source || 'manual' };
  const { error } = await supabase.from('transactions').insert([tx]);
  if (error) return res.status(500).json({ error: error.message });
  res.json({ status: 'ok', transaction: tx });
});

/**
 * GET /api/debug — recent POSTs received (X-Api-Key protected). Verifies callbacks land.
 */
app.get('/api/debug', (req, res) => {
  const key = req.headers['x-api-key'] || req.query.key;
  if (key !== ADMIN_API_KEY) return res.status(401).json({ error: 'Unauthorized' });
  res.json({ count: recentHits.length, recent: recentHits });
});

/**
 * GET /api/payment-logs — persistent payment logs from Supabase (X-Api-Key protected).
 * Shows every webhook hit with raw payloads, status, and errors.
 */
app.get('/api/payment-logs', async (req, res) => {
  const key = req.headers['x-api-key'] || req.query.key;
  if (key !== ADMIN_API_KEY) return res.status(401).json({ error: 'Unauthorized' });
  const { data: logs, error } = await supabase
    .from('payment_logs')
    .select('*')
    .order('id', { ascending: false })
    .limit(100);
  if (error) return res.status(500).json({ error: error.message });
  res.json({ logs: logs || [], count: (logs || []).length });
});

/**
 * DELETE /api/payment-logs — clear all payment logs (X-Api-Key protected).
 */
app.delete('/api/payment-logs', async (req, res) => {
  const key = req.headers['x-api-key'] || req.query.key;
  if (key !== ADMIN_API_KEY) return res.status(401).json({ error: 'Unauthorized' });
  const { error } = await supabase.from('payment_logs').delete().neq('id', 0);
  if (error) return res.status(500).json({ error: error.message });
  res.json({ status: 'cleared' });
});

/**
 * Catch-all: log any POST to /webhook/* or /payment/* paths we don't recognize.
 * This catches if Safaricom is hitting a different path than expected.
 */
app.post(['/webhook/*', '/payment/*', '/mpesa/*'], async (req, res) => {
  console.warn('UNKNOWN webhook path hit:', req.path, req.rawBody);
  await savePaymentLog({
    path: req.path,
    method: 'POST',
    ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '',
    contentType: req.headers['content-type'] || '',
    rawBody: req.rawBody || '',
    parsed: req.body,
    status: 'unknown_path',
    error: `Unrecognized webhook path: ${req.path}`,
  });
  res.status(200).json({ ResultCode: 0, ResultDesc: 'Accepted' });
});

/**
 * GET /health — uptime ping.
 */
app.get('/health', (_, res) => res.json({ status: 'ok', time: new Date().toISOString() }));

app.get('/',      (req, res) => res.sendFile(path.join(__dirname, 'index.html')));
app.get('/admin', (req, res) => res.sendFile(path.join(__dirname, 'dashboard.html')));

app.listen(PORT, () => {
  console.log(`\nSokastar Daraja C2B server running on port ${PORT}`);
  console.log(`   POST /webhook/c2b/validate  - Safaricom validation callback`);
  console.log(`   POST /webhook/c2b/confirm   - Safaricom confirmation callback`);
  console.log(`   POST /api/register-urls     - Register URLs with Safaricom (admin)`);
  console.log(`   GET  /api/transactions      - Dashboard polling endpoint`);
  console.log(`   GET  /health                - Uptime monitor ping`);
  console.log(`   Supabase:   ${SUPABASE_URL}`);
  console.log(`   Daraja env: ${DARAJA_ENV} (${DARAJA_BASE})`);
  console.log(`   Shortcode:  ${MPESA_SHORTCODE} (Till: ${MPESA_TILL})`);
  console.log(`   Daraja key: ${DARAJA_CONSUMER_KEY ? 'configured (' + DARAJA_CONSUMER_KEY.slice(0,8) + '...)' : 'MISSING - set DARAJA_CONSUMER_KEY or MPESA_CONSUMER_KEY'}`);
  console.log(`   ADMIN key:  ${ADMIN_API_KEY === 'change-this-secret-key' ? 'USING DEFAULT - SET ENV VAR!' : 'configured'}\n`);
});
