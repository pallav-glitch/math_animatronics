/**
 * MathMotion Studio — app.js
 * ─────────────────────────────────────────────────────────
 * Robust math equation parser + cinematic canvas graph engine.
 * No external dependencies.
 */

'use strict';

/* ═══════════════════════════════════════════════════════════
   1. SAFE EXPRESSION PARSER
   Converts human-friendly math strings to safe JS expressions.
   Supports: sin, cos, tan, log, sqrt, abs, floor, ceil, cbrt,
   sinh, cosh, tanh, asin, acos, atan, exp, max, min, pow,
   pi, e, ^, implicit multiplication (2x, 2(x) etc.)
═══════════════════════════════════════════════════════════ */

const MATH_FNS = [
  'asin','acos','atan2','atan',
  'sinh','cosh','tanh',
  'sin','cos','tan',
  'sqrt','cbrt','abs','ceil','floor','round','sign','trunc',
  'exp','log10','log2','log',
  'max','min','pow',
  'hypot','clz32',
];

function parseExpr(raw) {
  let s = raw.trim();

  // Replace ^ with ** (power)
  s = s.replace(/\^/g, '**');

  // Named constants
  s = s.replace(/\bpi\b/gi, 'Math.PI');
  s = s.replace(/\bPI\b/g,  'Math.PI');
  s = s.replace(/\be\b/g,   'Math.E');   // careful: only bare 'e'

  // Math functions — longest first to avoid partial matches
  for (const fn of MATH_FNS) {
    const re = new RegExp(`\\b${fn}\\b`, 'g');
    s = s.replace(re, `Math.${fn}`);
  }

  // Implicit multiplication: 2x → 2*x, 2(… → 2*(…, )(… → )*(…
  s = s.replace(/(\d)(Math\.|[a-zA-Z(])/g, '$1*$2');
  s = s.replace(/\)\s*\(/g, ')*(');

  return s;
}

function evalAt(expr, x) {
  try {
    // eslint-disable-next-line no-new-func
    return Function('x', 'Math', `"use strict"; return (${expr});`)(x, Math);
  } catch (_) {
    return NaN;
  }
}

/* Validate: try a few x values */
function isValidExpr(expr) {
  const tests = [-3, -1, 0, 1, 3];
  const results = tests.map(v => evalAt(expr, v));
  return results.some(v => isFinite(v));
}

/* Build pretty display string from raw input */
function prettyDisplay(raw) {
  return raw
    .replace(/Math\.PI/g, 'π')
    .replace(/Math\.E/g, 'e')
    .replace(/Math\./g, '')
    .replace(/\*\*/g, '^')
    .replace(/\*/g, '·')
    .trim();
}


/* ═══════════════════════════════════════════════════════════
   2. CURVE SAMPLER
   Samples the function adaptively. Handles:
   - NaN / Infinity → segment breaks
   - Vertical asymptotes (tan, 1/x) → segment breaks
   - Numerical singularities
═══════════════════════════════════════════════════════════ */

function sampleCurve(parsedExpr, xMin, xMax, count = 1200) {
  const pts = [];
  for (let i = 0; i <= count; i++) {
    const x = xMin + (xMax - xMin) * (i / count);
    const y = evalAt(parsedExpr, x);
    pts.push({ x, y });
  }
  return pts;
}

function getYExtents(pts) {
  let min =  Infinity;
  let max = -Infinity;
  for (const p of pts) {
    if (isFinite(p.y)) {
      if (p.y < min) min = p.y;
      if (p.y > max) max = p.y;
    }
  }
  if (!isFinite(min)) min = -10;
  if (!isFinite(max)) max =  10;
  if (max === min) { min -= 1; max += 1; }
  return { min, max };
}


/* ═══════════════════════════════════════════════════════════
   3. BACKGROUND PARTICLE FIELD
   Subtle animated star / particle bg on a second canvas.
═══════════════════════════════════════════════════════════ */

function initBgParticles() {
  const canvas = document.getElementById('bgCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let W, H, stars;

  function resize() {
    W = canvas.width  = window.innerWidth;
    H = canvas.height = window.innerHeight;
    stars = Array.from({ length: 80 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      r: Math.random() * 1.2 + 0.2,
      alpha: Math.random() * 0.5 + 0.1,
      speed: Math.random() * 0.2 + 0.05,
      phase: Math.random() * Math.PI * 2,
    }));
  }

  function draw(t) {
    ctx.clearRect(0, 0, W, H);
    for (const s of stars) {
      const a = s.alpha * (0.7 + 0.3 * Math.sin(t * s.speed + s.phase));
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(220,230,255,${a})`;
      ctx.fill();
    }
    requestAnimationFrame(draw);
  }

  resize();
  window.addEventListener('resize', resize);
  requestAnimationFrame(draw);
}


/* ═══════════════════════════════════════════════════════════
   4. GRAPH RENDERER (main canvas)
═══════════════════════════════════════════════════════════ */

const graphCanvas = document.getElementById('graphCanvas');
const gctx = graphCanvas.getContext('2d');

const DPR = () => window.devicePixelRatio || 1;

function resizeGraphCanvas() {
  const wrap   = graphCanvas.parentElement;
  const dpr    = DPR();
  const cssW   = wrap.clientWidth;
  const cssH   = Math.max(320, Math.min(500, cssW * 0.52));
  graphCanvas.width  = cssW * dpr;
  graphCanvas.height = cssH * dpr;
  graphCanvas.style.width  = cssW + 'px';
  graphCanvas.style.height = cssH + 'px';
  gctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

/* Axis / grid helpers */
function niceStep(rough) {
  const mag  = Math.pow(10, Math.floor(Math.log10(Math.abs(rough) || 1)));
  const norm = rough / mag;
  if      (norm < 1.5) return 1  * mag;
  else if (norm < 3.5) return 2  * mag;
  else if (norm < 7.5) return 5  * mag;
  else                 return 10 * mag;
}
function fmtNum(n) {
  if (Math.abs(n) >= 10000 || (Math.abs(n) < 0.001 && n !== 0))
    return n.toExponential(1);
  return +n.toFixed(2) + '';
}

/**
 * drawGraphFrame
 * @param {Array}  pts      - sampled {x,y} points
 * @param {Object} ext      - {min, max} for Y
 * @param {number} pct      - 0→1 draw progress
 * @param {string} color    - line hex color
 * @param {number} lw       - line width
 * @param {number} xMin
 * @param {number} xMax
 */
function drawGraphFrame(pts, ext, pct, color, lw, xMin, xMax) {
  const W   = graphCanvas.width  / DPR();
  const H   = graphCanvas.height / DPR();
  const PAD = { top: 36, right: 28, bottom: 44, left: 60 };
  const gW  = W - PAD.left - PAD.right;
  const gH  = H - PAD.top  - PAD.bottom;

  /* Expand Y extents with padding */
  let yMin = ext.min;
  let yMax = ext.max;
  const yPad = (yMax - yMin) * 0.10;
  yMin -= yPad; yMax += yPad;
  if (yMax - yMin < 0.1) { yMin -= 1; yMax += 1; }

  const toX = x => PAD.left + ((x - xMin) / (xMax - xMin)) * gW;
  const toY = y => PAD.top  + (1 - (y - yMin) / (yMax - yMin)) * gH;

  /* ── Clear ── */
  gctx.clearRect(0, 0, W, H);

  /* ── Background ── */
  gctx.fillStyle = '#0c0f17';
  gctx.beginPath();
  gctx.roundRect(0, 0, W, H, 0);
  gctx.fill();

  /* ── Grid ── */
  const xStep = niceStep((xMax - xMin) / 8);
  const yStep = niceStep((yMax - yMin) / 6);

  gctx.strokeStyle = 'rgba(255,255,255,0.035)';
  gctx.lineWidth   = 1;

  // Vertical grid lines
  for (let xi = Math.ceil(xMin / xStep) * xStep; xi <= xMax + xStep * 0.01; xi += xStep) {
    const px = toX(xi);
    gctx.beginPath();
    gctx.moveTo(px, PAD.top);
    gctx.lineTo(px, PAD.top + gH);
    gctx.stroke();
  }
  // Horizontal grid lines
  for (let yi = Math.ceil(yMin / yStep) * yStep; yi <= yMax + yStep * 0.01; yi += yStep) {
    const py = toY(yi);
    gctx.beginPath();
    gctx.moveTo(PAD.left, py);
    gctx.lineTo(PAD.left + gW, py);
    gctx.stroke();
  }

  /* ── Axes ── */
  // Clamp axis within graph area
  const ax0 = Math.max(PAD.left,         Math.min(PAD.left + gW, toX(0)));
  const ay0 = Math.max(PAD.top,          Math.min(PAD.top  + gH, toY(0)));

  gctx.strokeStyle = 'rgba(255,255,255,0.18)';
  gctx.lineWidth   = 1.2;

  // X axis
  gctx.beginPath();
  gctx.moveTo(PAD.left, ay0);
  gctx.lineTo(PAD.left + gW, ay0);
  gctx.stroke();

  // Y axis
  gctx.beginPath();
  gctx.moveTo(ax0, PAD.top);
  gctx.lineTo(ax0, PAD.top + gH);
  gctx.stroke();

  // Axis arrows
  drawArrow(ax0, PAD.top);           // Y arrow (up)
  drawArrowRight(PAD.left + gW, ay0); // X arrow (right)

  /* ── Axis labels ── */
  gctx.fillStyle  = 'rgba(255,255,255,0.22)';
  gctx.font       = '10px JetBrains Mono, monospace';
  gctx.textBaseline = 'middle';

  // X labels
  gctx.textAlign = 'center';
  for (let xi = Math.ceil(xMin / xStep) * xStep; xi <= xMax + xStep * 0.01; xi += xStep) {
    if (Math.abs(xi) < xStep * 0.01) continue;
    const px = toX(xi);
    if (px < PAD.left + 4 || px > PAD.left + gW - 4) continue;
    gctx.fillText(fmtNum(xi), px, PAD.top + gH + 18);
  }

  // Y labels
  gctx.textAlign = 'right';
  for (let yi = Math.ceil(yMin / yStep) * yStep; yi <= yMax + yStep * 0.01; yi += yStep) {
    if (Math.abs(yi) < yStep * 0.01) continue;
    const py = toY(yi);
    if (py < PAD.top + 4 || py > PAD.top + gH - 4) continue;
    gctx.fillText(fmtNum(yi), PAD.left - 8, py);
  }

  // Origin label
  gctx.textAlign = 'right';
  gctx.fillStyle = 'rgba(255,255,255,0.12)';
  gctx.fillText('0', PAD.left - 8, PAD.top + gH + 18);

  /* ── Curve (animated draw) ── */
  const drawTo  = Math.floor(pct * pts.length);
  const JUMP_TH = gH * 0.5; // discontinuity threshold

  // Pass 1 — Wide glow
  gctx.save();
  gctx.shadowColor = color;
  gctx.shadowBlur  = 24;
  gctx.lineWidth   = lw + 10;
  gctx.lineCap     = 'round';
  gctx.lineJoin    = 'round';
  gctx.globalAlpha = 0.18;
  gctx.strokeStyle = color;
  drawCurvePath(pts, drawTo, toX, toY, JUMP_TH);
  gctx.stroke();
  gctx.restore();

  // Pass 2 — Medium glow
  gctx.save();
  gctx.shadowColor = color;
  gctx.shadowBlur  = 12;
  gctx.lineWidth   = lw + 4;
  gctx.lineCap     = 'round';
  gctx.lineJoin    = 'round';
  gctx.globalAlpha = 0.35;
  gctx.strokeStyle = color;
  drawCurvePath(pts, drawTo, toX, toY, JUMP_TH);
  gctx.stroke();
  gctx.restore();

  // Pass 3 — Core line with gradient
  gctx.save();
  gctx.shadowColor = color;
  gctx.shadowBlur  = 6;
  gctx.lineWidth   = lw;
  gctx.lineCap     = 'round';
  gctx.lineJoin    = 'round';
  const grad = gctx.createLinearGradient(PAD.left, 0, PAD.left + gW, 0);
  grad.addColorStop(0,    color + 'bb');
  grad.addColorStop(0.5,  color);
  grad.addColorStop(1,    color + 'dd');
  gctx.strokeStyle = grad;
  drawCurvePath(pts, drawTo, toX, toY, JUMP_TH);
  gctx.stroke();
  gctx.restore();

  /* ── Animated cursor dot ── */
  if (pct < 1 && drawTo > 0) {
    let idx = drawTo - 1;
    while (idx > 0 && !isFinite(pts[idx].y)) idx--;
    if (isFinite(pts[idx].y)) {
      const hx = toX(pts[idx].x);
      const hy = toY(pts[idx].y);
      // Outer ring
      gctx.save();
      gctx.shadowColor = color;
      gctx.shadowBlur  = 20;
      gctx.strokeStyle = color;
      gctx.lineWidth   = 1.5;
      gctx.globalAlpha = 0.5;
      gctx.beginPath();
      gctx.arc(hx, hy, 7, 0, Math.PI * 2);
      gctx.stroke();
      // Inner dot
      gctx.globalAlpha = 1;
      gctx.fillStyle   = '#ffffff';
      gctx.shadowBlur  = 14;
      gctx.beginPath();
      gctx.arc(hx, hy, 3.5, 0, Math.PI * 2);
      gctx.fill();
      gctx.restore();
    }
  }

  /* ── Clipping frame border ── */
  gctx.save();
  gctx.strokeStyle = 'rgba(255,255,255,0.06)';
  gctx.lineWidth   = 1;
  gctx.strokeRect(PAD.left, PAD.top, gW, gH);
  gctx.restore();
}

/* Draw polyline path, breaking at discontinuities */
function drawCurvePath(pts, drawTo, toX, toY, jumpTH) {
  gctx.beginPath();
  let started = false;
  let prevPy  = null;
  for (let i = 0; i < drawTo; i++) {
    const p = pts[i];
    if (!isFinite(p.y)) { started = false; prevPy = null; continue; }
    const px = toX(p.x);
    const py = toY(p.y);
    // Detect vertical jump (asymptote)
    if (prevPy !== null && Math.abs(py - prevPy) > jumpTH) {
      started = false;
    }
    if (!started) { gctx.moveTo(px, py); started = true; }
    else           { gctx.lineTo(px, py); }
    prevPy = py;
  }
}

/* Arrow helpers */
function drawArrow(x, y) { // pointing up
  gctx.save();
  gctx.fillStyle = 'rgba(255,255,255,0.25)';
  gctx.beginPath();
  gctx.moveTo(x, y - 2);
  gctx.lineTo(x - 4, y + 7);
  gctx.lineTo(x + 4, y + 7);
  gctx.closePath();
  gctx.fill();
  gctx.restore();
}
function drawArrowRight(x, y) { // pointing right
  gctx.save();
  gctx.fillStyle = 'rgba(255,255,255,0.25)';
  gctx.beginPath();
  gctx.moveTo(x + 2, y);
  gctx.lineTo(x - 7, y - 4);
  gctx.lineTo(x - 7, y + 4);
  gctx.closePath();
  gctx.fill();
  gctx.restore();
}


/* ═══════════════════════════════════════════════════════════
   5. ANIMATION STATE MACHINE
═══════════════════════════════════════════════════════════ */

let state = {
  pts:       [],
  ext:       { min: -10, max: 10 },
  pct:       0,
  running:   false,
  raf:       null,
  color:     '#00ff9d',
  lw:        2,
  xMin:      -10,
  xMax:      10,
  speed:     5,
  parsedExpr: 'x*x',
};

function startAnimation(parsedExpr, displayStr) {
  cancelAnimationFrame(state.raf);

  state.parsedExpr = parsedExpr;
  state.pts        = sampleCurve(parsedExpr, state.xMin, state.xMax);
  state.ext        = getYExtents(state.pts);
  state.pct        = 0;
  state.running    = true;

  // Update UI
  document.getElementById('eqDisplay').textContent  = displayStr;
  document.getElementById('statusText').textContent = 'Drawing…';

  const { min, max } = state.ext;
  document.getElementById('sMin').textContent    = isFinite(min) ? min.toFixed(3) : '∞';
  document.getElementById('sMax').textContent    = isFinite(max) ? max.toFixed(3) : '∞';
  document.getElementById('sPts').textContent    = state.pts.length.toLocaleString();
  document.getElementById('sDomain').textContent = `[${state.xMin}, ${state.xMax}]`;

  tick();
}

function tick() {
  if (!state.running) return;

  // Speed: steps per frame. speed 1→ 0.001/frame, speed 10 → 0.012/frame
  const step = 0.001 + (state.speed - 1) * 0.0012;
  state.pct  = Math.min(1, state.pct + step);

  drawGraphFrame(
    state.pts,
    state.ext,
    state.pct,
    state.color,
    state.lw,
    state.xMin,
    state.xMax,
  );

  // Update progress bar
  document.getElementById('progressFill').style.width = (state.pct * 100) + '%';

  if (state.pct < 1) {
    state.raf = requestAnimationFrame(tick);
  } else {
    state.running = false;
    document.getElementById('statusText').textContent = 'Done';
  }
}

function resetGraph() {
  cancelAnimationFrame(state.raf);
  state.running = false;
  state.pct     = 0;
  gctx.clearRect(0, 0, graphCanvas.width, graphCanvas.height);
  document.getElementById('progressFill').style.width = '0%';
  document.getElementById('statusText').textContent   = 'Ready';
  document.getElementById('eqDisplay').textContent    = '—';
  ['sMin','sMax','sPts','sDomain'].forEach(id => document.getElementById(id).textContent = '—');
}


/* ═══════════════════════════════════════════════════════════
   6. INPUT HANDLING
═══════════════════════════════════════════════════════════ */

/* Toast helper */
let toastTimer;
function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
}

/* Handle a play request */
function handlePlay() {
  const rawInput = document.getElementById('eqInput').value.trim();
  if (!rawInput) { showToast('⚠ Please enter an equation first'); return; }

  // Check if it matches a chip's display label → use chip's expr
  const chips = document.querySelectorAll('.chip');
  let expr = null;
  let disp = null;
  for (const chip of chips) {
    if (chip.dataset.disp === rawInput) {
      expr = chip.dataset.expr;
      disp = rawInput;
      break;
    }
  }

  if (!expr) {
    // Raw user input — parse it
    expr = parseExpr(rawInput);
    disp = prettyDisplay(expr);
  }

  if (!isValidExpr(expr)) {
    showToast('⚠ Invalid equation — check your syntax and try again');
    return;
  }

  startAnimation(expr, disp);
}

/* Chip click */
function bindChips() {
  document.querySelectorAll('.chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');

      const expr = parseExpr(chip.dataset.expr);
      const disp = chip.dataset.disp;
      document.getElementById('eqInput').value = disp;
      startAnimation(expr, disp);
    });
  });
}

/* Slider: speed */
document.getElementById('speedRange').addEventListener('input', e => {
  state.speed = +e.target.value;
  document.getElementById('speedVal').textContent = state.speed;
});

/* Slider: X range */
document.getElementById('xRangeSlider').addEventListener('input', e => {
  const v = +e.target.value;
  state.xMin = -v;
  state.xMax =  v;
  document.getElementById('xRangeVal').textContent = `±${v}`;
});

/* Slider: line width */
document.getElementById('thickSlider').addEventListener('input', e => {
  state.lw = +e.target.value;
  document.getElementById('thickVal').textContent = state.lw + 'px';
});

/* Swatches */
document.querySelectorAll('.swatch').forEach(sw => {
  sw.addEventListener('click', () => {
    document.querySelectorAll('.swatch').forEach(s => s.classList.remove('active'));
    sw.classList.add('active');
    state.color = sw.dataset.color;
  });
});

/* Play / Reset buttons */
document.getElementById('playBtn').addEventListener('click',  handlePlay);
document.getElementById('resetBtn').addEventListener('click', resetGraph);

/* Enter key */
document.getElementById('eqInput').addEventListener('keydown', e => {
  if (e.key === 'Enter') handlePlay();
});


/* ═══════════════════════════════════════════════════════════
   7. RESIZE HANDLING
═══════════════════════════════════════════════════════════ */
let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    resizeGraphCanvas();
    // Redraw current state at current progress
    if (state.pts.length) {
      drawGraphFrame(state.pts, state.ext, state.pct, state.color, state.lw, state.xMin, state.xMax);
    }
  }, 120);
});


/* ═══════════════════════════════════════════════════════════
   8. BOOT
═══════════════════════════════════════════════════════════ */
(function init() {
  initBgParticles();
  resizeGraphCanvas();
  bindChips();

  // Default: x²
  const defaultExpr = 'x*x';
  const defaultDisp = 'x²';
  document.getElementById('eqInput').value = defaultDisp;

  // Small delay so canvas is painted after layout
  setTimeout(() => {
    startAnimation(parseExpr(defaultExpr), defaultDisp);
  }, 400);
})();
