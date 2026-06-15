// ============================================================
//  SheriffTips — Shared Script Asset
//  Database: Supabase (Direct Client-Side)
// ============================================================

// ------------ Supabase Config --------------------------------
const SUPABASE_URL = 'https://fyvbcdqhimjdzegkpttn.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ5dmJjZHFoaW1qZHplZ2twdHRuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE0ODg2NDksImV4cCI6MjA5NzA2NDY0OX0.j6sLw8b1pW3IKzKknM6ouI1AiT4mrE3zVVFijNdf0Yw';

// Lazily resolved after CDN loads
let _supabase = null;
function getSupabase() {
  if (_supabase) return _supabase;
  if (window.supabase && window.supabase.createClient) {
    _supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    return _supabase;
  }
  return null;
}

// ------------ Assets -----------------------------------------
const SHERIFF_BADGE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" style="width:100%;height:100%;">
  <defs>
    <radialGradient id="bg1" cx="50%" cy="40%" r="55%">
      <stop offset="0%" stop-color="#f0d98a"/>
      <stop offset="60%" stop-color="#C9A84C"/>
      <stop offset="100%" stop-color="#7a621e"/>
    </radialGradient>
    <filter id="bs1"><feDropShadow dx="0" dy="2" stdDeviation="3" flood-color="#C9A84C" flood-opacity="0.4"/></filter>
  </defs>
  <polygon points="50,4 61,34 94,34 69,54 79,84 50,66 21,84 31,54 6,34 39,34"
    fill="url(#bg1)" filter="url(#bs1)" stroke="#7a621e" stroke-width="1.2"/>
  <circle cx="50" cy="50" r="22" fill="none" stroke="rgba(0,0,0,0.3)" stroke-width="2"/>
  <circle cx="50" cy="50" r="20" fill="none" stroke="rgba(255,255,255,0.15)" stroke-width="1"/>
  <text x="50" y="47" text-anchor="middle" font-family="Georgia,serif" font-weight="bold" font-size="8.5" fill="#000" opacity="0.85" letter-spacing="1.5">SHERIFF</text>
  <text x="50" y="58" text-anchor="middle" font-family="Georgia,serif" font-weight="bold" font-size="6.5" fill="#000" opacity="0.75" letter-spacing="2">TIPS</text>
</svg>`;

const badgeIconStyle = `
<style>
  .badge-free { background: rgba(76,175,80,0.15); color: var(--win); }
  .badge-vip { background: rgba(201,168,76,0.15); color: var(--gold); border: 1px solid var(--gold-dim); }
</style>
`;

// ------------ Helpers ----------------------------------------
function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function formatDate(ds) {
  if (!ds) return '—';
  try {
    return new Date(ds + 'T12:00:00').toLocaleDateString('en-KE', {
      weekday: 'short', day: 'numeric', month: 'short', year: 'numeric'
    });
  } catch (e) { return ds; }
}

function isToday(ds) { return ds === todayStr(); }

function resultBadge(r) {
  if (r === 'win')  return '<span class="badge badge-win">✓ WON</span>';
  if (r === 'loss') return '<span class="badge badge-loss">✗ LOST</span>';
  return '<span class="badge badge-pending">⏳ Pending</span>';
}

function showToast(msg, bgColor) {
  let toast = document.getElementById('st-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'st-toast';
    Object.assign(toast.style, {
      position:'fixed', bottom:'20px', right:'20px',
      padding:'12px 20px', borderRadius:'6px',
      fontSize:'0.85rem', fontWeight:'600', zIndex:'9999',
      transition:'opacity 0.2s, transform 0.2s',
      opacity:'0', transform:'translateY(10px)'
    });
    document.body.appendChild(toast);
  }
  toast.textContent = msg;
  toast.style.background = bgColor || 'var(--gold)';
  toast.style.color = bgColor ? '#fff' : '#000';
  toast.style.display = 'block';
  toast.offsetHeight; // reflow
  toast.style.opacity = '1';
  toast.style.transform = 'translateY(0)';
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    setTimeout(() => { toast.style.display = 'none'; }, 200);
  }, 3000);
}

// ------------ Nav / Footer Templates -------------------------
function buildNav(activePage) {
  return `
  <nav class="navbar">
    <a href="index.html" class="nav-logo">
      <div class="badge-icon" id="navBadge"></div>
      <span class="nav-logo-text">Sheriff<span>Tips</span></span>
    </a>
    <div class="nav-links">
      <a href="index.html"    class="${activePage==='index.html'?'active':''}">Home</a>
      <a href="tips.html"     class="${activePage==='tips.html'?'active':''}">Today's Tips</a>
      <a href="free.html"     class="${activePage==='free.html'?'active':''}">Free Tips</a>
      <a href="history.html"  class="${activePage==='history.html'?'active':''}">History</a>
      <a href="calendar.html" class="${activePage==='calendar.html'?'active':''}">Calendar</a>
      <a href="subscribe.html" class="${activePage==='subscribe.html'?'active':''}">Subscribe</a>
    </div>
    <a href="subscribe.html" class="btn btn-gold btn-sm nav-cta">Get Access</a>
    <button class="hamburger" id="hamburgerBtn">
      <span></span><span></span><span></span>
    </button>
  </nav>
  <div class="mobile-menu" id="mobileMenu">
    <a href="index.html"    class="${activePage==='index.html'?'active':''}">Home</a>
    <a href="tips.html"     class="${activePage==='tips.html'?'active':''}">Today's Tips</a>
    <a href="free.html"     class="${activePage==='free.html'?'active':''}">Free Tips</a>
    <a href="history.html"  class="${activePage==='history.html'?'active':''}">History</a>
    <a href="calendar.html" class="${activePage==='calendar.html'?'active':''}">Calendar</a>
    <a href="subscribe.html" class="${activePage==='subscribe.html'?'active':''}">Subscribe</a>
    <a href="subscribe.html" class="btn btn-gold" style="margin-top:0.5rem;text-align:center;">Get Access →</a>
  </div>
  `;
}

function buildFooter() {
  return `
  <footer class="footer">
    <div class="footer-inner">
      <div class="footer-brand">
        <div style="display:flex;align-items:center;gap:0.5rem;margin-bottom:0.5rem;">
          <div style="width:30px;height:30px;" id="footerBadge"></div>
          <span style="font-family:'Bebas Neue',sans-serif;font-size:1.3rem;letter-spacing:0.06em;">Sheriff<span style="color:var(--gold)">Tips</span></span>
        </div>
        <p>Kenya's most accurate football predictions platform. Daily tips, jackpot analysis, and verified results.</p>
      </div>
      <div class="footer-col">
        <h4>Navigation</h4>
        <a href="index.html">Home</a><a href="tips.html">Today's Tips</a><a href="free.html">Free Tips</a><a href="history.html">History</a><a href="calendar.html">Calendar</a>
      </div>
      <div class="footer-col">
        <h4>Subscribe</h4>
        <a href="subscribe.html">Daily – KES 50</a><a href="subscribe.html">Weekly – KES 200</a><a href="subscribe.html">Jackpot – KES 300</a><a href="subscribe.html">MidWeek – KES 150</a>
      </div>
      <div class="footer-col">
        <h4>Contact</h4>
        <a href="#" id="footerWA">📲 WhatsApp Us</a><a href="#">Terms &amp; Conditions</a><a href="#">Responsible Gambling</a>
      </div>
    </div>
    <div class="footer-bottom">
      <p>© 2026 SheriffTips</p>
      <p>Betting involves risk. Play responsibly. 18+ only.</p>
    </div>
  </footer>
  `;
}

function initNav() {
  const nb = document.getElementById('navBadge');
  const fb = document.getElementById('footerBadge');
  if (nb) nb.innerHTML = SHERIFF_BADGE_SVG;
  if (fb) fb.innerHTML = SHERIFF_BADGE_SVG;

  const hb = document.getElementById('hamburgerBtn');
  const mm = document.getElementById('mobileMenu');
  if (hb && mm) {
    hb.addEventListener('click', () => mm.classList.toggle('open'));
  }

  const s = DB.getSettings();
  const waEl = document.getElementById('footerWA');
  if (waEl) {
    waEl.href = 'https://wa.me/' + (s.whatsapp || '254XXXXXXXXX');
  }
}

// ------------ Tip Card Component -----------------------------
function tipCard(tip, showAnalysis = false) {
  const inner = `
    <div style="font-family:'JetBrains Mono',monospace;font-size:0.68rem;color:var(--gold);text-transform:uppercase;letter-spacing:0.1em;margin-bottom:0.5rem;">${tip.league_flag || tip.leagueFlag || '⚽'} ${tip.league}</div>
    <div style="font-family:'Bebas Neue',sans-serif;font-size:1.4rem;letter-spacing:0.03em;margin-bottom:0.7rem;">${tip.home} <span style="color:var(--gold);font-size:0.9rem;">VS</span> ${tip.away}</div>
    <div style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-bottom:0.8rem;">
      <span class="pick-pill">${tip.pick}</span>
      <span style="background:var(--card2);border:1px solid var(--border);border-radius:4px;padding:0.2rem 0.55rem;font-size:0.72rem;font-family:'JetBrains Mono',monospace;">@${tip.odds}</span>
      <span style="background:var(--card2);border:1px solid var(--border);border-radius:4px;padding:0.2rem 0.55rem;font-size:0.72rem;color:var(--muted);">${tip.time} EAT</span>
      ${tip.is_jackpot || tip.isJackpot ? '<span class="badge badge-vip">⭐ Jackpot</span>' : ''}
    </div>
    <div class="conf-wrap" style="margin-bottom:0.8rem;">
      <div class="conf-track"><div class="conf-fill" style="width:${tip.confidence}%"></div></div>
      <span class="conf-label">${tip.confidence}%</span>
    </div>
    ${resultBadge(tip.result)}
    ${tip.score ? `<span style="font-size:0.73rem;color:var(--muted);margin-left:0.4rem;">Score: ${tip.score}</span>` : ''}
    ${(tip.analysis && showAnalysis) ? `<p style="font-size:0.78rem;color:var(--muted);margin-top:0.7rem;line-height:1.55;">${tip.analysis}</p>` : ''}
  `;

  if (!tip.is_free && !tip.isFree) {
    return `<div class="tip-card" style="position:relative;">
      <div class="lock-blur">${inner}</div>
      <div class="lock-overlay">
        <div class="lock-icon">🔒</div>
        <div class="lock-msg">Subscribers only</div>
        <a href="subscribe.html" class="btn btn-gold btn-sm">Unlock</a>
      </div>
    </div>`;
  }
  return `<div class="tip-card">${inner}</div>`;
}

// ------------ Supabase Database Layer ------------------------
const DB = {
  // Local cache
  _cache: null,

  init() {
    if (!localStorage.getItem('st_settings')) {
      localStorage.setItem('st_settings', JSON.stringify({
        tillNumber: '6884892',
        whatsapp: '254712345678',
        winRate: '83%',
        totalSubscribers: '4.2K+'
      }));
    }
  },

  // Read from local cache (populated by sync)
  getTips() {
    if (this._cache) return this._cache;
    try {
      const cached = localStorage.getItem('st_tips');
      return cached ? JSON.parse(cached) : [];
    } catch (e) { return []; }
  },

  getSettings() {
    try { return JSON.parse(localStorage.getItem('st_settings') || '{}'); }
    catch (e) { return {}; }
  },

  getTodayTips() { return this.getTips().filter(t => t.date === todayStr()); },
  getTipsByDate(date) { return this.getTips().filter(t => t.date === date); },
  getFreeTips() { return this.getTips().filter(t => t.is_free || t.isFree); },
  getDatesWithTips() { return [...new Set(this.getTips().map(t => t.date))]; },

  // ---- Supabase CRUD ----

  async sync() {
    const sb = getSupabase();
    if (!sb) {
      console.warn('Supabase not loaded yet.');
      return;
    }
    try {
      const { data, error } = await sb
        .from('tips')
        .select('*')
        .order('date', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) throw error;

      if (Array.isArray(data)) {
        // Normalize snake_case from DB to camelCase aliases for tipCard compat
        const normalized = data.map(normalizeRow);
        this._cache = normalized;
        localStorage.setItem('st_tips', JSON.stringify(normalized));

        // Trigger re-renders if page functions exist
        if (typeof render === 'function') render();
        if (typeof renderHistory === 'function') renderHistory();
        if (typeof renderCal === 'function') renderCal();
        if (typeof loadDashboard === 'function') {
          loadDashboard();
          if (typeof loadManageTips === 'function') loadManageTips();
        }
      }
    } catch (e) {
      console.warn('Supabase sync failed:', e.message);
    }
  },

  async addTip(tip) {
    const sb = getSupabase();
    if (!sb) { showToast('Database not connected.', 'var(--loss)'); return; }

    // Map camelCase form fields → snake_case DB columns
    const row = {
      date:          tip.date,
      time:          tip.time || '00:00',
      home:          tip.home,
      away:          tip.away,
      league:        tip.league,
      league_flag:   tip.leagueFlag || tip.league_flag || '⚽',
      pick:          tip.pick,
      market:        tip.market || '1X2',
      odds:          parseFloat(tip.odds) || 1.80,
      confidence:    parseInt(tip.confidence) || 70,
      result:        tip.result || 'pending',
      score:         tip.score || null,
      analysis:      tip.analysis || null,
      is_free:       tip.isFree || tip.is_free || false,
      is_jackpot:    tip.isJackpot || tip.is_jackpot || false,
    };

    const { data, error } = await sb.from('tips').insert([row]).select().single();
    if (error) {
      console.error('addTip error:', error);
      showToast('Failed to save tip: ' + error.message, 'var(--loss)');
      return;
    }

    // Update local cache
    const normalized = normalizeRow(data);
    const tips = this.getTips();
    tips.unshift(normalized);
    this._cache = tips;
    localStorage.setItem('st_tips', JSON.stringify(tips));
    return normalized;
  },

  async updateTip(id, updates) {
    const sb = getSupabase();
    if (!sb) return;

    // Map camelCase keys to snake_case if needed
    const row = {};
    if (updates.result    !== undefined) row.result     = updates.result;
    if (updates.score     !== undefined) row.score      = updates.score;
    if (updates.is_free   !== undefined) row.is_free    = updates.is_free;
    if (updates.isFree    !== undefined) row.is_free    = updates.isFree;
    if (updates.is_jackpot !== undefined) row.is_jackpot = updates.is_jackpot;
    if (updates.isJackpot !== undefined) row.is_jackpot = updates.isJackpot;

    const { error } = await sb.from('tips').update(row).eq('id', id);
    if (error) {
      console.error('updateTip error:', error);
      showToast('Update failed: ' + error.message, 'var(--loss)');
      return;
    }

    // Update local cache
    const tips = this.getTips();
    const idx = tips.findIndex(t => String(t.id) === String(id));
    if (idx !== -1) {
      tips[idx] = { ...tips[idx], ...updates };
      this._cache = tips;
      localStorage.setItem('st_tips', JSON.stringify(tips));
    }
  },

  async deleteTip(id) {
    const sb = getSupabase();
    if (!sb) return;

    const { error } = await sb.from('tips').delete().eq('id', id);
    if (error) {
      console.error('deleteTip error:', error);
      showToast('Delete failed: ' + error.message, 'var(--loss)');
      return;
    }

    const tips = this.getTips().filter(t => String(t.id) !== String(id));
    this._cache = tips;
    localStorage.setItem('st_tips', JSON.stringify(tips));
  }
};

// Normalize DB row (snake_case) → local object (with camelCase aliases)
function normalizeRow(row) {
  return {
    ...row,
    leagueFlag: row.league_flag,
    isFree:     row.is_free,
    isJackpot:  row.is_jackpot,
  };
}

// ------------ Auth Helpers -----------------------------------
const Auth = {
  async signIn(email, password) {
    const sb = getSupabase();
    if (!sb) return { error: { message: 'Supabase not ready' } };
    return sb.auth.signInWithPassword({ email, password });
  },

  async signOut() {
    const sb = getSupabase();
    if (!sb) return;
    await sb.auth.signOut();
  },

  async getSession() {
    const sb = getSupabase();
    if (!sb) return null;
    const { data } = await sb.auth.getSession();
    return data?.session || null;
  },

  onAuthStateChange(cb) {
    const sb = getSupabase();
    if (!sb) return;
    sb.auth.onAuthStateChange((_event, session) => cb(session));
  }
};

// ------------ Exports ----------------------------------------
window.DB             = DB;
window.Auth           = Auth;
window.getSupabase    = getSupabase;
window.todayStr       = todayStr;
window.formatDate     = formatDate;
window.isToday        = isToday;
window.resultBadge    = resultBadge;
window.showToast      = showToast;
window.buildNav       = buildNav;
window.buildFooter    = buildFooter;
window.initNav        = initNav;
window.tipCard        = tipCard;
window.normalizeRow   = normalizeRow;
window.badgeIconStyle = badgeIconStyle;
window.SHERIFF_BADGE_SVG = SHERIFF_BADGE_SVG;
