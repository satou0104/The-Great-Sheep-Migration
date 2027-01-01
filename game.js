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
// ground: [x0, x1, y0, y1] — 論理座標(0〜1800 x 0〜560)
const STAGES = [
  {
    title: "はじめの谷",  theme: "VALLEY",
    ground: [[0,380,178,376],[990,1800,400,400]],
    gap: [380, 990]
  },
  {
    title: "くだり坂",    theme: "SLOPE",
    ground: [[0,120,220,220],[120,480,220,376],[950,1800,400,400]],
    gap: [480, 950]
  },
  {
    title: "ふたつの穴",  theme: "2 HOLES",
    ground: [[0,420,400,400],[560,820,400,400],[960,1800,400,400]],
    gap: [420, 960]
  },
  {
    title: "三連の谷",    theme: "3 HOLES",
    ground: [[0,380,400,400],[480,600,400,400],[700,850,400,400],[950,1800,400,400]],
    gap: [380, 950]
  },
  {
    title: "段々くだり",  theme: "STEPS",
    ground: [[0,420,340,340],[520,720,358,358],[860,1040,376,376],[1140,1800,400,400]],
    gap: [420, 1140]
  },
  {
    title: "浮島",        theme: "ISLAND",
    ground: [[0,410,400,400],[580,780,376,376],[920,1800,400,400]],
    gap: [410, 920]
  },
  {
    title: "うねる道",    theme: "ROLLING",
    ground: [[0,460,390,340],[940,1380,340,400],[1380,1800,400,400]],
    gap: [460, 940]
  },
  {
    title: "高台から",    theme: "CLIFF",
    ground: [[0,410,330,330],[880,1180,362,362],[1180,1420,362,400],[1420,1800,400,400]],
    gap: [410, 880]
  },
  {
    title: "谷と小島",    theme: "COMBO",
    ground: [[0,380,348,368],[490,620,368,368],[750,870,383,383],[950,1140,383,400],[1140,1800,400,400]],
    gap: [380, 1140]
  },
  {
    title: "ゴツゴツ道",  theme: "GAUNTLET",
    ground: [[0,360,328,348],[460,580,362,362],[680,800,378,378],[880,990,394,394],[1080,1800,400,400]],
    gap: [360, 1080]
  }
];

// ===== 論理座標系 =====
const LW = 1800, LH = 560; // 論理幅・高さ（横幅2倍）
const DOOR_X     = 1700;
const DOOR_ENTER = 1650;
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
  const container = canvas.parentElement;
  const rect = container.getBoundingClientRect();
  
  // 横幅は論理幅1800に対してアスペクト比を維持
  // 縦画面でも横スクロール前提で横幅を確保
  const aspectRatio = LW / LH;
  const canvasHeight = rect.height;
  const canvasWidth = canvasHeight * aspectRatio;
  
  canvas.width  = Math.round(canvasWidth * devicePixelRatio);
  canvas.height = Math.round(canvasHeight * devicePixelRatio);
  
  canvas.style.width  = canvasWidth + "px";
  canvas.style.height = canvasHeight + "px";
  
  scale = canvas.width / LW;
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
let pointerStartX = 0;
let pointerStartY = 0;
let isHorizontalScroll = false;

function onPointerDown(e) {
  if (phase !== "game" || running) return;
  if (e.button !== undefined && e.button !== 0) return;

  pointerStartX = e.clientX;
  pointerStartY = e.clientY;
  isHorizontalScroll = false;

  const pt = toLogical(e.clientX, e.clientY);
  const lavaY = LH * LAVA_Y_RATIO;

  // 描画可能エリア判定（マグマより上かつ画面内）
  if (pt.y >= lavaY || pt.y < 0 || pt.x < 0 || pt.x > LW) {
    // 描画不可エリアではスクロールを許可
    return;
  }
  if (inkUsed >= inkBudget) {
    updateStatus("資源切れ！↺でやり直すと回復します");
    return;
  }

  // ここでは preventDefault しない（スクロール判定のため）
  isDrawing = true;
  drawPts = [pt];
}

function onPointerMove(e) {
  if (!isDrawing) return;

  // 移動距離を計算
  const dx = Math.abs(e.clientX - pointerStartX);
  const dy = Math.abs(e.clientY - pointerStartY);

  // 横移動が縦移動より大きい場合はスクロールと判定
  if (!isHorizontalScroll && dx > dy && dx > 10) {
    isHorizontalScroll = true;
    isDrawing = false;
    drawPts = [];
    return;
  }

  // 明確に縦移動または短距離なら描画モード
  if (!isHorizontalScroll && (dy > 5 || drawPts.length > 1)) {
    e.preventDefault(); // 描画が確定したらスクロールを防止
    canvas.setPointerCapture(e.pointerId);
  } else if (isHorizontalScroll) {
    return; // スクロールモードでは何もしない
  }

  const pt = toLogical(e.clientX, e.clientY);
  const prev = drawPts[drawPts.length - 1];
  const pdx = pt.x - prev.x, pdy = pt.y - prev.y;
  const dist = Math.hypot(pdx, pdy);
  if (dist < 3) return;

  const remaining = inkBudget - inkUsed - polyLen(drawPts);
  if (remaining <= 0) { isDrawing = false; return; }

  const frac = Math.min(1, remaining / dist);
  drawPts.push({ x: prev.x + pdx * frac, y: prev.y + pdy * frac });
  updateInkBar();
}

function onPointerUp(e) {
  if (isHorizontalScroll) {
    isHorizontalScroll = false;
    isDrawing = false;
    drawPts = [];
    return;
  }

  if (!isDrawing) return;
  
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

  // 雲（ワイド画面用に配置追加）
  drawCloud(180, 70, 1.1, now);
  drawCloud(520, 90, 0.85, now);
  drawCloud(950, 55, 0.95, now);
  drawCloud(1320, 80, 0.75, now);
  drawCloud(1580, 65, 1.0, now);
}

function drawCloud(lx, ly, sc, now) {
  const cx = scaleX(lx + Math.sin(now * 0.0003) * 12);
  const cy = scaleY(ly);
  const r  = scaleX(45 * sc);

  ctx.save();
  ctx.globalAlpha = 0.3;

  // 雲の影
  ctx.fillStyle = "#a8c0d0";
  for (const [ox, oy, rr] of [
    [0, 0, r], 
    [-r * 0.75, r * 0.35, r * 0.75], 
    [r * 0.75, r * 0.35, r * 0.75],
    [-r * 0.4, r * 0.6, r * 0.6], 
    [r * 0.4, r * 0.6, r * 0.6],
    [0, r * 0.75, r * 0.5]
  ]) {
    ctx.beginPath();
    ctx.arc(cx + ox, cy + oy + scaleY(6), rr, 0, Math.PI * 2);
    ctx.fill();
  }

  // 雲本体
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = "#e8f4f8";
  for (const [ox, oy, rr] of [
    [0, 0, r], 
    [-r * 0.75, r * 0.35, r * 0.75], 
    [r * 0.75, r * 0.35, r * 0.75],
    [-r * 0.4, r * 0.6, r * 0.6], 
    [r * 0.4, r * 0.6, r * 0.6],
    [0, r * 0.75, r * 0.5]
  ]) {
    ctx.beginPath();
    ctx.arc(cx + ox, cy + oy, rr, 0, Math.PI * 2);
    ctx.fill();
  }

  // ハイライト
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(cx - r * 0.3, cy - r * 0.3, r * 0.4, 0, Math.PI * 2);
  ctx.fill();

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
  const w  = scaleX(120);  // 幅3倍
  const h  = scaleY(140);  // 高さ3倍弱

  // 影
  ctx.save();
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = "#000";
  ctx.beginPath();
  ctx.ellipse(cx, cy + scaleY(8), w * 0.6, scaleY(12), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // === 石壁（基礎） ===
  ctx.fillStyle = "#4a4a4a";
  ctx.fillRect(cx - w / 2, cy - h * 0.35, w, h * 0.35);
  // 石のブロック模様
  ctx.strokeStyle = "#3a3a3a";
  ctx.lineWidth = scaleX(1.5);
  for (let yy = 0; yy < 6; yy++) {
    const offset = (yy % 2) * scaleX(20);
    for (let xx = 0; xx < 6; xx++) {
      const bx = cx - w / 2 + offset + xx * scaleX(22);
      const by = cy - h * 0.35 + yy * scaleY(8);
      ctx.strokeRect(bx, by, scaleX(22), scaleY(8));
    }
  }

  // === 木造部分（上部） ===
  const woodY = cy - h * 0.35;
  ctx.fillStyle = "#8b6f47";
  ctx.fillRect(cx - w / 2, woodY - h * 0.65, w, h * 0.65);

  // 横板の模様
  ctx.strokeStyle = "#6d5739";
  ctx.lineWidth = scaleX(2);
  for (let i = 0; i < 12; i++) {
    const yy = woodY - h * 0.65 + i * scaleY(8);
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, yy);
    ctx.lineTo(cx + w / 2, yy);
    ctx.stroke();
  }

  // === 扉 ===
  const doorW = scaleX(40);
  const doorH = scaleY(70);
  const doorX = cx;
  const doorY = cy - doorH;

  // 扉枠
  ctx.fillStyle = "#3a2f26";
  ctx.fillRect(doorX - doorW / 2 - scaleX(3), doorY, doorW + scaleX(6), doorH);

  // 扉本体
  const doorGrad = ctx.createLinearGradient(doorX - doorW / 2, doorY, doorX + doorW / 2, doorY);
  doorGrad.addColorStop(0, "#c4935a");
  doorGrad.addColorStop(0.5, "#d4a56b");
  doorGrad.addColorStop(1, "#c4935a");
  ctx.fillStyle = doorGrad;
  ctx.fillRect(doorX - doorW / 2, doorY, doorW, doorH);

  // 扉の板目
  ctx.strokeStyle = "#a07845";
  ctx.lineWidth = scaleX(3);
  for (let i = 0; i < 5; i++) {
    const px = doorX - doorW / 2 + i * scaleX(10);
    ctx.beginPath();
    ctx.moveTo(px, doorY);
    ctx.lineTo(px, doorY + doorH);
    ctx.stroke();
  }

  // 取っ手
  ctx.fillStyle = "#ffe066";
  ctx.beginPath();
  ctx.arc(doorX + scaleX(12), doorY + doorH / 2, scaleX(4), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#d4a400";
  ctx.lineWidth = scaleX(1.5);
  ctx.stroke();

  // === 窓（2つ） ===
  for (const ox of [-25, 25]) {
    const wx = cx + scaleX(ox);
    const wy = woodY - h * 0.45;
    const ww = scaleX(20);
    const wh = scaleY(24);

    // 窓枠
    ctx.fillStyle = "#3a2f26";
    ctx.fillRect(wx - ww / 2 - scaleX(2), wy - scaleY(2), ww + scaleX(4), wh + scaleY(4));

    // ガラス
    const glassGrad = ctx.createRadialGradient(wx, wy + wh / 2, 0, wx, wy + wh / 2, ww / 2);
    glassGrad.addColorStop(0, "#a8d8ea");
    glassGrad.addColorStop(1, "#79a8c0");
    ctx.fillStyle = glassGrad;
    ctx.fillRect(wx - ww / 2, wy, ww, wh);

    // 窓の十字
    ctx.strokeStyle = "#3a2f26";
    ctx.lineWidth = scaleX(2);
    ctx.beginPath();
    ctx.moveTo(wx - ww / 2, wy + wh / 2);
    ctx.lineTo(wx + ww / 2, wy + wh / 2);
    ctx.moveTo(wx, wy);
    ctx.lineTo(wx, wy + wh);
    ctx.stroke();

    // 光の反射
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = "#fff";
    ctx.fillRect(wx - ww / 2 + scaleX(2), wy + scaleY(2), scaleX(6), scaleY(6));
    ctx.restore();
  }

  // === 屋根 ===
  const roofY = woodY - h * 0.65;
  const roofH = scaleY(45);

  // 屋根の影
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.beginPath();
  ctx.moveTo(cx, roofY - roofH);
  ctx.lineTo(cx + w * 0.65, roofY);
  ctx.lineTo(cx - w * 0.65, roofY);
  ctx.closePath();
  ctx.fill();

  // 屋根本体（赤茶色）
  const roofGrad = ctx.createLinearGradient(cx, roofY - roofH, cx, roofY);
  roofGrad.addColorStop(0, "#a84532");
  roofGrad.addColorStop(1, "#8b3526");
  ctx.fillStyle = roofGrad;
  ctx.beginPath();
  ctx.moveTo(cx, roofY - roofH);
  ctx.lineTo(cx + w * 0.6, roofY);
  ctx.lineTo(cx - w * 0.6, roofY);
  ctx.closePath();
  ctx.fill();

  // 屋根の瓦模様
  ctx.strokeStyle = "#7a2b1e";
  ctx.lineWidth = scaleX(1.5);
  for (let i = 0; i < 8; i++) {
    const yy = roofY - roofH + i * scaleY(6);
    const ww = (w * 0.6) * (1 - i / 8);
    ctx.beginPath();
    ctx.moveTo(cx - ww, yy);
    ctx.lineTo(cx + ww, yy);
    ctx.stroke();
  }

  // 煙突
  const chimW = scaleX(14);
  const chimH = scaleY(35);
  const chimX = cx - w * 0.3;
  const chimY = roofY - roofH * 0.6;
  ctx.fillStyle = "#4a3a32";
  ctx.fillRect(chimX - chimW / 2, chimY - chimH, chimW, chimH);
  ctx.strokeStyle = "#2a1a12";
  ctx.lineWidth = scaleX(1);
  ctx.strokeRect(chimX - chimW / 2, chimY - chimH, chimW, chimH);
  // 煙突の口
  ctx.fillStyle = "#2a1a12";
  ctx.fillRect(chimX - chimW / 2 - scaleX(2), chimY - chimH, chimW + scaleX(4), scaleY(4));

  // 煙
  ctx.save();
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = "#c8c8c8";
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(
      chimX + scaleX((i - 1) * 6), 
      chimY - chimH - scaleY(8 + i * 10),
      scaleX(6 + i * 3), 
      0, Math.PI * 2
    );
    ctx.fill();
  }
  ctx.restore();

  // === GOALテキスト ===
  const fsize = Math.max(18, scaleX(24));
  ctx.font = `900 ${fsize}px "Arial Black", "Courier New", sans-serif`;
  ctx.fillStyle = "#ffe066";
  ctx.strokeStyle = "#2a1a12";
  ctx.lineWidth = scaleX(3);
  ctx.textAlign = "center";
  ctx.strokeText("GOAL", cx, roofY - roofH - scaleY(12));
  ctx.fillText("GOAL", cx, roofY - roofH - scaleY(12));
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
