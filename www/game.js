"use strict";

// ===== 定数 =====
const WALK_SPEED    = 90;   // px/sec（論理座標）
const SPAWN_DELAY   = 500;  // ms
const PERSON_COUNT  = 10;
const GOAL_COUNT    = 8;
const GRAVITY       = 500;
const LAVA_Y_RATIO  = 0.82; // 論理高さに対するマグマ上端の割合
const MAX_SLOPE     = 2.5;  // 歩ける最大傾斜
const MAX_RISE      = 0.55; // 論理高さに対する橋の最高点の割合
const JOINT_TOL     = 22;   // 橋/地面に接続とみなす距離（論理px）
const FAST_SPEED    = 2.0;
const INK_RATIO     = 1.6;  // (GAP幅) × この倍率 = インク上限

// ===== ステージデータ =====
// ground: [x0, x1, y0, y1] — 論理座標(0〜900 x 0〜560)
const STAGES = [
  {
    title: "はじめの谷",  theme: "VALLEY",
    ground: [[0,260,178,376],[595,900,400,400]],
    gap: [260, 595]
  },
  {
    title: "くだり坂",    theme: "SLOPE",
    ground: [[0,80,220,220],[80,330,220,376],[575,900,400,400]],
    gap: [330, 575]
  },
  {
    title: "ふたつの穴",  theme: "2 HOLES",
    ground: [[0,280,400,400],[340,460,400,400],[520,900,400,400]],
    gap: [280, 520]
  },
  {
    title: "三連の谷",    theme: "3 HOLES",
    ground: [[0,260,400,400],[310,380,400,400],[430,500,400,400],[555,900,400,400]],
    gap: [260, 555]
  },
  {
    title: "段々くだり",  theme: "STEPS",
    ground: [[0,290,340,340],[355,445,358,358],[505,600,376,376],[660,900,400,400]],
    gap: [290, 660]
  },
  {
    title: "浮島",        theme: "ISLAND",
    ground: [[0,280,400,400],[355,455,376,376],[525,900,400,400]],
    gap: [280, 525]
  },
  {
    title: "うねる道",    theme: "ROLLING",
    ground: [[0,310,390,340],[570,780,340,400],[780,900,400,400]],
    gap: [310, 570]
  },
  {
    title: "高台から",    theme: "CLIFF",
    ground: [[0,280,330,330],[530,660,362,362],[660,780,362,400],[780,900,400,400]],
    gap: [280, 530]
  },
  {
    title: "谷と小島",    theme: "COMBO",
    ground: [[0,255,348,368],[312,385,368,368],[445,508,383,383],[568,648,383,400],[648,900,400,400]],
    gap: [255, 648]
  },
  {
    title: "ゴツゴツ道",  theme: "GAUNTLET",
    ground: [[0,245,328,348],[298,362,362,362],[412,468,378,378],[518,568,394,394],[620,900,400,400]],
    gap: [245, 620]
  }
];

// ===== 論理座標系 =====
const LW = 900, LH = 560; // 論理幅・高さ
const DOOR_X     = 845;
const DOOR_ENTER = 820;
const GROUND_Y   = 400;

// ===== 状態 =====
let canvas, ctx;
let stageIdx = 0;
let highestUnlocked = 1;
let phase = "title"; // title / howto / stages / game / result

// ゲーム内状態
let bridges    = [];
let drawPts    = [];
let isDrawing  = false;
let inkUsed    = 0;
let inkBudget  = 0;
let people     = [];
let spawned    = 0;
let rescued    = 0;
let particles  = [];
let running    = false;   // シミュレーション動作中
let gameTime   = 0;
let nextSpawn  = 0;
let lastFrame  = 0;
let rafId      = 0;
let speedMul   = 1;

// スケール（論理→CSS表示）
let scale = 1;

// ===== 初期化 =====
function init() {
  canvas = document.getElementById("gameCanvas");
  ctx = canvas.getContext("2d");

  // セーブデータ読み込み
  const saved = Number(localStorage.getItem("sheepHighStage"));
  highestUnlocked = Number.isInteger(saved) ? Math.max(1, Math.min(STAGES.length, saved)) : 1;

  // canvasリサイズ
  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);

  // タッチ/ポインター
  canvas.addEventListener("pointerdown",   onPointerDown,   { passive: false });
  canvas.addEventListener("pointermove",   onPointerMove,   { passive: false });
  canvas.addEventListener("pointerup",     onPointerUp,     { passive: false });
  canvas.addEventListener("pointercancel", onPointerUp,     { passive: false });

  // ボタン
  $("btn-start").addEventListener("click", () => goStages());
  $("btn-howto").addEventListener("click", () => showScreen("screen-howto"));
  $("btn-howto-back").addEventListener("click", () => showScreen("screen-title"));
  $("btn-stages-back").addEventListener("click", () => showScreen("screen-title"));
  $("btn-back").addEventListener("click", () => goStages());
  $("btn-reset").addEventListener("click", () => resetStage());
  $("btn-play").addEventListener("click", () => startSim());
  $("btn-next").addEventListener("click", () => {
    if (stageIdx + 1 < STAGES.length) startStage(stageIdx + 1);
  });
  $("btn-retry").addEventListener("click", () => startStage(stageIdx));
  $("btn-result-stages").addEventListener("click", () => goStages());

  showScreen("screen-title");
  requestAnimationFrame(drawIdle);
}

function $(id) { return document.getElementById(id); }

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  canvas.width  = Math.round(rect.width  * devicePixelRatio);
  canvas.height = Math.round(rect.height * devicePixelRatio);
  scale = (canvas.width / LW);
  if (phase === "game") drawFrame(lastFrame || performance.now());
}

// ===== 画面切替 =====
function showScreen(id) {
  document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
  document.getElementById(id).classList.add("active");
  phase = id.replace("screen-", "");
}

function goStages() {
  cancelAnimationFrame(rafId);
  running = false;
  buildStageGrid();
  showScreen("screen-stages");
}

function buildStageGrid() {
  const grid = $("stage-grid");
  grid.innerHTML = "";
  STAGES.forEach((s, i) => {
    const btn = document.createElement("button");
    btn.className = "stage-btn";
    const cleared = (i + 1) < highestUnlocked;
    const locked  = (i + 1) > highestUnlocked;
    if (cleared) btn.classList.add("cleared");
    if (locked)  btn.classList.add("locked");
    btn.innerHTML = `
      ${cleared ? '<span class="check">✓</span>' : ""}
      <span class="snum">${String(i + 1).padStart(2, "0")}</span>
      <span class="stheme">${locked ? "LOCK" : s.theme}</span>
    `;
    if (!locked) btn.addEventListener("click", () => startStage(i));
    grid.appendChild(btn);
  });
}

// ===== ステージ開始 =====
function startStage(idx) {
  stageIdx = idx;
  const st = STAGES[stageIdx];

  // インク上限
  const gapWidth = st.gap[1] - st.gap[0];
  inkBudget = Math.round(gapWidth * INK_RATIO);

  resetState();
  showScreen("screen-game");
  $("stage-label").textContent = `STAGE ${String(stageIdx + 1).padStart(2, "0")}`;
  updateInkBar();
  updateStatus("橋を描いてSTARTを押そう");

  resizeCanvas();
  cancelAnimationFrame(rafId);
  lastFrame = performance.now();
  rafId = requestAnimationFrame(drawFrame);
}

function resetState() {
  bridges   = [];
  drawPts   = [];
  isDrawing = false;
  inkUsed   = 0;
  people    = [];
  spawned   = 0;
  rescued   = 0;
  particles = [];
  running   = false;
  speedMul  = 1;
  gameTime  = 0;
  nextSpawn = 400;
  $("rescued-count").textContent = "0";
  $("btn-play").disabled = false;
  $("btn-play").textContent = "▶ START";
}

function resetStage() {
  resetState();
  updateInkBar();
  updateStatus("橋を描いてSTARTを押そう");
}

function startSim() {
  if (running) return;
  running   = true;
  lastFrame = performance.now();
  gameTime  = 0;
  nextSpawn = 400;
  $("btn-play").disabled = true;
  $("btn-play").textContent = "▶ 走行中";
  updateStatus("ひつじが動き出した！");
}

// ===== 座標変換 =====
// CSS表示座標 → 論理座標
function toLogical(cx, cy) {
  const rect = canvas.getBoundingClientRect();
  const px = (cx - rect.left) * devicePixelRatio;
  const py = (cy - rect.top)  * devicePixelRatio;
  return { x: px / scale, y: py / (canvas.height / LH) };
}

// 論理座標 → Canvas描画座標
function toCanvas(lx, ly) {
  return {
    x: lx * scale,
    y: ly * (canvas.height / LH)
  };
}

function scaleX(v) { return v * scale; }
function scaleY(v) { return v * (canvas.height / LH); }

// ===== 地面Y =====
function groundYAt(lx) {
  for (const [x0, x1, y0, y1] of STAGES[stageIdx].ground) {
    if (lx < x0 || lx > x1) continue;
    const t = (lx - x0) / (x1 - x0);
    return y0 + (y1 - y0) * t;
  }
  return null;
}

// ===== 橋Y =====
function bridgeYAt(lx) {
  const lavaY = LH * LAVA_Y_RATIO;
  const maxRise = LH * MAX_RISE;
  let best = null;
  for (const br of bridges) {
    for (let i = 1; i < br.length; i++) {
      const a = br[i - 1], b = br[i];
      if (b.x < a.x) continue;
      if (lx < a.x || lx > b.x) continue;
      const dx = b.x - a.x;
      if (dx < 1) continue;
      const t = (lx - a.x) / dx;
      const y = a.y + (b.y - a.y) * t;
      const slope = Math.abs((b.y - a.y) / dx);
      if (slope > MAX_SLOPE) continue;
      if (y >= lavaY || y < maxRise) continue;
      if (best === null || y < best) best = y;
    }
  }
  return best;
}

// ===== 歩行面Y =====
function surfaceAt(lx) {
  const gy = groundYAt(lx);
  const by = bridgeYAt(lx);
  if (by !== null && (gy === null || by < gy)) return { y: by, type: "bridge" };
  if (gy !== null) return { y: gy, type: "ground" };
  return null;
}

// ===== 橋に接続しているか =====
function connectedToSupport(pt) {
  // 地面に近い
  for (const [x0, x1] of STAGES[stageIdx].ground) {
    const nx = Math.max(x0, Math.min(x1, pt.x));
    const gy = groundYAt(nx);
    if (gy !== null && Math.hypot(pt.x - nx, pt.y - gy) <= JOINT_TOL) return true;
  }
  // 既存橋に近い
  for (const br of bridges) {
    for (let i = 1; i < br.length; i++) {
      if (distPtSeg(pt, br[i - 1], br[i]) <= JOINT_TOL) return true;
    }
  }
  return false;
}

function distPtSeg(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
  return Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t));
}

function polyLen(pts) {
  let l = 0;
  for (let i = 1; i < pts.length; i++)
    l += Math.hypot(pts[i].x - pts[i-1].x, pts[i].y - pts[i-1].y);
  return l;
}

// ===== ポインターイベント =====
function onPointerDown(e) {
  if (phase !== "game" || running) return;
  if (e.button !== undefined && e.button !== 0) return;
  e.preventDefault();

  const pt = toLogical(e.clientX, e.clientY);
  const lavaY = LH * LAVA_Y_RATIO;

  // 描画可能エリア判定（マグマより上かつ画面内）
  if (pt.y >= lavaY || pt.y < 0 || pt.x < 0 || pt.x > LW) return;
  if (inkUsed >= inkBudget) {
    updateStatus("資源切れ！↺でやり直すと回復します");
    return;
  }

  isDrawing = true;
  drawPts = [pt];
  canvas.setPointerCapture(e.pointerId);
}

function onPointerMove(e) {
  if (!isDrawing) return;
  e.preventDefault();
  const pt = toLogical(e.clientX, e.clientY);

  const prev = drawPts[drawPts.length - 1];
  const dx = pt.x - prev.x, dy = pt.y - prev.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 3) return;

  const remaining = inkBudget - inkUsed - polyLen(drawPts);
  if (remaining <= 0) { isDrawing = false; return; }

  const frac = Math.min(1, remaining / dist);
  drawPts.push({ x: prev.x + dx * frac, y: prev.y + dy * frac });
  updateInkBar();
}

function onPointerUp(e) {
  if (!isDrawing) return;
  e.preventDefault();
  isDrawing = false;
  if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);

  if (drawPts.length < 2) { drawPts = []; return; }

  // 左から右に正規化
  const pts = [...drawPts];
  if (pts[pts.length - 1].x < pts[0].x) pts.reverse();

  // バリデーション
  const err = validateBridge(pts);
  if (err) {
    updateStatus("✗ " + err);
    drawPts = [];
    return;
  }

  inkUsed += polyLen(pts);
  bridges.push(pts);
  drawPts = [];
  updateInkBar();
  updateStatus(`橋を追加！資源あと ${Math.ceil(inkBudget - inkUsed)}`);
}

function validateBridge(pts) {
  const lavaY  = LH * LAVA_Y_RATIO;
  const maxRise = LH * MAX_RISE;

  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const dx = b.x - a.x;
    // 右方向のみ
    if (dx < -4) return "左から右へ描いてください";
    // マグマ判定
    if (Math.max(a.y, b.y) >= lavaY) return "マグマに沈んでいます";
    // 高すぎ
    if (Math.min(a.y, b.y) < maxRise) return "高すぎます";
    // 急すぎる坂
    if (dx > 2 && Math.abs((b.y - a.y) / dx) > MAX_SLOPE) return "坂が急すぎます";
  }

  // 端点が地面か橋に接続しているか
  if (!connectedToSupport(pts[0]) && !connectedToSupport(pts[pts.length - 1])) {
    return "端を地面か橋につないでください";
  }
  return null;
}

// ===== インクバー更新 =====
function updateInkBar() {
  const pct = inkBudget > 0 ? Math.max(0, (inkBudget - inkUsed) / inkBudget) * 100 : 100;
  const bar = $("ink-bar");
  bar.style.width = pct + "%";
  bar.classList.toggle("low", pct < 25);
}

function updateStatus(msg) {
  $("status-text").textContent = msg;
}

// ===== ひつじ生成 =====
function spawnPerson() {
  const startY = groundYAt(20) ?? GROUND_Y;
  people.push({
    id: spawned++,
    x: 20,
    y: startY,
    vy: 0,
    state: "walk",   // walk | fall | enter | done
    enterAt: 0,
    enterX: 0,
    phase: spawned * 0.9,
    resolved: false
  });
}

function resolvePerson(p, success) {
  if (p.resolved) return;
  p.resolved = true;
  p.state = success ? "done" : "lost";
  if (success) {
    rescued++;
    $("rescued-count").textContent = String(rescued);
    burst(DOOR_X, GROUND_Y - 20, "#79c0ff", 8);
    updateStatus(`${rescued}匹ゴール！`);
  }
}

// ===== パーティクル =====
function burst(lx, ly, color, n) {
  for (let i = 0; i < n; i++) {
    const ang = (Math.PI * 2 * i) / n;
    const spd = 60 + (i % 3) * 30;
    particles.push({
      x: lx, y: ly,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 40,
      life: 0.6, maxLife: 0.6, color
    });
  }
}

// ===== ゲームループ =====
function drawIdle(ts) {
  if (phase !== "game") {
    rafId = requestAnimationFrame(drawIdle);
    return;
  }
  rafId = requestAnimationFrame(drawFrame);
}

function drawFrame(ts) {
  if (phase !== "game") {
    rafId = requestAnimationFrame(drawIdle);
    return;
  }

  const realDt = Math.min((ts - lastFrame) / 1000, 0.05);
  lastFrame = ts;
  const dt = realDt * speedMul;

  if (running) {
    gameTime += dt * 1000;
    updateSim(dt, gameTime);
  }

  render(gameTime || ts);
  rafId = requestAnimationFrame(drawFrame);
}

function updateSim(dt, now) {
  const lavaY = LH * LAVA_Y_RATIO;

  // ひつじ生成
  if (spawned < PERSON_COUNT && now >= nextSpawn) {
    spawnPerson();
    nextSpawn = now + SPAWN_DELAY;
  }

  for (const p of people) {
    if (p.resolved) continue;

    if (p.state === "fall") {
      p.vy += GRAVITY * dt;
      p.x  += 20 * dt;
      p.y  += p.vy * dt;
      const surf = surfaceAt(p.x);
      if (surf && p.vy > 0 && p.y >= surf.y) {
        p.y   = surf.y;
        p.vy  = 0;
        p.state = "walk";
      }
      if (p.y >= lavaY && !p.resolved) {
        burst(p.x, lavaY, "#ff6b35", 7);
        resolvePerson(p, false);
      }
      continue;
    }

    if (p.state === "enter") {
      const prog = Math.min(1, (now - p.enterAt) / 500);
      p.x = p.enterX + (DOOR_X - p.enterX) * (1 - Math.pow(1 - prog, 2));
      const gy = groundYAt(p.x);
      if (gy !== null) p.y = gy;
      if (prog >= 1) resolvePerson(p, true);
      continue;
    }

    // walk
    p.x += WALK_SPEED * dt;
    const surf = surfaceAt(p.x);
    if (!surf) {
      p.state = "fall";
      p.vy = 10;
      continue;
    }
    const maxStep = MAX_SLOPE * WALK_SPEED * dt + 3;
    if (surf.y - p.y > maxStep) {
      p.state = "fall";
      p.vy = 10;
      continue;
    }
    p.y = surf.y;
    if (p.x >= DOOR_ENTER) {
      p.state   = "enter";
      p.enterAt = now;
      p.enterX  = p.x;
    }
  }

  // パーティクル更新
  for (const pt of particles) {
    pt.x  += pt.vx * dt;
    pt.y  += pt.vy * dt;
    pt.vy += 60 * dt;
    pt.life -= dt;
  }
  particles = particles.filter(pt => pt.life > 0);

  // 終了判定
  if (spawned === PERSON_COUNT && people.every(p => p.resolved)) {
    finishGame();
  }
}

function finishGame() {
  running = false;
  cancelAnimationFrame(rafId);

  const cleared = rescued >= GOAL_COUNT;

  if (cleared) {
    highestUnlocked = Math.max(highestUnlocked, Math.min(STAGES.length, stageIdx + 2));
    localStorage.setItem("sheepHighStage", String(highestUnlocked));
  }

  $("result-kicker").textContent = `STAGE ${String(stageIdx + 1).padStart(2, "0")} ${cleared ? "CLEAR" : "FAILED"}`;
  const titleEl = $("result-title");
  titleEl.textContent = cleared ? "クリア！" : "あと少し！";
  titleEl.className   = cleared ? "clear"    : "fail";
  $("result-message").textContent = cleared
    ? `${rescued}匹がゴールに入りました！`
    : `${rescued}匹ゴール。あと${GOAL_COUNT - rescued}匹でクリアです。`;
  $("result-stars").textContent = cleared
    ? (rescued === PERSON_COUNT ? "★★★" : rescued >= 9 ? "★★" : "★")
    : "";

  const nextBtn = $("btn-next");
  nextBtn.style.display = (cleared && stageIdx + 1 < STAGES.length) ? "" : "none";

  showScreen("screen-result");
}

// ===== 描画 =====
function render(now) {
  const W = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, W, H);

  drawBackground(W, H, now);
  drawLava(W, H, now);
  drawGround();
  drawGoal();

  // 確定橋
  for (const br of bridges) drawBridge(br, 1.0);
  // 描画中プレビュー
  if (isDrawing && drawPts.length >= 2) drawBridge(drawPts, 0.55);

  drawPeople(now);
  drawParticles();

  // ガイドライン（橋未描画のとき）
  if (bridges.length === 0 && !running) drawGuide();
}

function drawBackground(W, H, now) {
  // グラデーション空
  const grad = ctx.createLinearGradient(0, 0, 0, H * 0.72);
  grad.addColorStop(0, "#1a2744");
  grad.addColorStop(1, "#2d5a3d");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H * 0.72);

  // 雲
  drawCloud(120, 80, 0.9, now);
  drawCloud(500, 55, 0.65, now);
  drawCloud(780, 95, 0.75, now);
}

function drawCloud(lx, ly, sc, now) {
  const cx = scaleX(lx + Math.sin(now * 0.0003) * 8);
  const cy = scaleY(ly);
  const r  = scaleX(28 * sc);
  ctx.save();
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = "#c8e6ff";
  for (const [ox, oy, rr] of [
    [0, 0, r], [-r * 0.7, r * 0.3, r * 0.7], [r * 0.7, r * 0.3, r * 0.7],
    [-r * 0.35, r * 0.55, r * 0.55], [r * 0.35, r * 0.55, r * 0.55]
  ]) {
    ctx.beginPath();
    ctx.arc(cx + ox, cy + oy, rr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawLava(W, H, now) {
  const lavaY = H * LAVA_Y_RATIO;
  // マグマ本体
  const lavaGrad = ctx.createLinearGradient(0, lavaY, 0, H);
  lavaGrad.addColorStop(0, "#ff4500");
  lavaGrad.addColorStop(0.4, "#cc2200");
  lavaGrad.addColorStop(1, "#880000");
  ctx.fillStyle = lavaGrad;
  ctx.fillRect(0, lavaY, W, H - lavaY);

  // 波
  ctx.save();
  ctx.globalAlpha = 0.6;
  const waveOffset = (now * 0.05) % scaleX(60);
  for (let i = 0; i < 20; i++) {
    const wx = (i * scaleX(60) - waveOffset + W * 2) % W;
    const wy = lavaY + scaleY(4 + (i % 3) * 10);
    ctx.fillStyle = i % 2 ? "#ff7722" : "#ffaa44";
    ctx.fillRect(wx, wy, scaleX(28), scaleY(4));
  }
  ctx.restore();

  // 境界グロー
  const glowGrad = ctx.createLinearGradient(0, lavaY - scaleY(12), 0, lavaY + scaleY(4));
  glowGrad.addColorStop(0, "rgba(255,100,0,0)");
  glowGrad.addColorStop(1, "rgba(255,100,0,0.5)");
  ctx.fillStyle = glowGrad;
  ctx.fillRect(0, lavaY - scaleY(12), W, scaleY(16));
}

function drawGround() {
  for (const seg of STAGES[stageIdx].ground) {
    const [x0, x1, y0, y1] = seg;
    const ax = scaleX(x0), ay = scaleY(y0);
    const bx = scaleX(x1), by = scaleY(y1);
    const H  = canvas.height;

    // 地面の塗り
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.lineTo(bx, H);
    ctx.lineTo(ax, H);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, ay, 0, ay + scaleY(40));
    grad.addColorStop(0, "#4a7c59");
    grad.addColorStop(0.3, "#3d6b4a");
    grad.addColorStop(1, "#2a4d35");
    ctx.fillStyle = grad;
    ctx.fill();

    // 草の縁
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.lineWidth = scaleY(5);
    ctx.strokeStyle = "#6abf7b";
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(ax, ay + scaleY(5));
    ctx.lineTo(bx, by + scaleY(5));
    ctx.lineWidth = scaleY(3);
    ctx.strokeStyle = "#3d6b4a";
    ctx.stroke();
  }
}

function drawGoal() {
  const cx = scaleX(DOOR_X);
  const cy = scaleY(GROUND_Y);
  const w  = scaleX(44);
  const h  = scaleY(50);

  // 扉枠
  ctx.fillStyle = "#4a3728";
  ctx.fillRect(cx - w / 2, cy - h, w, h);

  // 扉
  ctx.fillStyle = "#c8935a";
  ctx.fillRect(cx - w / 2 + scaleX(4), cy - h + scaleY(4), w - scaleX(8), h - scaleY(4));

  // 扉の溝
  ctx.fillStyle = "#a07040";
  ctx.fillRect(cx - scaleX(2), cy - h + scaleY(8), scaleX(4), h - scaleY(18));

  // 取っ手
  ctx.fillStyle = "#ffe066";
  ctx.beginPath();
  ctx.arc(cx + scaleX(8), cy - scaleY(20), scaleX(3), 0, Math.PI * 2);
  ctx.fill();

  // 屋根
  ctx.fillStyle = "#8b6914";
  ctx.fillRect(cx - w / 2 - scaleX(4), cy - h - scaleY(6), w + scaleX(8), scaleY(7));
  ctx.fillRect(cx - w / 2 - scaleX(2), cy - h - scaleY(12), w + scaleX(4), scaleY(7));
  ctx.fillRect(cx - w / 2 + scaleX(2), cy - h - scaleY(18), w - scaleX(4), scaleY(7));

  // GOALテキスト
  const fsize = Math.max(10, scaleX(11));
  ctx.font = `bold ${fsize}px "Courier New", monospace`;
  ctx.fillStyle = "#ffe066";
  ctx.textAlign = "center";
  ctx.fillText("GOAL", cx, cy - h - scaleY(22));
}

function drawBridge(pts, alpha) {
  if (pts.length < 2) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const cPts = pts.map(p => toCanvas(p.x, p.y));

  // 影
  ctx.strokeStyle = "rgba(0,0,0,0.4)";
  ctx.lineWidth = scaleX(12);
  ctx.beginPath();
  ctx.moveTo(cPts[0].x, cPts[0].y + scaleY(4));
  for (let i = 1; i < cPts.length; i++) ctx.lineTo(cPts[i].x, cPts[i].y + scaleY(4));
  ctx.stroke();

  // 木の板（太い）
  ctx.strokeStyle = "#7a5c3a";
  ctx.lineWidth = scaleX(10);
  ctx.beginPath();
  ctx.moveTo(cPts[0].x, cPts[0].y);
  for (let i = 1; i < cPts.length; i++) ctx.lineTo(cPts[i].x, cPts[i].y);
  ctx.stroke();

  // ハイライト
  ctx.strokeStyle = "#c49a6c";
  ctx.lineWidth = scaleX(4);
  ctx.beginPath();
  ctx.moveTo(cPts[0].x, cPts[0].y);
  for (let i = 1; i < cPts.length; i++) ctx.lineTo(cPts[i].x, cPts[i].y);
  ctx.stroke();

  // 板目
  ctx.strokeStyle = "#5a3f22";
  ctx.lineWidth = scaleX(2);
  let dist = 0;
  for (let i = 1; i < cPts.length; i++) {
    const a = cPts[i - 1], b = cPts[i];
    const seg = Math.hypot(b.x - a.x, b.y - a.y);
    const plankSpacing = scaleX(16);
    while (dist < seg) {
      const t = dist / seg;
      const px = a.x + (b.x - a.x) * t;
      const py = a.y + (b.y - a.y) * t;
      const ang = Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(0, -scaleX(6));
      ctx.lineTo(0, scaleX(6));
      ctx.stroke();
      ctx.restore();
      dist += plankSpacing;
    }
    dist -= seg;
  }

  ctx.restore();
}

function drawGuide() {
  const st  = STAGES[stageIdx];
  const ax  = scaleX(st.gap[0]);
  const bx  = scaleX(st.gap[1]);
  const gy  = scaleY(GROUND_Y);

  ctx.save();
  ctx.setLineDash([scaleX(8), scaleX(8)]);
  ctx.strokeStyle = "rgba(255,224,102,0.4)";
  ctx.lineWidth = scaleX(2);
  ctx.beginPath();
  ctx.moveTo(ax, gy);
  ctx.lineTo(bx, gy);
  ctx.stroke();

  // 端マーカー
  ctx.setLineDash([]);
  ctx.fillStyle = "rgba(255,224,102,0.5)";
  for (const x of [ax, bx]) {
    ctx.beginPath();
    ctx.arc(x, gy, scaleX(5), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ===== ひつじ描画 =====
function drawPeople(now) {
  for (const p of people) {
    if (p.state === "done") continue;
    drawSheep(p, now);
  }
}

function drawSheep(p, now) {
  const cx = toCanvas(p.x, p.y);
  const moving = p.state === "walk" || p.state === "enter";
  const falling = p.state === "fall";

  ctx.save();
  ctx.translate(cx.x, cx.y);

  if (falling) ctx.rotate(0.4 + Math.sin(now * 0.002 + p.phase) * 0.15);
  if (p.state === "lost") ctx.globalAlpha = 0.3;

  const sc = scaleX(1);
  const legSwing = moving ? Math.sin(now * 0.008 + p.phase) * 4 * sc : 0;

  // 脚
  ctx.fillStyle = "#c8a882";
  for (const [ox, oy] of [
    [-7 + legSwing,  0], [-2 - legSwing, 0],
    [ 4 + legSwing,  0], [ 9 - legSwing, 0]
  ]) {
    ctx.fillRect(ox * sc, oy * sc, 3 * sc, 10 * sc);
  }

  // 影
  ctx.fillStyle = "rgba(0,0,0,0.2)";
  ctx.beginPath();
  ctx.ellipse(0, 11 * sc, 14 * sc, 3 * sc, 0, 0, Math.PI * 2);
  ctx.fill();

  // 体（羊毛）
  ctx.fillStyle = "#eee9d8";
  ctx.beginPath();
  ctx.ellipse(0, -10 * sc, 14 * sc, 10 * sc, 0, 0, Math.PI * 2);
  ctx.fill();

  // 毛のでこぼこ
  ctx.fillStyle = "#ddd8c4";
  for (const [ox, oy] of [[-8,-16],[0,-18],[8,-16],[-11,-10],[11,-10]]) {
    ctx.beginPath();
    ctx.arc(ox * sc, oy * sc, 4 * sc, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#eee9d8";
  for (const [ox, oy] of [[-6,-17],[2,-19],[9,-15],[-10,-11],[10,-11]]) {
    ctx.beginPath();
    ctx.arc(ox * sc, oy * sc, 3 * sc, 0, Math.PI * 2);
    ctx.fill();
  }

  // 頭
  ctx.fillStyle = "#c8a882";
  ctx.beginPath();
  ctx.ellipse(10 * sc, -14 * sc, 7 * sc, 6 * sc, 0.2, 0, Math.PI * 2);
  ctx.fill();

  // 目
  ctx.fillStyle = "#2c2320";
  ctx.beginPath();
  ctx.arc(14 * sc, -16 * sc, 1.5 * sc, 0, Math.PI * 2);
  ctx.fill();

  // 耳
  ctx.fillStyle = "#e8a87c";
  ctx.beginPath();
  ctx.ellipse(8 * sc, -20 * sc, 3 * sc, 2 * sc, -0.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawParticles() {
  for (const p of particles) {
    const c = toCanvas(p.x, p.y);
    ctx.save();
    ctx.globalAlpha = p.life / p.maxLife;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(c.x, c.y, scaleX(4), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// ===== 起動 =====
window.addEventListener("DOMContentLoaded", init);
