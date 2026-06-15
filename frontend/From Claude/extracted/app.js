// ═══════════════════════════════════════════════════════════
// SheriffTips — app.js
// Shared utilities, data layer, nav/footer builders.
// Loaded by every page except index.html (which is self-contained).
// ═══════════════════════════════════════════════════════════

// ── BADGE SVG ──
const BADGE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" style="width:100%;height:100%;">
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

// Alias used by admin.html
const SHERIFF_BADGE_SVG = BADGE_SVG;

// Inject the Google Fonts link + badge icon CSS once
const badgeIconStyle = `<style>
  .badge-icon { width:36px; height:36px; flex-shrink:0; }
</style>`;


// ── DATE HELPERS ──

/**
 * Returns today's date as YYYY-MM-DD in EAT (UTC+3).
 * Fixes the UTC-vs-local bug: toISOString() uses UTC so at e.g. 01:00 EAT
 * (22:00 UTC previous day) it would return yesterday's date.
 */
function todayStr() {
  const now = new Date();
  // Offset to EAT (UTC+3)
  const eat = new Date(now.getTime() + 3 * 60 * 60 * 1000);
  return eat.toISOString().slice(0, 10);
}

const TODAY = todayStr();

function isToday(ds) {
  return ds === TODAY;
}

function formatDate(ds) {
  return new Date(ds + 'T12:00:00').toLocaleDateString('en-KE', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric'
  });
}


// ── RESULT BADGE ──
function resultBadge(r) {
  if (r === 'win')  return '<span class="badge badge-win">✓ WON</span>';
  if (r === 'loss') return '<span class="badge badge-loss">✗ LOST</span>';
  return '<span class="badge badge-pending">⏳ Pending</span>';
}


// ── SEED DATA ──
const SEED = [
  { id:'t001', date:TODAY, league:'Premier League', leagueFlag:'🏴󠁧󠁢󠁥󠁮󠁧󠁿', home:'Arsenal', away:'Chelsea', time:'21:00', pick:'Arsenal Win', market:'1X2', odds:1.85, confidence:82, isFree:true, isJackpot:false, result:'pending', score:null, analysis:'Arsenal in dominant home form. Chelsea missing key defenders.' },
  { id:'t002', date:TODAY, league:'La Liga', leagueFlag:'🇪🇸', home:'Real Madrid', away:'Barcelona', time:'20:00', pick:'Both Teams to Score', market:'BTTS', odds:1.72, confidence:75, isFree:false, isJackpot:false, result:'pending', score:null, analysis:'El Clasico always delivers goals. Both sides with clinical attackers.' },
  { id:'t003', date:TODAY, league:'Bundesliga', leagueFlag:'🇩🇪', home:'Bayern Munich', away:'Dortmund', time:'19:30', pick:'Over 2.5 Goals', market:'Goals', odds:1.65, confidence:80, isFree:false, isJackpot:false, result:'pending', score:null, analysis:'Der Klassiker averages 4.2 goals. Both attack-minded squads.' },
  { id:'t004', date:TODAY, league:'Champions League', leagueFlag:'🏆', home:'Bayern Munich', away:'PSG', time:'21:00', pick:'Bayern Win', market:'1X2', odds:2.10, confidence:66, isFree:false, isJackpot:true, result:'pending', score:null, analysis:'Bayern dominant at Allianz Arena in European nights.' },
  // History
  { id:'t005', date:'2026-06-14', league:'Premier League', leagueFlag:'🏴󠁧󠁢󠁥󠁮󠁧󠁿', home:'Arsenal', away:'Tottenham', time:'17:30', pick:'Arsenal Win', market:'1X2', odds:1.90, confidence:79, isFree:true, isJackpot:false, result:'win', score:'2-0', analysis:'North London Derby. Arsenal in fine form, Spurs shaky defence.' },
  { id:'t006', date:'2026-06-14', league:'La Liga', leagueFlag:'🇪🇸', home:'Atletico Madrid', away:'Sevilla', time:'21:00', pick:'Atletico Win & Under 2.5', market:'Asian', odds:2.05, confidence:71, isFree:false, isJackpot:false, result:'win', score:'1-0', analysis:"Atletico's defensive solidity at home is unmatched." },
  { id:'t007', date:'2026-06-13', league:'Serie A', leagueFlag:'🇮🇹', home:'Napoli', away:'AC Milan', time:'22:45', pick:'Napoli Win', market:'1X2', odds:2.10, confidence:68, isFree:true, isJackpot:false, result:'win', score:'1-0', analysis:'Napoli strong at home. Milan travel form poor this season.' },
  { id:'t008', date:'2026-06-13', league:'Ligue 1', leagueFlag:'🇫🇷', home:'PSG', away:'Marseille', time:'23:00', pick:'PSG Win', market:'1X2', odds:1.55, confidence:88, isFree:false, isJackpot:false, result:'win', score:'3-0', analysis:"PSG's home record is elite. Marseille struggling on the road." },
  { id:'t009', date:'2026-06-13', league:'Premier League', leagueFlag:'🏴󠁧󠁢󠁥󠁮󠁧󠁿', home:'Liverpool', away:'Man City', time:'21:00', pick:'Draw', market:'1X2', odds:3.20, confidence:55, isFree:false, isJackpot:false, result:'loss', score:'1-2', analysis:'Top-of-table clash. Slight edge to City but Liverpool at Anfield is unpredictable.' },
  { id:'t010', date:'2026-06-12', league:'Champions League', leagueFlag:'🏆', home:'Real Madrid', away:'Man City', time:'21:00', pick:'Over 2.5 Goals', market:'Goals', odds:1.78, confidence:77, isFree:false, isJackpot:true, result:'win', score:'3-2', analysis:'Both sides scored 10+ goals in last 4 UCL games combined.' },
  { id:'t011', date:'2026-06-12', league:'Bundesliga', leagueFlag:'🇩🇪', home:'Bayer Leverkusen', away:'RB Leipzig', time:'19:30', pick:'Leverkusen Win', market:'1X2', odds:1.90, confidence:72, isFree:true, isJackpot:false, result:'win', score:'2-0', analysis:'Leverkusen unbeaten run continues. Leipzig inconsistent away.' },
  { id:'t012', date:'2026-06-11', league:'MLS', leagueFlag:'🇺🇸', home:'Inter Miami', away:'LA Galaxy', time:'04:30', pick:'Both Teams to Score', market:'BTTS', odds:1.80, confidence:70, isFree:false, isJackpot:false, result:'win', score:'2-1', analysis:'Two attacking sides, both scoring freely this season.' },
];


// ── DATABASE ──
const DB = {
  init() {
    if (!localStorage.getItem('st_tips')) {
      localStorage.setItem('st_tips', JSON.stringify(SEED));
    }
    if (!localStorage.getItem('st_settings')) {
      localStorage.setItem('st_settings', JSON.stringify({
        tillNumber: 'XXXXXXX',
        whatsapp: '254XXXXXXXXX',
        winRate: '83%',
        totalSubscribers: '4.2K+'
      }));
    }
  },

  // ── READ ──
  getTips() {
    try { return JSON.parse(localStorage.getItem('st_tips') || '[]'); }
    catch (e) { return SEED; }
  },

  getSettings() {
    try { return JSON.parse(localStorage.getItem('st_settings') || '{}'); }
    catch (e) { return {}; }
  },

  getTodayTips() {
    return this.getTips().filter(t => t.date === TODAY);
  },

  /** Returns tips for a specific YYYY-MM-DD string, sorted by time */
  getTipsByDate(ds) {
    return this.getTips()
      .filter(t => t.date === ds)
      .sort((a, b) => a.time.localeCompare(b.time));
  },

  /** Returns only free tips, most recent first */
  getFreeTips() {
    return this.getTips()
      .filter(t => t.isFree)
      .sort((a, b) => b.date.localeCompare(a.date) || a.time.localeCompare(b.time));
  },

  /** Returns unique dates that have at least one tip, as YYYY-MM-DD strings */
  getDatesWithTips() {
    return [...new Set(this.getTips().map(t => t.date))];
  },

  // ── WRITE ──
  addTip(tip) {
    const tips = this.getTips();
    // Generate a unique id
    tip.id = 't' + Date.now();
    tips.unshift(tip); // newest first in storage
    localStorage.setItem('st_tips', JSON.stringify(tips));
  },

  updateTip(id, changes) {
    const tips = this.getTips().map(t => t.id === id ? { ...t, ...changes } : t);
    localStorage.setItem('st_tips', JSON.stringify(tips));
  },

  deleteTip(id) {
    const tips = this.getTips().filter(t => t.id !== id);
    localStorage.setItem('st_tips', JSON.stringify(tips));
  },
};


// ── TIP CARD (used on calendar, free, index) ──
function tipCard(tip, showResult = true) {
  const inner = `
    <div style="font-family:'JetBrains Mono',monospace;font-size:0.68rem;color:var(--gold);text-transform:uppercase;letter-spacing:0.1em;margin-bottom:0.5rem;">${tip.leagueFlag} ${tip.league}</div>
    <div style="font-family:'Bebas Neue',sans-serif;font-size:1.4rem;letter-spacing:0.03em;margin-bottom:0.7rem;">${tip.home} <span style="color:var(--gold);font-size:0.9rem;">VS</span> ${tip.away}</div>
    <div style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-bottom:0.8rem;">
      <span class="pick-pill">${tip.pick}</span>
      <span style="background:var(--card2);border:1px solid var(--border);border-radius:4px;padding:0.2rem 0.55rem;font-size:0.72rem;font-family:'JetBrains Mono',monospace;">@${tip.odds}</span>
      <span style="background:var(--card2);border:1px solid var(--border);border-radius:4px;padding:0.2rem 0.55rem;font-size:0.72rem;color:var(--muted);">${tip.time} EAT</span>
      ${tip.isJackpot ? '<span class="badge badge-vip">⭐ Jackpot</span>' : ''}
      ${tip.isFree ? '<span class="badge badge-free">FREE</span>' : ''}
    </div>
    <div class="conf-wrap" style="margin-bottom:0.8rem;">
      <div class="conf-track"><div class="conf-fill" style="width:${tip.confidence}%"></div></div>
      <span class="conf-label">${tip.confidence}%</span>
    </div>
    ${showResult ? resultBadge(tip.result) : ''}
    ${tip.score ? `<span style="font-size:0.73rem;color:var(--muted);margin-left:0.4rem;">Score: ${tip.score}</span>` : ''}
    ${tip.analysis ? `<p style="font-size:0.78rem;color:var(--muted);margin-top:0.7rem;line-height:1.55;">${tip.analysis}</p>` : ''}
  `;

  if (!tip.isFree) {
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


// ── NAV BUILDER ──
function buildNav(activePage) {
  const links = [
    { href: 'index.html',     label: 'Home' },
    { href: 'tips.html',      label: "Today's Tips" },
    { href: 'free.html',      label: 'Free Tips' },
    { href: 'history.html',   label: 'History' },
    { href: 'calendar.html',  label: 'Calendar' },
    { href: 'subscribe.html', label: 'Subscribe' },
  ];

  const navLinks = links.map(l =>
    `<a href="${l.href}" class="${l.href === activePage ? 'active' : ''}">${l.label}</a>`
  ).join('');

  const mobileLinks = links.map(l =>
    `<a href="${l.href}" class="${l.href === activePage ? 'active' : ''}">${l.label}</a>`
  ).join('');

  return `
    <nav class="navbar">
      <a href="index.html" class="nav-logo">
        <div class="badge-icon" id="navBadge"></div>
        <span class="nav-logo-text">Sheriff<span>Tips</span></span>
      </a>
      <div class="nav-links">${navLinks}</div>
      <a href="subscribe.html" class="btn btn-gold btn-sm nav-cta">Get Access</a>
      <button class="hamburger" id="hamburgerBtn">
        <span></span><span></span><span></span>
      </button>
    </nav>
    <div class="mobile-menu" id="mobileMenu">
      ${mobileLinks}
      <a href="subscribe.html" class="btn btn-gold" style="margin-top:0.5rem;text-align:center;">Get Access →</a>
    </div>
  `;
}


// ── FOOTER BUILDER ──
function buildFooter() {
  const s = DB.getSettings();
  const waHref = 'https://wa.me/' + (s.whatsapp || '254XXXXXXXXX');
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
          <a href="index.html">Home</a>
          <a href="tips.html">Today's Tips</a>
          <a href="free.html">Free Tips</a>
          <a href="history.html">History</a>
          <a href="calendar.html">Calendar</a>
        </div>
        <div class="footer-col">
          <h4>Subscribe</h4>
          <a href="subscribe.html">Daily – KES 50</a>
          <a href="subscribe.html">Weekly – KES 200</a>
          <a href="subscribe.html">Jackpot – KES 300</a>
          <a href="subscribe.html">MidWeek – KES 150</a>
        </div>
        <div class="footer-col">
          <h4>Contact</h4>
          <a href="${waHref}" id="footerWA">📲 WhatsApp Us</a>
          <a href="#">Terms &amp; Conditions</a>
          <a href="#">Responsible Gambling</a>
        </div>
      </div>
      <div class="footer-bottom">
        <p>© 2026 SheriffTips · Hosted on sokastar.com</p>
        <p>Betting involves risk. Play responsibly. 18+ only.</p>
      </div>
    </footer>
  `;
}


// ── NAV INIT (hamburger + badge injection) ──
function initNav() {
  // Inject badge SVG into nav and footer slots
  const slots = ['navBadge', 'footerBadge', 'ctaBadge'];
  slots.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = BADGE_SVG;
  });

  // Hamburger toggle
  const hb = document.getElementById('hamburgerBtn');
  const mm = document.getElementById('mobileMenu');
  if (hb && mm) {
    hb.addEventListener('click', () => mm.classList.toggle('open'));
  }

  // Update footer WhatsApp link dynamically from settings
  const s = DB.getSettings();
  const waEl = document.getElementById('footerWA');
  if (waEl && s.whatsapp) {
    waEl.href = 'https://wa.me/' + s.whatsapp;
  }
}


// ── TOAST NOTIFICATION ──
function showToast(msg, color = 'var(--gold)') {
  // Remove any existing toast
  const existing = document.getElementById('st-toast');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.id = 'st-toast';
  toast.textContent = msg;
  toast.style.cssText = `
    position:fixed; bottom:1.5rem; left:50%; transform:translateX(-50%);
    background:var(--card2); border:1px solid ${color}; color:${color};
    padding:0.7rem 1.4rem; border-radius:6px; font-size:0.85rem;
    font-family:'Inter',sans-serif; font-weight:600; z-index:9999;
    box-shadow:0 4px 20px rgba(0,0,0,0.4);
    animation: toastIn 0.2s ease;
  `;

  // Inject keyframes once
  if (!document.getElementById('toast-style')) {
    const style = document.createElement('style');
    style.id = 'toast-style';
    style.textContent = `@keyframes toastIn { from { opacity:0; transform:translateX(-50%) translateY(8px); } to { opacity:1; transform:translateX(-50%) translateY(0); } }`;
    document.head.appendChild(style);
  }

  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 2800);
}


// ── ADMIN PIN GUARD ──
// Simple PIN check — runs only on admin.html.
// Change ADMIN_PIN_HASH to a different value by running:
//   btoa('yournewpin') in the browser console, then pasting the result below.
// Default PIN is: sheriff2026
const ADMIN_PIN_HASH = btoa('sheriff2026');

function adminGuard() {
  const SESSION_KEY = 'st_admin_auth';
  // Already authenticated this session?
  if (sessionStorage.getItem(SESSION_KEY) === ADMIN_PIN_HASH) return true;

  const attempt = prompt('🔒 SheriffTips Admin\n\nEnter your admin PIN to continue:');
  if (attempt === null) {
    // User cancelled — redirect away
    window.location.href = 'index.html';
    return false;
  }
  if (btoa(attempt) === ADMIN_PIN_HASH) {
    sessionStorage.setItem(SESSION_KEY, ADMIN_PIN_HASH);
    return true;
  }
  alert('Incorrect PIN. Access denied.');
  window.location.href = 'index.html';
  return false;
}
