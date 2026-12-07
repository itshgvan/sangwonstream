// Số chạy từ 0 lên giá trị thật khi cuộn tới; nháy sáng + bắn tia khi vượt qua cột mốc (data-ms="1000,1000000")
import { numLocale, burstAt } from './ui.js';
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const ease = x => 1 - Math.pow(1 - x, 4);
const show = (el, v) => {
  const n = Math.round(v), sg = el.dataset.sign && n >= 0 ? '+' : '';
  el.textContent = sg + n.toLocaleString(numLocale());
};
function flash(el) {
  el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
  setTimeout(() => el.classList.remove('flash'), 1000);
  const r = el.getBoundingClientRect(); burstAt(r.left + r.width / 2, r.top + r.height / 2);
}
function animate(el) {
  const target = Number(el.dataset.n); if (!Number.isFinite(target)) return;
  const ms = (el.dataset.ms || '').split(',').map(Number).filter(x => x > 0 && x <= target).sort((a, b) => a - b);
  const dur = Math.min(2400, 900 + Math.log10(Math.abs(target) + 1) * 230);
  let fired = 0, lastFlash = 0, t0 = 0;
  const step = ts => {
    if (!t0) t0 = ts;
    const k = Math.min(1, (ts - t0) / dur), v = target * ease(k);
    show(el, v);
    while (fired < ms.length && v >= ms[fired]) { if (ts - lastFlash > 280 || k === 1) { flash(el); lastFlash = ts; } fired++; }
    if (k < 1) requestAnimationFrame(step); else show(el, target);
  };
  requestAnimationFrame(step);
}
export function runCounts(root = document) {
  const els = [...root.querySelectorAll('.cnt[data-n]')];
  if (!els.length || reduce.matches || !('IntersectionObserver' in window)) return; // giữ nguyên số đã định dạng sẵn
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); animate(e.target); } }), { threshold: .25 });
  els.forEach(el => { show(el, 0); io.observe(el); });
}
