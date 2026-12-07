// ===== Sangwonn UI layer: ngôn ngữ (VI/EN), concept (thường/Giáng sinh), nhạc cute, hiệu ứng động =====
import { trVi2En, setAdminTranslate } from './admin-i18n.js';
const store = {
  get(k, d) { try { return localStorage.getItem(k) ?? d } catch { return d } },
  set(k, v) { try { localStorage.setItem(k, v) } catch {} }
};

/* ---------- i18n ---------- */
const DICT = {
  vi: {
    site: 'stream for Sangwonn',
    spine: '★ nơi lưu giữ mọi lượt stream ♡ sangwon ★ nơi lưu giữ mọi lượt stream ♡ sangwon ★ nơi lưu giữ mọi lượt stream ♡ sangwon ★',
    nav_home: 'Tổng quan', nav_sc: 'SoundCloud', nav_yt: 'YouTube',
    contact: 'Liên hệ',
    congrats: 'Congrats!', replay: 'Ăn mừng lại 🎉',
    ms_hit: (ti, lb) => ti ? `${ti} đã chạm cột mốc ${lb}!` : `Đã chạm cột mốc ${lb}!`,
    hot_title: 'Hôm nay tăng mạnh nhất', hot_empty: 'Chưa có dữ liệu tăng trưởng gần đây.',
    hot_note: d => `Tăng so với snapshot hợp lệ trước đó · ${d}`,
    foot: '♡ Cập nhật mỗi ngày lúc 00:05 giờ Việt Nam ♡',
    foot_xmas: '🎄 Giáng sinh an lành nhé, cùng stream cho Sangwonn ♡ 🎄',
    loading: 'Đang tải…', dlg_no: 'Huỷ', dlg_yes: 'Xác nhận',
    views: 'lượt xem', plays: 'lượt phát',
    no_data: 'Chưa có dữ liệu',
    chart_empty: 'Chưa đủ dữ liệu để vẽ biểu đồ.',
    days_change: n => `thay đổi ${n} ngày`,
    overview: 'Tổng quan', stale: '⚠ Dữ liệu chưa được cập nhật trong hơn 30 giờ qua.',
    latest_yt: 'Hôm gần nhất · YouTube', latest_sc: 'Hôm gần nhất · SoundCloud',
    daily_table: 'Bảng tăng trưởng theo ngày',
    th_platform: 'Nền tảng', th_date: 'Ngày gần nhất', th_gain: 'Mức tăng', th_hist: 'Lịch sử',
    days_with_data: n => `${n} ngày có dữ liệu`,
    daily_chart: 'Biểu đồ tăng trưởng theo ngày',
    yt_gain: 'YouTube · lượt xem tăng thêm', sc_gain: 'SoundCloud · lượt phát tăng thêm',
    latest_ms: 'Cột mốc mới nhất', no_ms: 'Chưa có cột mốc nào đạt được.',
    songs: n => `${n} bài`, no_songs: 'Chưa có bài nào.',
    videos: n => `${n} video`, no_cat_video: 'Chưa có video trong nhóm này.', no_cat: 'Chưa có nhóm nội dung nào.',
    not_found: 'Không tìm thấy (có thể đã được lưu trữ).', go_home: 'Về trang chủ',
    open_on: p => `Mở trên ${p} ↗`,
    current: u => `Hiện tại (${u})`,
    gain_prev: 'Tăng so với snapshot hợp lệ trước', last_valid: 'Snapshot hợp lệ gần nhất',
    suspicious: '⚠ Bộ đếm giảm bất thường ở lần ghi gần nhất — chờ admin kiểm tra.',
    next_ms: 'Cột mốc tiếp theo', remaining: 'còn', no_next_ms: 'Chưa đặt cột mốc tiếp theo.',
    history: 'Lịch sử tích luỹ', export_csv: '⬇ Xuất CSV lịch sử',
    page_nf: 'Không tìm thấy trang.',
    load_err: m => `Lỗi tải dữ liệu: ${m}. Kiểm tra biến môi trường SUPABASE_URL / SUPABASE_ANON_KEY trên Netlify và các migration.`,
    btn_theme_to_xmas: 'Chuyển sang concept Giáng sinh', btn_theme_to_normal: 'Chuyển sang concept thường',
    btn_lang: 'Đổi ngôn ngữ', btn_music_on: 'Bật nhạc', btn_music_off: 'Tắt nhạc',
    tip_music: 'bật nhạc nè ♪'
  },
  en: {
    site: 'stream for Sangwonn',
    spine: '★ this archive holds every stream ♡ sangwon ★ this archive holds every stream ♡ sangwon ★ this archive holds every stream ♡ sangwon ★',
    nav_home: 'Overview', nav_sc: 'SoundCloud', nav_yt: 'YouTube',
    contact: 'Contact',
    congrats: 'Congrats!', replay: 'Celebrate again 🎉',
    ms_hit: (ti, lb) => ti ? `${ti} hit the ${lb} milestone!` : `Hit the ${lb} milestone!`,
    hot_title: 'Hottest today', hot_empty: 'No recent growth data yet.',
    hot_note: d => `Gain since the previous valid snapshot · ${d}`,
    foot: '♡ Updated daily at 00:05 Vietnam time ♡',
    foot_xmas: '🎄 Merry Christmas! Let’s keep streaming for Sangwonn ♡ 🎄',
    loading: 'Loading…', dlg_no: 'Cancel', dlg_yes: 'Confirm',
    views: 'views', plays: 'plays',
    no_data: 'No data yet',
    chart_empty: 'Not enough data to draw a chart yet.',
    days_change: n => `${n}-day change`,
    overview: 'Overview', stale: '⚠ Data hasn’t been updated in over 30 hours.',
    latest_yt: 'Latest day · YouTube', latest_sc: 'Latest day · SoundCloud',
    daily_table: 'Daily growth table',
    th_platform: 'Platform', th_date: 'Latest date', th_gain: 'Gain', th_hist: 'History',
    days_with_data: n => `${n} days of data`,
    daily_chart: 'Daily growth chart',
    yt_gain: 'YouTube · views gained', sc_gain: 'SoundCloud · plays gained',
    latest_ms: 'Latest milestones', no_ms: 'No milestones reached yet.',
    songs: n => `${n} songs`, no_songs: 'No songs yet.',
    videos: n => `${n} videos`, no_cat_video: 'No videos in this group yet.', no_cat: 'No content groups yet.',
    not_found: 'Not found (it may have been archived).', go_home: 'Back to home',
    open_on: p => `Open on ${p} ↗`,
    current: u => `Current (${u})`,
    gain_prev: 'Gain since previous valid snapshot', last_valid: 'Latest valid snapshot',
    suspicious: '⚠ The counter dropped unexpectedly at the last record — waiting for an admin to check.',
    next_ms: 'Next milestone', remaining: 'to go', no_next_ms: 'No next milestone set.',
    history: 'Cumulative history', export_csv: '⬇ Export history CSV',
    page_nf: 'Page not found.',
    load_err: m => `Failed to load data: ${m}. Check the SUPABASE_URL / SUPABASE_ANON_KEY env vars on Netlify and the migrations.`,
    btn_theme_to_xmas: 'Switch to Christmas theme', btn_theme_to_normal: 'Switch to classic theme',
    btn_lang: 'Switch language', btn_music_on: 'Music on', btn_music_off: 'Music off',
    tip_music: 'tap for music ♪'
  }
};

let lang = store.get('sw-lang', (navigator.language || 'vi').toLowerCase().startsWith('vi') ? 'vi' : 'en');
const QP = new URLSearchParams(location.search);
if (QP.get('lang') && DICT[QP.get('lang')]) lang = QP.get('lang');   // ?lang=en  (không lưu lại)
if (!DICT[lang]) lang = 'vi';
export const isEmbed = QP.get('embed') === '1';
if (isEmbed) document.documentElement.classList.add('embed');
export const getLang = () => lang;
export const numLocale = () => (lang === 'vi' ? 'vi-VN' : 'en-US');
export function t(k, ...a) {
  const v = DICT[lang][k] ?? DICT.vi[k] ?? k;
  return typeof v === 'function' ? v(...a) : v;
}

/* ---------- Theme ---------- */
const isDecember = () => new Date().getMonth() === 11;
let theme = store.get('sw-theme', isDecember() ? 'xmas' : 'normal');
if (QP.get('theme') && ['normal', 'xmas'].includes(QP.get('theme'))) theme = QP.get('theme'); // ?theme=xmas
if (!['normal', 'xmas'].includes(theme)) theme = 'normal';
export const getTheme = () => theme;

/* ---------- Title letters ---------- */
function buildTitle(text) {
  const h = document.getElementById('ttl');
  if (!h) return;
  h.setAttribute('aria-label', text);
  h.textContent = '';
  let i = 0;
  text.split(' ').forEach((word, wi, arr) => {
    const w = document.createElement('span');
    w.className = 'w'; w.setAttribute('aria-hidden', 'true');
    [...word].forEach(ch => {
      const s = document.createElement('span');
      s.className = 'ch'; s.textContent = ch;
      s.style.setProperty('--i', i++);
      w.appendChild(s);
    });
    h.appendChild(w);
    if (wi < arr.length - 1) { h.appendChild(document.createTextNode(' ')); i++; }
  });
}
let customTitle = null;
export function setSiteTitle(txt) { customTitle = txt; applyStatic(); }

/* ---------- Apply static texts ---------- */
const listeners = new Set();
export const onUiChange = fn => listeners.add(fn);

function applyStatic() {
  document.documentElement.lang = lang;
  document.documentElement.dataset.theme = theme;
  const title = customTitle || t('site');
  buildTitle(title);
  document.title = title;
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n) });
  const dn = document.getElementById('dno'), dy = document.getElementById('dyes');
  if (dn) dn.textContent = t('dlg_no'); if (dy) dy.textContent = t('dlg_yes');
  const foot = document.getElementById('footTxt');
  if (foot) foot.textContent = theme === 'xmas' ? t('foot_xmas') : t('foot');
  const bt = document.getElementById('btnTheme'), bl = document.getElementById('btnLang'), bm = document.getElementById('btnMusic');
  if (bt) {
    bt.querySelector('.ic').textContent = theme === 'xmas' ? '🌼' : '🎄';
    const lbl = theme === 'xmas' ? t('btn_theme_to_normal') : t('btn_theme_to_xmas');
    bt.title = lbl; bt.setAttribute('aria-label', lbl);
  }
  if (bl) {
    bl.querySelector('.ic').textContent = lang === 'vi' ? 'VI' : 'EN';
    bl.title = t('btn_lang'); bl.setAttribute('aria-label', t('btn_lang'));
  }
  if (bm) {
    bm.classList.toggle('on', music.on);
    const lbl = music.on ? t('btn_music_off') : t('btn_music_on');
    bm.title = lbl; bm.setAttribute('aria-label', lbl); bm.setAttribute('aria-pressed', music.on);
    bm.querySelector('.ic').textContent = music.on ? '🎵' : '🔇';
  }
  const m = document.querySelector('meta[name=theme-color]');
  if (m) m.content = theme === 'xmas' ? '#65121D' : '#A60016';
}

/* ---------- Music: nhạc hộp (music box) cute, tự tổng hợp bằng WebAudio, không cần file mp3 ---------- */
const N = n => 440 * Math.pow(2, (n - 69) / 12); // MIDI -> Hz
// Concept thường: giai điệu pentatonic C vui vẻ, nhịp nhẹ (tự sáng tác)
const TUNE_NORMAL = {
  bpm: 112,
  mel: [ // [midi, beats]  0 = nghỉ
    [76,.5],[79,.5],[84,1],[83,.5],[79,.5],[81,1],
    [76,.5],[79,.5],[81,.5],[79,.5],[76,1],[0,1],
    [74,.5],[77,.5],[81,1],[79,.5],[77,.5],[76,1],
    [72,.5],[76,.5],[79,.5],[76,.5],[72,2]
  ],
  bass: [48,48,53,53,43,43,48,48] // mỗi nốt 2 beat
};
// Concept Giáng sinh: giai điệu chuông leng keng (tự sáng tác, lấy cảm hứng sleigh-bell)
const TUNE_XMAS = {
  bpm: 124,
  mel: [
    [79,.5],[79,.5],[79,1],[79,.5],[79,.5],[79,1],
    [79,.5],[84,.5],[76,.75],[77,.25],[79,2],
    [81,.5],[81,.5],[81,.75],[81,.25],[81,.5],[79,.5],[79,.5],[79,.25],[79,.25],
    [79,.5],[77,.5],[77,.5],[79,.5],[77,1],[84,1]
  ],
  bass: [48,48,53,53,55,55,48,48]
};

const music = {
  on: store.get('sw-music', '0') === '1',
  ctx: null, master: null, timer: null, nextT: 0, idx: 0, bassIdx: 0, bassAcc: 0, bellN: 0,
  tune() { return theme === 'xmas' ? TUNE_XMAS : TUNE_NORMAL; },
  ensure() {
    if (this.ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0;
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200;
    this.master.connect(lp); lp.connect(this.ctx.destination);
    return true;
  },
  note(freq, t0, dur, vol = .18, type = 'sine') {
    const c = this.ctx, o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = freq;
    o2.type = 'sine'; o2.frequency.value = freq * 2.01; // chút "kim loại" của hộp nhạc
    const g2 = c.createGain(); g2.gain.value = .35;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + .012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.max(.35, dur * 1.6));
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(this.master);
    o.start(t0); o2.start(t0); o.stop(t0 + dur * 1.7 + .1); o2.stop(t0 + dur * 1.7 + .1);
  },
  sched() {
    const c = this.ctx, T = this.tune(), beat = 60 / T.bpm;
    while (this.nextT < c.currentTime + .6) {
      const [m, b] = T.mel[this.idx];
      if (m) {
        this.note(N(m), this.nextT, b * beat, .17, 'triangle');
        if (theme === 'xmas' && this.idx % 3 === 0) this.note(N(m + 12), this.nextT, .2, .035); // leng keng
      }
      this.bassAcc += b;
      if (this.bassAcc >= 2) { // bass mỗi 2 beat
        this.bassAcc -= 2;
        const bn = T.bass[this.bassIdx % T.bass.length];
        this.note(N(bn), this.nextT, 1.2 * beat, .09, 'sine');
        this.bassIdx++;
      }
      this.nextT += b * beat;
      this.idx = (this.idx + 1) % T.mel.length;
      if (this.idx === 0) this.bassIdx = 0, this.bassAcc = 0;
    }
  },
  async start() {
    if (!this.ensure()) return;
    try { await this.ctx.resume() } catch {}
    this.on = true; store.set('sw-music', '1');
    this.idx = 0; this.bassIdx = 0; this.bassAcc = 0;
    this.nextT = this.ctx.currentTime + .08;
    const g = this.master.gain; g.cancelScheduledValues(this.ctx.currentTime);
    g.setTargetAtTime(.8, this.ctx.currentTime, .25);
    clearInterval(this.timer);
    this.timer = setInterval(() => this.sched(), 120);
    this.sched(); applyStatic();
  },
  stop() {
    this.on = false; store.set('sw-music', '0');
    if (this.ctx) this.master.gain.setTargetAtTime(0, this.ctx.currentTime, .15);
    clearInterval(this.timer); this.timer = null; applyStatic();
  },
  toggle() { this.on ? this.stop() : this.start() },
  restartTune() { if (this.on) { this.idx = 0; this.bassIdx = 0; this.bassAcc = 0; if (this.ctx) this.nextT = this.ctx.currentTime + .1; } }
};
document.addEventListener('visibilitychange', () => {
  if (!music.ctx) return;
  if (document.hidden) music.ctx.suspend(); else if (music.on) music.ctx.resume();
});

/* ---------- FX canvas: tuyết (Giáng sinh) / cánh hoa + sao lấp lánh (thường) ---------- */
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
let cv, cx, W = 0, H = 0, parts = [], bursts = [], conf = [], raf = 0, last = 0;

function resize() {
  if (!cv) return;
  const d = Math.min(devicePixelRatio || 1, 2);
  W = innerWidth; H = innerHeight;
  cv.width = W * d; cv.height = H * d; cv.style.width = W + 'px'; cv.style.height = H + 'px';
  cx.setTransform(d, 0, 0, d, 0, 0);
  seed();
}
const rnd = (a, b) => a + Math.random() * (b - a);
function seed() {
  const n = Math.round(Math.min(90, Math.max(28, W / 16)));
  parts = Array.from({ length: n }, () => mk(true));
}
function mk(init) {
  const x = theme === 'xmas';
  return {
    x: rnd(0, W), y: init ? rnd(-H, H) : rnd(-40, -10),
    r: x ? rnd(1.8, 5.2) : rnd(5, 11),
    vy: x ? rnd(22, 60) : rnd(14, 34), vx: rnd(-12, 12),
    ph: rnd(0, 6.28), sw: rnd(.6, 1.6), rot: rnd(0, 6.28), vr: rnd(-1.2, 1.2),
    kind: x ? 0 : (Math.random() < .4 ? 1 : 0), // 0 = tuyết/cánh hoa, 1 = sao nhỏ
    a: rnd(.55, .95)
  };
}
function drawStar(x, y, r, rot) {
  cx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = rot + i * Math.PI / 4, rr = i % 2 ? r * .4 : r;
    cx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  cx.closePath(); cx.fill();
}
function frame(ts) {
  raf = requestAnimationFrame(frame);
  const dt = Math.min(.05, (ts - last) / 1000 || .016); last = ts;
  cx.clearRect(0, 0, W, H);
  const xm = theme === 'xmas';
  for (const p of parts) {
    p.ph += dt * p.sw; p.rot += p.vr * dt;
    p.y += p.vy * dt; p.x += (p.vx + Math.sin(p.ph) * 18) * dt;
    if (p.y > H + 20) Object.assign(p, mk(false));
    if (p.x < -20) p.x = W + 10; else if (p.x > W + 20) p.x = -10;
    cx.globalAlpha = p.a;
    if (xm) {
      cx.fillStyle = '#fff';
      cx.shadowColor = 'rgba(120,160,200,.55)'; cx.shadowBlur = 4;
      cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, 6.283); cx.fill();
      cx.shadowBlur = 0;
    } else if (p.kind) {
      cx.fillStyle = '#D71920'; drawStar(p.x, p.y, p.r * .8, p.rot);
    } else { // cánh hoa đào / hồng nhạt xoay nhẹ
      cx.save(); cx.translate(p.x, p.y); cx.rotate(p.rot); cx.scale(1, .62);
      cx.fillStyle = p.r > 8 ? '#A60016' : '#111'; cx.beginPath(); cx.arc(0, 0, p.r, 0, 6.283); cx.fill();
      cx.restore();
    }
  }
  // click burst
  for (let i = bursts.length - 1; i >= 0; i--) {
    const b = bursts[i]; b.t += dt;
    if (b.t > .8) { bursts.splice(i, 1); continue; }
    cx.globalAlpha = 1 - b.t / .8;
    cx.fillStyle = b.c;
    const px = b.x + b.vx * b.t, py = b.y + b.vy * b.t + 120 * b.t * b.t;
    if (b.s) drawStar(px, py, b.r, b.t * 5); else { cx.beginPath(); cx.arc(px, py, b.r, 0, 6.283); cx.fill(); }
  }
  // confetti / pháo giấy ăn mừng cột mốc
  for (let i = conf.length - 1; i >= 0; i--) {
    const c = conf[i]; c.t += dt;
    if (c.t < 0) continue;
    c.vy += c.g * dt; c.vx *= (1 - c.drag * dt); c.vy *= (1 - c.drag * .4 * dt);
    c.x += (c.vx + Math.sin(c.t * 3 + c.ph) * c.sway) * dt; c.y += c.vy * dt; c.rot += c.vr * dt;
    if (c.y > H + 40 || c.t > c.life) { conf.splice(i, 1); continue; }
    cx.globalAlpha = Math.min(1, (c.life - c.t) / .7);
    cx.fillStyle = c.col; cx.save(); cx.translate(c.x, c.y); cx.rotate(c.rot);
    if (c.shape === 0) { cx.scale(1, Math.abs(Math.cos(c.t * 6 + c.ph)) * .8 + .2); cx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h); }
    else if (c.shape === 1) { cx.font = `${c.w * 2}px sans-serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('♥', 0, 0); }
    else if (c.shape === 2) drawStar(0, 0, c.w, 0);
    else { cx.beginPath(); cx.arc(0, 0, c.w * .55, 0, 6.283); cx.fill(); }
    cx.restore();
  }
  cx.globalAlpha = 1;
}
export function celebrate() {
  if (!cv || reduce.matches) return;
  const xm = theme === 'xmas';
  const cols = xm ? ['#D71920', '#A60016', '#ffffff', '#111111', '#65121D'] : ['#D71920', '#A60016', '#111111', '#ffffff', '#65121D', '#E8E6E3'];
  const shapes = xm ? [0, 0, 2, 3, 3] : [0, 0, 1, 1, 2];
  const add = o => { if (conf.length < 420) conf.push({ ph: rnd(0, 6.28), rot: rnd(0, 6.28), vr: rnd(-8, 8), col: cols[(Math.random() * cols.length) | 0], shape: shapes[(Math.random() * shapes.length) | 0], w: rnd(5, 10), h: rnd(4, 8), t: 0, ...o }); };
  for (const dir of [1, -1]) for (let i = 0; i < 55; i++) { // 2 khẩu pháo ở 2 góc dưới
    const ang = -Math.PI / 2 + dir * rnd(.12, .85), sp = rnd(420, 900);
    add({ x: dir === 1 ? 46 : W - 10, y: H - 8, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, g: 520, drag: 1.1, sway: 20, life: rnd(3.4, 5) });
  }
  for (let i = 0; i < 90; i++) add({ x: rnd(0, W), y: -20, vx: rnd(-30, 30), vy: rnd(40, 160), g: 90, drag: .3, sway: 50, life: rnd(4, 6.5), t: -rnd(0, 1.4) }); // mưa từ trên
}
export function burstAt(x, y) { burst(x, y); }
function burst(x, y) {
  if (reduce.matches) return;
  const xm = theme === 'xmas', cols = xm ? ['#fff', '#D71920', '#A60016', '#111111'] : ['#D71920', '#A60016', '#111111', '#ffffff'];
  for (let i = 0; i < 12; i++) {
    const a = rnd(0, 6.283), v = rnd(40, 130);
    bursts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, t: 0, r: rnd(2.5, 5.5), c: cols[i % cols.length], s: i % 2 === 0 });
  }
}
function initFx() {
  cv = document.getElementById('fx');
  if (!cv) return;
  cx = cv.getContext('2d');
  resize(); addEventListener('resize', resize);
  const run = () => { cancelAnimationFrame(raf); if (!reduce.matches) { last = performance.now(); raf = requestAnimationFrame(frame); } else cx.clearRect(0, 0, W, H); };
  run(); reduce.addEventListener?.('change', run);
  addEventListener('pointerdown', e => { if (!e.target.closest('input,select,textarea,dialog')) burst(e.clientX, e.clientY); });
}

/* ---------- Decor động theo concept ---------- */
function buildSeasonDecor() {
  const box = document.getElementById('season');
  if (!box) return;
  box.innerHTML = '';
  const xm = theme === 'xmas';
  const items = xm
    ? [['🎄', 'a1'], ['⭐', 'a2'], ['🎁', 'a3'], ['🔔', 'a4'], ['🧦', 'a5'], ['☃️', 'a6']]
    : [['★', 'a1'], ['✦', 'a2'], ['♥', 'a3'], ['✶', 'a4'], ['★', 'a5'], ['✦', 'a6']];
  items.forEach(([e, c]) => { const s = document.createElement('span'); s.className = 'sd ' + c; s.textContent = e; s.setAttribute('aria-hidden', 'true'); box.appendChild(s); });
  // dây đèn Giáng sinh
  const lights = document.getElementById('lights');
  if (lights) {
    lights.innerHTML = '';
    if (xm) {
      const n = Math.ceil(innerWidth / 38);
      for (let i = 0; i < n; i++) { const b = document.createElement('i'); b.style.setProperty('--d', (i % 5) * .25 + 's'); b.className = 'c' + (i % 4); lights.appendChild(b); }
    }
  }
}

/* ---------- Ảnh decor theo mùa: /decor/xmas-01.png ưu tiên khi Giáng sinh, thiếu thì dùng /decor/01.png, thiếu nữa thì ẩn ---------- */
function applyDecorImages() {
  document.querySelectorAll('img.deco').forEach(img => {
    if (!img.dataset.n) img.dataset.n = (img.getAttribute('src').match(/(\d+)\.png/) || [])[1] || '';
    const n = img.dataset.n, list = theme === 'xmas' ? [`/decor/xmas-${n}.png`, `/decor/${n}.png`] : [`/decor/${n}.png`];
    let i = 0;
    img.style.display = '';
    img.onerror = () => { if (++i < list.length) img.src = list[i]; else img.style.display = 'none'; };
    img.src = list[0];
  });
}

/* ---------- Nhãn gợi ý bật nhạc ---------- */
function showMusicHint() {
  if (music.on) return;
  const h = document.getElementById('musicHint');
  if (!h) return;
  h.textContent = t('tip_music'); h.classList.add('show');
  setTimeout(() => h.classList.remove('show'), 6000);
}

/* ---------- Dịch trang Admin (và alert/confirm/prompt) khi ở tiếng Anh ---------- */
const tr = x => (lang === 'en' ? trVi2En(x) : x);
['alert', 'confirm', 'prompt'].forEach(k => { const o = window[k].bind(window); window[k] = (m, ...r) => o(tr(String(m ?? '')), ...r); });
export const trText = tr;
export function syncAdminTranslate() { setAdminTranslate(lang === 'en', document.getElementById('app')); }

/* ---------- Public init ---------- */
export function initUi() {
  applyStatic(); syncAdminTranslate(); buildSeasonDecor(); applyDecorImages(); initFx();
  const setTheme = x => {
    if (!['normal', 'xmas'].includes(x) || x === theme) return;
    theme = x; if (!isEmbed) store.set('sw-theme', theme);
    document.documentElement.classList.add('swap'); setTimeout(() => document.documentElement.classList.remove('swap'), 700);
    applyStatic(); buildSeasonDecor(); applyDecorImages(); seed(); music.restartTune();
    listeners.forEach(f => f());
  };
  const setLang = x => {
    if (!DICT[x] || x === lang) return;
    lang = x; if (!isEmbed) store.set('sw-lang', lang);
    applyStatic(); syncAdminTranslate(); listeners.forEach(f => f());
  };
  document.getElementById('btnTheme')?.addEventListener('click', () => setTheme(theme === 'xmas' ? 'normal' : 'xmas'));
  document.getElementById('btnLang')?.addEventListener('click', () => setLang(lang === 'vi' ? 'en' : 'vi'));
  // Nhúng vào web lớn (iframe): host điều khiển bằng postMessage, và nhận chiều cao để tự co giãn iframe
  addEventListener('message', e => {
    const d = e.data; if (!d || d.type !== 'sangwon:set') return;
    if (d.theme) setTheme(d.theme);
    if (d.lang) setLang(d.lang);
    if ('music' in d) d.music ? music.start() : music.stop();
  });
  if (isEmbed && window.parent !== window) {
    const post = () => parent.postMessage({ type: 'sangwon:height', height: document.documentElement.scrollHeight }, '*');
    new ResizeObserver(post).observe(document.body); post();
  }
  document.getElementById('btnMusic')?.addEventListener('click', () => { music.toggle(); document.getElementById('musicHint')?.classList.remove('show'); });
  // Trình duyệt chặn tự phát nhạc: nếu lần trước người dùng bật, phát lại ngay khi chạm lần đầu
  if (music.on) {
    music.on = false;
    const resume = () => { music.start(); removeEventListener('pointerdown', resume); removeEventListener('keydown', resume); };
    addEventListener('pointerdown', resume, { once: false }); addEventListener('keydown', resume);
  } else setTimeout(showMusicHint, 1800);
  addEventListener('resize', () => { if (theme === 'xmas') buildSeasonDecor(); });
}
