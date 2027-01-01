const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const overlay = document.getElementById("overlay");
const mainScreen = document.getElementById("mainScreen");
const stageScreen = document.getElementById("stageScreen");
const howToScreen = document.getElementById("howToScreen");
const resultScreen = document.getElementById("resultScreen");
const menuStartButton = document.getElementById("menuStartButton");
const howToButton = document.getElementById("howToButton");
const stageBackButton = document.getElementById("stageBackButton");
const howToBackButton = document.getElementById("howToBackButton");
const stageGrid = document.getElementById("stageGrid");
const stageLabel = document.getElementById("stageLabel");
const stageSelectButton = document.getElementById("stageSelectButton");
const resultKicker = document.getElementById("resultKicker");
const resultTitle = document.getElementById("resultTitle");
const resultMessage = document.getElementById("resultMessage");
const nextStageButton = document.getElementById("nextStageButton");
const retryButton = document.getElementById("retryButton");
const resultStageButton = document.getElementById("resultStageButton");
const resetButton = document.getElementById("resetButton");
const playButton = document.getElementById("playButton");
const speedButton = document.getElementById("speedButton");
const inkProgress = document.getElementById("inkProgress");
const rescuedText = document.getElementById("rescued");
const statusText = document.getElementById("statusText");

const WIDTH = 900;
const HEIGHT = 560;
const GROUND_Y = 400;
const WATERLINE_Y = 434;
const MAX_BRIDGE_RISE = 280;
const MAX_WALKABLE_SLOPE = 2.2;
const BRIDGE_JOINT_TOLERANCE = 18;
const INK_PER_GAP_WIDTH = 1.5;
const FAST_FORWARD_SPEED = 1.5;
let GAP_LEFT = 352;
let GAP_RIGHT = 592;
const PERSON_COUNT = 10;
const GOAL_COUNT = 8;
const WALK_SPEED = 105;
const SPAWN_INTERVAL = 1800;
const DOOR_X = 820;
const DOOR_ENTRY_X = 800;
const ENTRY_DURATION = 620;
const PIXEL_SIZE = 2;

// Canvas初期化とリサイズ対応
function initCanvas() {
  // 内部解像度は固定（900x560）
  canvas.width = WIDTH * PIXEL_SIZE;
  canvas.height = HEIGHT * PIXEL_SIZE;
  
  ctx.scale(1 / PIXEL_SIZE, 1 / PIXEL_SIZE);
  ctx.imageSmoothingEnabled = false;
}

// リサイズ時の再描画
window.addEventListener('resize', () => {
  if (playing) {
    draw(gameTime);
  }
});

initCanvas();
  {
    title: "はじめの谷", theme: "SLOPE", left: 352, right: 592,
    ground: [
      [0, 80, 134, 134],
      [80, 180, 134, 158],
      [180, 260, 158, 178],
      [260, 352, 178, 376],
      [592, 900, 400, 400]
    ]
  },
  {
    title: "くだり坂", theme: "SLOPE", left: 330, right: 575,
    ground: [
      [0, 80, 220, 220],
      [80, 160, 220, 244],
      [160, 230, 244, 260],
      [230, 285, 260, 292],
      [285, 330, 292, 376],
      [575, 700, 388, 400],
      [700, 900, 400, 400]
    ]
  },
  {
    title: "ふたつの穴", theme: "2 HOLES", left: 300, right: 520,
    ground: [[0, 300, 400, 400], [350, 462, 400, 400], [520, 900, 400, 400]]
  },
  {
    title: "三連の谷", theme: "3 HOLES", left: 270, right: 557,
    ground: [[0, 270, 400, 400], [322, 385, 400, 400], [439, 505, 400, 400], [557, 900, 400, 400]]
  },
  {
    title: "段々くだり", theme: "STEPS", left: 295, right: 660,
    ground: [[0, 295, 350, 350], [355, 445, 365, 365], [505, 600, 382, 382], [660, 900, 400, 400]]
  },
  {
    title: "浮島", theme: "ISLAND", left: 290, right: 535,
    ground: [[0, 290, 400, 400], [365, 460, 376, 376], [535, 900, 400, 400]]
  },
  {
    title: "うねる道", theme: "ROLLING", left: 320, right: 570,
    ground: [[0, 320, 390, 350], [570, 780, 350, 400], [780, 900, 400, 400]]
  },
  {
    title: "高台から", theme: "CLIFF", left: 285, right: 530,
    ground: [[0, 285, 340, 340], [530, 650, 370, 370], [650, 770, 370, 400], [770, 900, 400, 400]]
  },
  {
    title: "谷と小島", theme: "COMBO", left: 260, right: 650,
    ground: [[0, 260, 350, 370], [318, 390, 370, 370], [450, 510, 385, 385], [570, 650, 385, 400], [650, 900, 400, 400]]
  },
  {
    title: "ゴツゴツ道", theme: "GAUNTLET", left: 250, right: 620,
    ground: [[0, 250, 330, 350], [300, 365, 365, 365], [415, 470, 380, 380], [520, 570, 395, 395], [620, 900, 400, 400]]
  }
];
const savedUnlockedStage = Number(localStorage.getItem("bridgeRescueHighestStage"));
let highestUnlockedStage = Number.isInteger(savedUnlockedStage)
  ? Math.min(stages.length, Math.max(1, savedUnlockedStage))
  : 1;

let stageIndex = 0;
let playing = false;
let simulationStarted = false;
let drawing = false;
let drawPoints = [];
let bridges = [];
let bridgeResult = { valid: false, reason: "両岸をつなぐ線を描こう" };
let inkBudget = 0;
let inkUsed = 0;
let inkExhausted = false;
let people = [];
let spawned = 0;
let rescued = 0;
let gameTime = 0;
let nextSpawnAt = 0;
let lastFrameAt = 0;
let frameId = 0;
let particles = [];
let speedMultiplier = 1;

const clouds = [
  { x: 100, y: 90, scale: 1 },
  { x: 700, y: 145, scale: 0.8 },
  { x: 440, y: 63, scale: 0.58 }
];

function setStageGeometry() {
  GAP_LEFT = stages[stageIndex].left;
  GAP_RIGHT = stages[stageIndex].right;
  stageLabel.textContent = `${String(stageIndex + 1).padStart(2, "0")} / ${stages.length}`;
  inkBudget = Math.round((GAP_RIGHT - GAP_LEFT) * INK_PER_GAP_WIDTH);
}

function groundYAt(x) {
  for (const [left, right, startY, endY] of stages[stageIndex].ground) {
    if (x < left || x > right) continue;
    const amount = (x - left) / (right - left);
    return startY + (endY - startY) * amount;
  }
  return null;
}

function showScreen(screen) {
  for (const panel of [mainScreen, stageScreen, howToScreen, resultScreen]) {
    panel.hidden = panel !== screen;
  }
  overlay.classList.remove("hidden");
}

function populateStageGrid() {
  stageGrid.replaceChildren();
  stages.forEach((stage, index) => {
    const number = index + 1;
    const button = document.createElement("button");
    button.type = "button";
    button.disabled = number > highestUnlockedStage;
    button.setAttribute("aria-label", button.disabled
      ? `ステージ${number}「${stage.title}」、ロック中`
      : `ステージ${number}「${stage.title}」を選ぶ`);

    const numberText = document.createElement("span");
    numberText.textContent = String(number).padStart(2, "0");
    const caption = document.createElement("small");
    caption.textContent = button.disabled ? "LOCK" : stage.theme;
    button.append(numberText, caption);
    button.addEventListener("click", () => startStage(index));
    stageGrid.appendChild(button);
  });
}

function openStageSelect() {
  if (playing) {
    playing = false;
    cancelAnimationFrame(frameId);
  }
  populateStageGrid();
  showScreen(stageScreen);
}

function resetGame() {
  cancelAnimationFrame(frameId);
  playing = false;
  simulationStarted = false;
  drawing = false;
  drawPoints = [];
  bridges = [];
  bridgeResult = { valid: false, reason: "両岸をつなぐ線を描こう" };
  inkUsed = 0;
  inkExhausted = false;
  speedMultiplier = 1;
  updatePlayButton();
  updateSpeedButton();
  updateInkMeter();
  people = [];
  spawned = 0;
  rescued = 0;
  particles = [];
  rescuedText.textContent = "0";
  statusText.textContent = "橋は何度でも描き直せます";
  draw(performance.now());
}

function startStage(index) {
  if (index < 0 || index >= highestUnlockedStage) return;
  stageIndex = index;
  setStageGeometry();
  resetGame();
  playing = true;
  overlay.classList.add("hidden");
  lastFrameAt = performance.now();
  gameTime = 0;
  nextSpawnAt = 450;
  statusText.textContent = "橋を描いたら、▶でひつじを歩かせよう";
  updatePlayButton();
  frameId = requestAnimationFrame(loop);
}

function finishGame() {
  playing = false;
  simulationStarted = false;
  updatePlayButton();
  if (rescued >= GOAL_COUNT) {
    resultKicker.textContent = `STAGE ${String(stageIndex + 1).padStart(2, "0")} CLEAR`;
    resultTitle.textContent = "クリア！";
    resultMessage.innerHTML = `10人中${rescued}人がゴールしました。<br />みんなを無事に送り届けた！`;
    highestUnlockedStage = Math.max(highestUnlockedStage, Math.min(stages.length, stageIndex + 2));
    localStorage.setItem("bridgeRescueHighestStage", String(highestUnlockedStage));
    nextStageButton.hidden = stageIndex + 1 >= stages.length;
  } else {
    resultKicker.textContent = `STAGE ${String(stageIndex + 1).padStart(2, "0")} FAILED`;
    resultTitle.textContent = "あと少し！";
    resultMessage.innerHTML = `${rescued}人がゴールしました。<br />あと${GOAL_COUNT - rescued}人でクリアです。`;
    nextStageButton.hidden = true;
  }
  populateStageGrid();
  showScreen(resultScreen);
}

function pointFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * WIDTH,
    y: ((event.clientY - rect.top) / rect.height) * HEIGHT
  };
}

function polylineLength(points) {
  let length = 0;
  for (let i = 1; i < points.length; i++) {
    length += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  }
  return length;
}

function updateInkMeter() {
  const draftLength = drawing ? polylineLength(drawPoints) : 0;
  const remaining = Math.max(0, inkBudget - inkUsed - draftLength);
  inkProgress.max = inkBudget;
  inkProgress.value = remaining;
  inkProgress.setAttribute("aria-valuetext", `資源残量 ${Math.ceil(remaining)} / ${inkBudget}`);
}

function updateSpeedButton() {
  const fastForward = speedMultiplier > 1;
  speedButton.textContent = fastForward ? "▶ 1.5×" : "▶ 1×";
  speedButton.setAttribute("aria-pressed", String(fastForward));
  speedButton.title = fastForward ? "通常速度に戻す" : "1.5倍速にする";
}

function updatePlayButton() {
  playButton.textContent = "START";
  playButton.disabled = simulationStarted || !playing;
  playButton.setAttribute("aria-label", simulationStarted ? "ひつじが移動中" : "ひつじを歩かせる");
  playButton.title = simulationStarted ? "ひつじが移動中" : "ひつじを歩かせる";
  playButton.setAttribute("aria-pressed", String(simulationStarted));
}

function addDrawPoint(point) {
  const clipped = {
    x: Math.max(0, Math.min(WIDTH, point.x)),
    y: Math.max(0, Math.min(HEIGHT, point.y))
  };
  const previous = drawPoints[drawPoints.length - 1];
  if (!previous) {
    drawPoints.push(clipped);
    updateInkMeter();
    return;
  }

  const dx = clipped.x - previous.x;
  const dy = clipped.y - previous.y;
  const distance = Math.hypot(dx, dy);
  if (distance === 0) return;

  const remaining = Math.max(0, inkBudget - inkUsed - polylineLength(drawPoints));
  if (remaining === 0) {
    inkExhausted = true;
    updateInkMeter();
    return;
  }
  if (distance >= 4 || distance >= remaining) {
    const scale = Math.min(1, remaining / distance);
    drawPoints.push({ x: previous.x + dx * scale, y: previous.y + dy * scale });
    if (distance >= remaining) inkExhausted = true;
  }
  updateInkMeter();
}

function handlePointerDown(event) {
  if (!playing || event.button !== undefined && event.button !== 0) return;
  if (inkUsed >= inkBudget) {
    statusText.textContent = "資源切れ！やり直すと全量回復します";
    return;
  }
  const point = pointFromEvent(event);
  const withinDrawingArea = point.x >= GAP_LEFT - 55 && point.x <= GAP_RIGHT + 55 &&
    point.y >= GROUND_Y - 135 && point.y <= GROUND_Y + 28;
  if (!withinDrawingArea && !isConnectedToSupport(point)) return;

  drawing = true;
  drawPoints = [];
  addDrawPoint(point);
  canvas.setPointerCapture(event.pointerId);
  event.preventDefault();
}

function handlePointerMove(event) {
  if (!drawing) return;
  addDrawPoint(pointFromEvent(event));
  event.preventDefault();
}

function handlePointerUp(event) {
  if (!drawing) return;
  addDrawPoint(pointFromEvent(event));
  drawing = false;
  if (canvas.hasPointerCapture(event.pointerId)) {
    canvas.releasePointerCapture(event.pointerId);
  }

  if (drawPoints.length >= 2) {
    const points = normalizePoints(drawPoints);
    bridgeResult = validateBridge(points);
    if (!bridgeResult.valid) {
      inkExhausted = inkUsed >= inkBudget;
      statusText.textContent = `書けません：${bridgeResult.reason}（資源は減りません）`;
    } else {
      inkUsed += polylineLength(points);
      inkExhausted = inkUsed >= inkBudget;
      bridges.push({ points });
      statusText.textContent = inkExhausted
        ? "線を追加！資源切れ（やり直すと回復）"
        : `線を追加！あと${Math.ceil(inkBudget - inkUsed)}使えます`;
    }
  } else {
    statusText.textContent = "もう少し長く描いて、両岸をつなごう";
  }
  drawPoints = [];
  updateInkMeter();
}

function normalizePoints(points) {
  const normalized = points.map((point) => ({ x: point.x, y: point.y }));
  if (normalized[normalized.length - 1].x < normalized[0].x) {
    normalized.reverse();
  }
  return normalized;
}

function distanceToSegment(point, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared === 0) return Math.hypot(point.x - a.x, point.y - a.y);
  const amount = Math.max(0, Math.min(1,
    ((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSquared));
  return Math.hypot(point.x - (a.x + dx * amount), point.y - (a.y + dy * amount));
}

function isConnectedToSupport(point) {
  for (const [left, right] of stages[stageIndex].ground) {
    const nearestX = Math.max(left, Math.min(right, point.x));
    const groundY = groundYAt(nearestX);
    if (groundY !== null &&
        Math.hypot(point.x - nearestX, point.y - groundY) <= BRIDGE_JOINT_TOLERANCE) {
      return true;
    }
  }

  for (const bridge of bridges) {
    for (let i = 1; i < bridge.points.length; i++) {
      if (distanceToSegment(point, bridge.points[i - 1], bridge.points[i]) <= BRIDGE_JOINT_TOLERANCE) {
        return true;
      }
    }
  }
  return false;
}

function validateBridge(points) {
  if (points.length < 2) {
    return { valid: false, reason: "線をもう少し長く描こう" };
  }

  for (let i = 1; i < points.length; i++) {
    const dx = points[i].x - points[i - 1].x;
    const dy = points[i].y - points[i - 1].y;
    const horizontalDistance = Math.abs(dx);
    if (dx < -4) {
      return { valid: false, reason: "線は左から右へ描こう" };
    }
    if (Math.min(points[i].y, points[i - 1].y) < GROUND_Y - MAX_BRIDGE_RISE) {
      return { valid: false, reason: "線が高すぎます。もう少し低く描いてください" };
    }
    if (Math.max(points[i].y, points[i - 1].y) >= WATERLINE_Y) {
      return { valid: false, reason: "線がマグマに沈んでいます" };
    }
    if ((horizontalDistance <= 2 && Math.abs(dy) > 4) ||
        (horizontalDistance > 2 && Math.abs(dy) / horizontalDistance > MAX_WALKABLE_SLOPE)) {
      return { valid: false, reason: "坂が急すぎるみたい。ゆるやかに描こう" };
    }
  }

  if (!isConnectedToSupport(points[0]) &&
      !isConnectedToSupport(points[points.length - 1])) {
    return { valid: false, reason: "線の端を地面か別の橋につないでください" };
  }

  return { valid: true, reason: "" };
}

function bridgeYAt(x) {
  let support = null;
  for (const bridge of bridges) {
    for (let i = 1; i < bridge.points.length; i++) {
      const a = bridge.points[i - 1];
      const b = bridge.points[i];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      if (Math.abs(dx) < 1 || x < Math.min(a.x, b.x) || x > Math.max(a.x, b.x)) continue;
      const slope = Math.abs(dy / dx);
      if (slope > MAX_WALKABLE_SLOPE) continue;
      const amount = (x - a.x) / dx;
      const y = a.y + dy * amount;
      if (y < GROUND_Y - MAX_BRIDGE_RISE || y >= WATERLINE_Y) continue;
      if (!support || slope < support.slope) support = { y, slope };
    }
  }
  return support ? support.y : null;
}

function walkingSurfaceAt(x) {
  const groundY = groundYAt(x);
  const bridgeY = bridgeYAt(x);
  if (bridgeY !== null && (groundY === null || bridgeY < groundY)) {
    return { y: bridgeY, state: "crossing" };
  }
  return groundY === null ? null : { y: groundY, state: "walking" };
}

function spawnPerson(now) {
  const startGroundY = groundYAt(24);
  people.push({
    id: spawned,
    x: 24,
    y: startGroundY === null ? GROUND_Y : startGroundY,
    state: "walking",
    fallSpeed: 0,
    splashed: false,
    enteringAt: 0,
    entryStartX: 0,
    resolved: false,
    phase: spawned * 0.8
  });
  spawned++;
  nextSpawnAt = now + SPAWN_INTERVAL;
}

function resolvePerson(person, success) {
  if (person.resolved) return;
  person.resolved = true;
  person.state = success ? "arrived" : "lost";
  if (success) {
    rescued++;
    rescuedText.textContent = String(rescued);
    makeBurst(DOOR_X, GROUND_Y - 15, "#ffe2a5", 7);
    statusText.textContent = `${rescued}人がゴール！`;
  }
}

function makeBurst(x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count;
    const speed = 18 + (i % 4) * 8;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 15,
      life: 0.65,
      maxLife: 0.65,
      color
    });
  }
}

function updatePeople(dt, now) {
  const elapsed = now;
  if (spawned < PERSON_COUNT && elapsed >= nextSpawnAt) {
    spawnPerson(elapsed);
  }

  for (const person of people) {
    if (person.resolved) continue;

    if (person.state === "falling") {
      person.fallSpeed += 260 * dt;
      person.x += 18 * dt;
      const nextY = person.y + person.fallSpeed * dt;
      const landingSurface = walkingSurfaceAt(person.x);
      if (landingSurface && person.y <= landingSurface.y && nextY >= landingSurface.y) {
        person.y = landingSurface.y;
        person.state = landingSurface.state;
        person.fallSpeed = 0;
        continue;
      }
      person.y = nextY;
      if (person.y >= WATERLINE_Y && !person.splashed) {
        person.splashed = true;
        makeBurst(person.x, WATERLINE_Y + 4, "#ffb34e", 9);
        resolvePerson(person, false);
      }
      continue;
    }

    if (person.state === "entering") {
      const progress = Math.min(1, (now - person.enteringAt) / ENTRY_DURATION);
      const eased = 1 - Math.pow(1 - progress, 2);
      person.x = person.entryStartX + (DOOR_X - person.entryStartX) * eased;
      const groundY = groundYAt(person.x);
      person.y = groundY === null ? GROUND_Y : groundY;
      if (progress >= 1) resolvePerson(person, true);
      continue;
    }

    person.x += WALK_SPEED * dt;
    const surface = walkingSurfaceAt(person.x);
    if (!surface) {
      person.state = "falling";
      person.fallSpeed = 12;
      statusText.textContent = "橋の先がなくて落ちた！続きの道を描こう";
      continue;
    }
    const maxStepDown = MAX_WALKABLE_SLOPE * WALK_SPEED * dt + 2;
    if (surface.y - person.y > maxStepDown) {
      person.state = "falling";
      person.fallSpeed = 12;
      statusText.textContent = "段差から落下中！";
      continue;
    }
    person.state = surface.state;
    person.y = surface.y;

    if (person.state === "walking" && person.x >= DOOR_ENTRY_X) {
      person.state = "entering";
      person.entryStartX = person.x;
      person.enteringAt = now;
    }
  }

  updateParticles(dt);

  if (spawned === PERSON_COUNT && people.length === PERSON_COUNT &&
      people.every((person) => person.resolved)) {
    finishGame();
  }
}

function updateParticles(dt) {
  for (const p of particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 22 * dt;
    p.life -= dt;
  }
  particles = particles.filter((p) => p.life > 0);
}

function drawSky() {
  ctx.fillStyle = "#78b7c5";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = "#8fc4c3";
  ctx.fillRect(0, 176, WIDTH, 128);
  ctx.fillStyle = "#abc9b5";
  ctx.fillRect(0, 304, WIDTH, 112);

  ctx.fillStyle = "#d7d59b";
  ctx.fillRect(700, 68, 76, 76);
  ctx.fillStyle = "#f4e4ae";
  ctx.fillRect(712, 80, 52, 52);
  ctx.fillStyle = "#fff0c4";
  ctx.fillRect(720, 84, 20, 8);

  for (const cloud of clouds) drawCloud(cloud.x, cloud.y, cloud.scale);

  ctx.fillStyle = "#8bb3a8";
  ctx.beginPath();
  ctx.moveTo(0, 328);
  ctx.lineTo(80, 328);
  ctx.lineTo(80, 304);
  ctx.lineTo(152, 304);
  ctx.lineTo(152, 280);
  ctx.lineTo(240, 280);
  ctx.lineTo(240, 304);
  ctx.lineTo(344, 304);
  ctx.lineTo(344, 280);
  ctx.lineTo(424, 280);
  ctx.lineTo(424, 304);
  ctx.lineTo(544, 304);
  ctx.lineTo(544, 280);
  ctx.lineTo(632, 280);
  ctx.lineTo(632, 304);
  ctx.lineTo(736, 304);
  ctx.lineTo(736, 328);
  ctx.lineTo(900, 328);
  ctx.lineTo(900, 432);
  ctx.lineTo(0, 432);
  ctx.fill();
}

function drawCloud(x, y, scale) {
  const unit = Math.max(4, Math.round((8 * scale) / PIXEL_SIZE) * PIXEL_SIZE);
  const left = Math.round(x / PIXEL_SIZE) * PIXEL_SIZE;
  const top = Math.round(y / PIXEL_SIZE) * PIXEL_SIZE;
  ctx.fillStyle = "#b8d3c9";
  ctx.fillRect(left + unit, top + unit, unit * 5, unit * 2);
  ctx.fillRect(left + unit * 2, top, unit * 3, unit * 3);
  ctx.fillRect(left, top + unit * 2, unit * 2, unit);
  ctx.fillRect(left + unit * 5, top + unit * 2, unit * 2, unit);
  ctx.fillStyle = "#d3ded0";
  ctx.fillRect(left + unit * 2, top + unit, unit * 2, unit);
}

function drawWater(now) {
  ctx.fillStyle = "#ad3929";
  ctx.fillRect(0, WATERLINE_Y, WIDTH, HEIGHT - WATERLINE_Y);
  for (let i = 0; i < 24; i++) {
    const x = Math.floor((i * 47 + (now / 70) % 47) / PIXEL_SIZE) * PIXEL_SIZE;
    const y = 436 + (i * 32) % 104;
    ctx.fillStyle = i % 2 ? "#f05a32" : "#ff963d";
    ctx.fillRect(x, y, 24, 4);
    ctx.fillStyle = "#ffd166";
    ctx.fillRect(x + 8, y - 4, 8, 4);
  }
}

function drawLand() {
  const groups = [];
  for (const section of stages[stageIndex].ground) {
    const currentGroup = groups[groups.length - 1];
    if (!currentGroup || currentGroup[currentGroup.length - 1][1] !== section[0]) {
      groups.push([section]);
    } else {
      currentGroup.push(section);
    }
  }

  for (const group of groups) drawGroundGroup(group);
}

function drawGroundGroup(sections) {
  const [left] = sections[0];
  const [, right] = sections[sections.length - 1];
  ctx.fillStyle = "#685648";
  ctx.beginPath();
  ctx.moveTo(left, sections[0][2]);
  for (const [, sectionRight, , endY] of sections) {
    ctx.lineTo(sectionRight, endY);
  }
  ctx.lineTo(right, HEIGHT - 40);
  ctx.lineTo(left, HEIGHT - 40);
  ctx.closePath();
  ctx.fill();

  fillGroundBand(sections, 0, 16, "#71815c");
  fillGroundBand(sections, 0, 4, "#b4a76f");
  fillGroundBand(sections, 16, 8, "#9b9565");
}

function fillGroundBand(sections, offset, thickness, color) {
  const [left, , startY] = sections[0];
  const [, right, , endY] = sections[sections.length - 1];
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(left, startY + offset);
  for (const [, sectionRight, , sectionEndY] of sections) {
    ctx.lineTo(sectionRight, sectionEndY + offset);
  }
  ctx.lineTo(right, endY + offset + thickness);
  for (let i = sections.length - 1; i >= 0; i--) {
    const [sectionLeft, , sectionStartY] = sections[i];
    ctx.lineTo(sectionLeft, sectionStartY + offset + thickness);
  }
  ctx.closePath();
  ctx.fill();
}

function drawGoal() {
  ctx.save();
  ctx.translate(DOOR_X, GROUND_Y - 1);
  ctx.fillStyle = "#67462f";
  ctx.fillRect(-32, -44, 64, 44);
  ctx.fillStyle = "#d1874c";
  ctx.fillRect(-36, -44, 72, 8);
  ctx.fillRect(-28, -52, 56, 8);
  ctx.fillRect(-20, -60, 40, 8);
  ctx.fillStyle = "#e2a45e";
  ctx.fillRect(-24, -40, 48, 36);
  ctx.fillStyle = "#8c6441";
  ctx.fillRect(-20, -36, 12, 12);
  ctx.fillRect(8, -36, 12, 12);
  ctx.fillStyle = "#b7d6c2";
  ctx.fillRect(-16, -32, 4, 4);
  ctx.fillRect(12, -32, 4, 4);
  ctx.fillStyle = "#3a342d";
  ctx.fillRect(-8, -32, 16, 33);
  ctx.fillStyle = "#604331";
  ctx.fillRect(-4, -28, 8, 29);
  ctx.fillStyle = "#f0cf89";
  ctx.fillRect(0, -16, 4, 4);
  ctx.fillStyle = "#1f292b";
  ctx.font = "bold 20px monospace";
  ctx.textAlign = "center";
  ctx.fillText("GOAL", 0, -68);
  ctx.restore();
}

function drawGoalDoorFrame() {
  ctx.save();
  ctx.translate(DOOR_X, GROUND_Y - 1);
  ctx.fillStyle = "#f0bd70";
  ctx.fillRect(-12, -36, 4, 36);
  ctx.fillRect(8, -36, 4, 36);
  ctx.fillRect(-12, -40, 24, 4);
  ctx.fillStyle = "#9e6840";
  ctx.fillRect(-12, -4, 24, 4);
  ctx.restore();
}

function strokeBridge(points, widthScale = 1) {
  if (points.length < 2) return;
  ctx.save();
  ctx.lineCap = "square";
  ctx.lineJoin = "bevel";
  ctx.strokeStyle = "#51463b";
  ctx.lineWidth = Math.max(4, Math.round((16 * widthScale) / PIXEL_SIZE) * PIXEL_SIZE);
  drawPolyline(points);

  ctx.strokeStyle = "#9a8066";
  ctx.lineWidth = Math.max(4, Math.round((8 * widthScale) / PIXEL_SIZE) * PIXEL_SIZE);
  drawPolyline(points);
  ctx.strokeStyle = "#c0aa87";
  ctx.lineWidth = 4;
  drawPolyline(points);

  if (widthScale === 1) drawBridgePlanks(points);
  ctx.restore();
}

function drawPolyline(points) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i].x, points[i].y);
  }
  ctx.stroke();
}

function drawBridgePlanks(points) {
  ctx.fillStyle = "#6b5745";
  let distanceToNext = 24;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = Math.hypot(dx, dy);
    if (length < 1) continue;
    const ux = dx / length;
    const uy = dy / length;
    let distance = distanceToNext;
    while (distance <= length) {
      const x = a.x + ux * distance;
      const y = a.y + uy * distance;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(dy, dx) + Math.PI / 2);
      ctx.fillRect(-2, -8, 4, 16);
      ctx.restore();
      distance += 24;
    }
    distanceToNext = distance - length;
  }
}

function drawGuide() {
  ctx.save();
  ctx.fillStyle = "#f4e7b5";
  for (let x = GAP_LEFT + 8; x < GAP_RIGHT; x += 24) {
    ctx.fillRect(x, GROUND_Y - 2, 12, 4);
  }
  for (const x of [GAP_LEFT, GAP_RIGHT]) {
    ctx.fillRect(x - 6, GROUND_Y - 6, 12, 12);
  }
  ctx.restore();
}

function drawSheep(person, now) {
  const moving = person.state === "walking" || person.state === "crossing";
  const falling = person.state === "falling";
  const step = moving
    ? Math.round(Math.sin(now / 90 + person.phase) * 2) * 4
    : falling ? Math.round(Math.sin(now / 50 + person.phase) * 3) * 4 : 0;
  const y = Math.round(person.y / PIXEL_SIZE) * PIXEL_SIZE;
  const x = Math.round(person.x / PIXEL_SIZE) * PIXEL_SIZE;
  ctx.save();
  if (person.state === "lost") ctx.globalAlpha = 0.4;
  if (person.state === "entering") {
    const progress = Math.min(1, (now - person.enteringAt) / ENTRY_DURATION);
    ctx.globalAlpha = progress > 0.8 ? 0.5 : 1;
  }
  ctx.translate(x, y);
  if (falling) ctx.rotate(0.55 + Math.sin(now / 60 + person.phase) * 0.18);
  if (person.state === "entering") {
    const progress = Math.min(1, (now - person.enteringAt) / ENTRY_DURATION);
    const scale = progress < 0.4 ? 1 : progress < 0.78 ? 0.75 : 0.5;
    ctx.scale(scale, scale);
  }

  ctx.fillStyle = "#4a5047";
  ctx.fillRect(-11, 0, 22, 3);
  ctx.fillStyle = "#75634d";
  ctx.fillRect(-8 + step, -11, 4, 10);
  ctx.fillRect(-2 - step, -11, 4, 10);
  ctx.fillRect(5 + step, -11, 4, 10);
  ctx.fillRect(9 - step, -11, 4, 10);

  ctx.fillStyle = "#eee9d8";
  ctx.fillRect(-12, -26, 23, 15);
  ctx.fillRect(-9, -30, 8, 4);
  ctx.fillRect(-2, -33, 8, 5);
  ctx.fillRect(5, -30, 8, 5);
  ctx.fillRect(-14, -23, 4, 8);
  ctx.fillRect(-9, -12, 7, 4);
  ctx.fillRect(-1, -12, 7, 4);
  ctx.fillStyle = "#d4cdbb";
  ctx.fillRect(-6, -24, 4, 4);
  ctx.fillRect(2, -28, 4, 4);
  ctx.fillRect(-15, -23, 4, 4);

  ctx.fillStyle = "#d8b99a";
  ctx.fillRect(8, -31, 10, 11);
  ctx.fillRect(14, -27, 5, 5);
  ctx.fillStyle = "#eee9d8";
  ctx.fillRect(8, -35, 5, 5);
  ctx.fillRect(15, -34, 5, 4);
  ctx.fillStyle = "#413d39";
  ctx.fillRect(15, -28, 2, 2);
  ctx.fillStyle = "#b97e78";
  ctx.fillRect(18, -24, 3, 3);

  ctx.restore();
}

function drawParticles() {
  for (const p of particles) {
    ctx.fillStyle = p.color;
    const x = Math.round(p.x / PIXEL_SIZE) * PIXEL_SIZE;
    const y = Math.round(p.y / PIXEL_SIZE) * PIXEL_SIZE;
    ctx.fillRect(x, y, 8, 8);
  }
}

function draw(now = performance.now()) {
  drawSky();
  drawWater(now);
  drawLand();
  drawGoal();

  if (bridges.length > 0) {
    for (const bridge of bridges) {
      strokeBridge(bridge.points);
    }
  } else if (stageIndex === 0) {
    drawGuide();
  }
  if (drawing && drawPoints.length >= 2) {
    strokeBridge(drawPoints, 0.72);
  }

  for (const person of people) {
    if (!person.resolved && person.x > -24) drawSheep(person, now);
  }
  drawGoalDoorFrame();
  drawParticles();
}

function loop(now) {
  if (!playing) return;
  const realDt = Math.min((now - lastFrameAt) / 1000, 0.04);
  lastFrameAt = now;
  const dt = realDt * speedMultiplier;
  if (simulationStarted) {
    gameTime += dt * 1000;
    updatePeople(dt, gameTime);
  }
  draw(gameTime);
  if (playing) frameId = requestAnimationFrame(loop);
}

canvas.addEventListener("pointerdown", handlePointerDown);
canvas.addEventListener("pointermove", handlePointerMove);
canvas.addEventListener("pointerup", handlePointerUp);
canvas.addEventListener("pointercancel", handlePointerUp);
playButton.addEventListener("click", () => {
  if (!playing || simulationStarted) return;
  simulationStarted = true;
  lastFrameAt = performance.now();
  gameTime = 0;
  nextSpawnAt = 450;
  statusText.textContent = "みんなが歩き始めた！";
  updatePlayButton();
});
speedButton.addEventListener("click", () => {
  speedMultiplier = speedMultiplier > 1 ? 1 : FAST_FORWARD_SPEED;
  updateSpeedButton();
});
menuStartButton.addEventListener("click", openStageSelect);
stageSelectButton.addEventListener("click", openStageSelect);
howToButton.addEventListener("click", () => showScreen(howToScreen));
stageBackButton.addEventListener("click", () => showScreen(mainScreen));
howToBackButton.addEventListener("click", () => showScreen(mainScreen));
nextStageButton.addEventListener("click", () => startStage(stageIndex + 1));
retryButton.addEventListener("click", () => startStage(stageIndex));
resultStageButton.addEventListener("click", openStageSelect);
resetButton.addEventListener("click", () => startStage(stageIndex));

setStageGeometry();
resetGame();
showScreen(mainScreen);
