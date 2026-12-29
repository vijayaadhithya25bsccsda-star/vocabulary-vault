import { VAULT_WINGS } from "./vocabData.js";
import { sound } from "./audio.js";

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const TILE = 48;
const COLS = 20;
const ROWS = 12;
const OFFSET_Y = 12; // Center 576px height in 600px canvas

// Tile types: 0 = floor, 1 = wall, 2 = room floor
const BASE_MAP = [
  [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
  [1,2,2,2,2,1,1,2,2,2,2,2,1,1,2,2,2,2,2,1],
  [1,2,2,2,2,1,1,2,2,2,2,2,1,1,2,2,2,2,2,1],
  [1,2,2,2,2,1,1,2,2,2,2,2,1,1,2,2,2,2,2,1],
  [1,1,0,1,1,1,1,1,1,0,1,1,1,1,1,1,0,1,1,1],
  [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
  [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
  [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
  [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
  [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
  [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
  [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1]
];

const DOOR_POSITIONS = [
  { col: 2, row: 4 },
  { col: 9, row: 4 },
  { col: 16, row: 4 }
];

const CHEST_POSITIONS = [
  { col: 2.5, row: 2 },
  { col: 9, row: 2 },
  { col: 16, row: 2 }
];

const TORCH_POSITIONS = [
  { col: 1, row: 5 },
  { col: 6, row: 5 },
  { col: 13, row: 5 },
  { col: 18, row: 5 }
];

// Game State
const state = {
  started: false,
  paused: false,
  wingIndex: 0,
  timeLeft: 0,
  hearts: 3,
  score: 0,
  gold: 0,
  streak: 0,
  bestStreak: 0,
  codex: [],
  doors: [],
  chests: [],
  coins: [],
  movingObstacles: [],
  particles: [],
  keys: {},
  touchDir: null,
  player: {
    x: 9.5 * TILE,
    y: 8.5 * TILE,
    w: 28,
    h: 28,
    speed: 210,
    dir: "down",
    walkTimer: 0,
    invulnTimer: 0
  },
  activeChallenge: null,
  nearbyTarget: null
};

// DOM Elements
const hudTimerPill = document.getElementById("hud-timer-pill");
const hudTimer = document.getElementById("hud-timer");
const hudHearts = document.getElementById("hud-hearts");
const hudScore = document.getElementById("hud-score");
const hudGold = document.getElementById("hud-gold");
const hudRooms = document.getElementById("hud-rooms");
const hudStreak = document.getElementById("hud-streak");
const hudProgressText = document.getElementById("hud-progress-text");
const hudProgressFill = document.getElementById("hud-progress-fill");
const levelBadge = document.getElementById("level-badge");
const codexCount = document.getElementById("codex-count");
const interactPrompt = document.getElementById("interact-prompt");
const interactAction = document.getElementById("interact-action");

const modalStart = document.getElementById("modal-start");
const modalChallenge = document.getElementById("modal-challenge");
const modalCodex = document.getElementById("modal-codex");
const modalVictory = document.getElementById("modal-level-complete");
const modalGameOver = document.getElementById("modal-game-over");
const modalHelp = document.getElementById("modal-help");

// Initialize Wing
function loadWing(index) {
  state.wingIndex = index;
  const wing = VAULT_WINGS[index];
  levelBadge.textContent = wing.name;

  state.doors = wing.rooms.map((room, i) => ({
    id: room.id,
    roomIndex: i,
    roomName: room.name,
    col: DOOR_POSITIONS[i].col,
    row: DOOR_POSITIONS[i].row,
    unlocked: false,
    words: room.words
  }));

  state.chests = wing.rooms.map((room, i) => ({
    id: `chest-${room.id}`,
    roomIndex: i,
    col: CHEST_POSITIONS[i].col,
    row: CHEST_POSITIONS[i].row,
    collected: false,
    words: room.words
  }));

  state.player.x = 9.5 * TILE;
  state.player.y = 8.5 * TILE;
  state.particles = [];
  state.timeLeft = index >= 1 ? Math.max(45, 90 - (index - 1) * 25) : 0;

  // Scatter collectible gold coins in corridors and rooms
  const coinCoords = [
    { col: 2, row: 6 }, { col: 5, row: 7 }, { col: 9, row: 6 },
    { col: 13, row: 7 }, { col: 16, row: 6 },
    { col: 2, row: 1.5 }, { col: 3.5, row: 2.5 },
    { col: 8, row: 1.5 }, { col: 10, row: 2.5 },
    { col: 15, row: 1.5 }, { col: 17, row: 2.5 }
  ];
  state.coins = coinCoords.map((c, idx) => ({
    id: idx,
    x: (c.col + 0.5) * TILE,
    y: OFFSET_Y + (c.row + 0.5) * TILE,
    collected: false
  }));

  // Moving obstacles / blockers patrolling continuously (more blockers & faster in higher wings)
  state.movingObstacles = [
    { x: 3 * TILE, y: OFFSET_Y + 6.5 * TILE, r: 14, vx: 110 + index * 35, minX: 1.5 * TILE, maxX: 18.5 * TILE },
    { x: 16 * TILE, y: OFFSET_Y + 8.5 * TILE, r: 14, vx: -(125 + index * 35), minX: 1.5 * TILE, maxX: 18.5 * TILE }
  ];
  if (index >= 1) {
    state.movingObstacles.push({
      x: 9.5 * TILE,
      y: OFFSET_Y + 5.5 * TILE,
      r: 14,
      vx: 145 + index * 25,
      minX: 1.5 * TILE,
      maxX: 18.5 * TILE
    });
  }
  if (index >= 2) {
    state.movingObstacles.push({
      x: 6 * TILE,
      y: OFFSET_Y + 9.5 * TILE,
      r: 14,
      vx: -175,
      minX: 1.5 * TILE,
      maxX: 18.5 * TILE
    });
  }

  updateHUD();
}

function updateHUD() {
  if (state.wingIndex >= 1) {
    hudTimerPill.classList.remove("hidden");
    hudTimer.textContent = `${Math.ceil(state.timeLeft)}s`;
  } else {
    hudTimerPill.classList.add("hidden");
  }
  hudHearts.textContent = state.hearts;
  hudScore.textContent = state.score;
  hudGold.textContent = state.gold;
  const unlockedCount = state.chests.filter((c) => c.collected).length;
  hudRooms.textContent = `${unlockedCount} / ${state.chests.length}`;
  hudStreak.textContent = state.streak;
  codexCount.textContent = state.codex.length;
  const totalWords = 30;
  const completed = state.codex.length;
  hudProgressText.textContent = `${completed} / ${totalWords}`;
  hudProgressFill.style.width = `${Math.min(100, (completed / totalWords) * 100)}%`;
}

// Spawn celebratory particles
function spawnParticles(x, y, color, count = 18) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 40 + Math.random() * 110;
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.5 + Math.random() * 0.5,
      maxLife: 1,
      color,
      size: 3 + Math.random() * 4
    });
  }
}

// Collision check
function isSolid(px, py, pw, ph) {
  const corners = [
    { x: px, y: py },
    { x: px + pw, y: py },
    { x: px, y: py + ph },
    { x: px + pw, y: py + ph }
  ];

  for (const c of corners) {
    const col = Math.floor(c.x / TILE);
    const row = Math.floor((c.y - OFFSET_Y) / TILE);
    if (row < 0 || row >= ROWS || col < 0 || col >= COLS) return true;
    if (BASE_MAP[row][col] === 1) return true;
    if (state.wingIndex >= 1 && row === 7 && (col === 4 || col === 9 || col === 14)) {
      return true;
    }

    // Locked doors act as solid barriers
    for (const door of state.doors) {
      if (!door.unlocked && door.col === col && door.row === row) {
        return true;
      }
    }
  }
  return false;
}

function update(dt) {
  if (!state.started || state.paused) return;

  if (state.wingIndex >= 1 && state.timeLeft > 0) {
    state.timeLeft -= dt;
    hudTimer.textContent = `${Math.max(0, Math.ceil(state.timeLeft))}s`;
    if (state.timeLeft <= 0) {
      sound.playWrong();
      showGameOver("You ran out of time!");
      return;
    }
  }

  // Player movement
  let dx = 0;
  let dy = 0;
  if (state.keys["ArrowUp"] || state.keys["KeyW"] || state.touchDir === "up") dy -= 1;
  if (state.keys["ArrowDown"] || state.keys["KeyS"] || state.touchDir === "down") dy += 1;
  if (state.keys["ArrowLeft"] || state.keys["KeyA"] || state.touchDir === "left") dx -= 1;
  if (state.keys["ArrowRight"] || state.keys["KeyD"] || state.touchDir === "right") dx += 1;

  if (dx !== 0 || dy !== 0) {
    const len = Math.hypot(dx, dy);
    dx /= len;
    dy /= len;

    if (Math.abs(dx) > Math.abs(dy)) {
      state.player.dir = dx > 0 ? "right" : "left";
    } else {
      state.player.dir = dy > 0 ? "down" : "up";
    }

    const nextX = state.player.x + dx * state.player.speed * dt;
    const nextY = state.player.y + dy * state.player.speed * dt;

    if (!isSolid(nextX, state.player.y, state.player.w, state.player.h)) {
      state.player.x = nextX;
    }
    if (!isSolid(state.player.x, nextY, state.player.w, state.player.h)) {
      state.player.y = nextY;
    }

    state.player.walkTimer += dt * 10;
  } else {
    state.player.walkTimer = 0;
  }

  if (state.player.invulnTimer > 0) {
    state.player.invulnTimer = Math.max(0, state.player.invulnTimer - dt);
  }

  // Update moving obstacles & check sprite collision
  for (const obs of state.movingObstacles) {
    obs.x += obs.vx * dt;
    if (obs.x <= obs.minX || obs.x >= obs.maxX) {
      obs.vx *= -1;
      obs.x = Math.max(obs.minX, Math.min(obs.maxX, obs.x));
    }

    // Circle-to-AABB sprite collision detection
    const closestX = Math.max(state.player.x, Math.min(obs.x, state.player.x + state.player.w));
    const closestY = Math.max(state.player.y, Math.min(obs.y, state.player.y + state.player.h));
    const dx = closestX - obs.x;
    const dy = closestY - obs.y;
    const distSq = dx * dx + dy * dy;

    if (distSq < obs.r * obs.r && state.player.invulnTimer <= 0) {
      state.player.invulnTimer = 1.0;
      state.hearts -= 1;
      sound.playWrong();
      spawnParticles(state.player.x + state.player.w / 2, state.player.y + state.player.h / 2, "#ef4444", 14);

      // Push player away along collision normal
      const dist = Math.sqrt(distSq) || 1;
      const pushX = (dx / dist) * 24;
      const pushY = (dy / dist) * 24;
      if (!isSolid(state.player.x + pushX, state.player.y, state.player.w, state.player.h)) {
        state.player.x += pushX;
      }
      if (!isSolid(state.player.x, state.player.y + pushY, state.player.w, state.player.h)) {
        state.player.y += pushY;
      }

      if (state.hearts <= 0) {
        updateHUD();
        showGameOver("You lost all your lives!");
        return;
      }
      updateHUD();
    }
  }

  // Update particles
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) state.particles.splice(i, 1);
  }

  // Collect nearby gold coins
  for (const coin of state.coins) {
    if (coin.collected) continue;
    if (Math.hypot(pcx - coin.x, pcy - coin.y) < 26) {
      coin.collected = true;
      state.gold += 10;
      sound.playTone(987.77, 0.08, "sine", 0.1, 0);
      sound.playTone(1318.5, 0.12, "sine", 0.1, 0.06);
      spawnParticles(coin.x, coin.y, "#f5c542", 10);
      updateHUD();
    }
  }

  // Check proximity to doors and chests
  const pcx = state.player.x + state.player.w / 2;
  const pcy = state.player.y + state.player.h / 2;
  state.nearbyTarget = null;

  for (const door of state.doors) {
    if (door.unlocked) continue;
    const dcx = (door.col + 0.5) * TILE;
    const dcy = OFFSET_Y + (door.row + 0.5) * TILE;
    if (Math.hypot(pcx - dcx, pcy - dcy) < TILE * 1.35) {
      state.nearbyTarget = { type: "door", target: door };
      break;
    }
  }

  if (!state.nearbyTarget) {
    for (const chest of state.chests) {
      if (chest.collected) continue;
      const ccx = (chest.col + 0.5) * TILE;
      const ccy = OFFSET_Y + (chest.row + 0.5) * TILE;
      if (Math.hypot(pcx - ccx, pcy - ccy) < TILE * 1.15) {
        state.nearbyTarget = { type: "chest", target: chest };
        break;
      }
    }
  }

  if (state.nearbyTarget) {
    interactPrompt.classList.remove("hidden");
    interactAction.textContent =
      state.nearbyTarget.type === "door"
        ? `Unlock ${state.nearbyTarget.target.roomName}`
        : "Open Treasure Chest";
  } else {
    interactPrompt.classList.add("hidden");
  }
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const wing = VAULT_WINGS[state.wingIndex];
  const time = performance.now() / 1000;

  // Draw tiles
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const x = c * TILE;
      const y = OFFSET_Y + r * TILE;
      const tile = BASE_MAP[r][c];
      const isPillar = state.wingIndex >= 1 && r === 7 && (c === 4 || c === 9 || c === 14);

      if (tile === 1 || isPillar) {
        // Ancient stone masonry wall
        ctx.fillStyle = "#1c1f2b";
        ctx.fillRect(x, y, TILE, TILE);
        ctx.strokeStyle = "#2b3145";
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 1, y + 1, TILE - 2, TILE - 2);
        // Brick mortar lines
        ctx.beginPath();
        ctx.moveTo(x, y + TILE / 2);
        ctx.lineTo(x + TILE, y + TILE / 2);
        ctx.moveTo(x + TILE / 2, y);
        ctx.lineTo(x + TILE / 2, y + TILE / 2);
        ctx.strokeStyle = "rgba(0, 0, 0, 0.35)";
        ctx.stroke();
      } else if (tile === 2) {
        // Mysterious treasure room floor
        ctx.fillStyle = "#151926";
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = "rgba(245, 197, 66, 0.06)";
        ctx.fillRect(x + 4, y + 4, TILE - 8, TILE - 8);
      } else {
        // Ancient corridor flagstones
        ctx.fillStyle = "#0d1019";
        ctx.fillRect(x, y, TILE, TILE);
        ctx.strokeStyle = "rgba(255,255,255,0.03)";
        ctx.strokeRect(x, y, TILE, TILE);
      }
    }
  }

  // Draw torches
  for (const t of TORCH_POSITIONS) {
    const tx = (t.col + 0.5) * TILE;
    const ty = OFFSET_Y + (t.row + 0.25) * TILE;
    const flicker = 26 + Math.sin(time * 8 + t.col) * 4;

    const grad = ctx.createRadialGradient(tx, ty, 2, tx, ty, flicker * 1.6);
    grad.addColorStop(0, "rgba(251, 191, 36, 0.35)");
    grad.addColorStop(1, "rgba(251, 191, 36, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(tx, ty, flicker * 1.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.arc(tx, ty, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Draw Collectible Gold Coins
  for (const coin of state.coins) {
    if (coin.collected) continue;
    const scaleX = 0.4 + Math.abs(Math.sin(time * 4 + coin.id)) * 0.6;
    ctx.save();
    ctx.translate(coin.x, coin.y + Math.sin(time * 3 + coin.id) * 2);
    ctx.scale(scaleX, 1);
    ctx.fillStyle = "#f5c542";
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fef08a";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  // Draw Vault Doors & Keys
  for (const door of state.doors) {
    const dx = door.col * TILE;
    const dy = OFFSET_Y + door.row * TILE;

    if (!door.unlocked) {
      ctx.fillStyle = "#2b1d14";
      ctx.fillRect(dx + 2, dy + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = wing.themeColor;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(dx + 4, dy + 4, TILE - 8, TILE - 8);

      // Glowing rune lock
      const pulse = 0.6 + Math.sin(time * 4 + door.roomIndex) * 0.3;
      ctx.fillStyle = `rgba(245, 197, 66, ${pulse})`;
      ctx.beginPath();
      ctx.arc(dx + TILE / 2, dy + TILE / 2, 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 11px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(door.roomName, dx + TILE / 2, dy - 6);
    } else {
      ctx.fillStyle = "rgba(52, 211, 153, 0.12)";
      ctx.fillRect(dx + 4, dy + 4, TILE - 8, TILE - 8);
      // Floating Golden Key icon above unlocked doorway
      ctx.font = "14px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("🗝️", dx + TILE / 2, dy - 4 + Math.sin(time * 3) * 2);
    }
  }

  // Draw Golden Treasure Chests
  for (const chest of state.chests) {
    const cx = chest.col * TILE + 6;
    const cy = OFFSET_Y + chest.row * TILE + 10;

    if (!chest.collected) {
      // Golden aura
      const aura = ctx.createRadialGradient(cx + 18, cy + 12, 2, cx + 18, cy + 12, 28);
      aura.addColorStop(0, "rgba(245, 197, 66, 0.35)");
      aura.addColorStop(1, "rgba(245, 197, 66, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx + 18, cy + 12, 28, 0, Math.PI * 2);
      ctx.fill();

      // Chest body
      ctx.fillStyle = "#78350f";
      ctx.fillRect(cx, cy, 36, 24);
      ctx.strokeStyle = "#f5c542";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(cx, cy, 36, 24);
      // Gold bands & ruby clasp
      ctx.fillStyle = "#f5c542";
      ctx.fillRect(cx + 8, cy, 4, 24);
      ctx.fillRect(cx + 24, cy, 4, 24);
      ctx.fillStyle = "#ef4444";
      ctx.fillRect(cx + 15, cy + 9, 6, 6);
    } else {
      // Open chest
      ctx.fillStyle = "#451a03";
      ctx.fillRect(cx, cy + 8, 36, 16);
      ctx.strokeStyle = "#b88e24";
      ctx.lineWidth = 2;
      ctx.strokeRect(cx, cy + 8, 36, 16);
    }
  }

  // Mysterious Fog of War over locked treasure rooms
  const roomBounds = [
    { x: 1 * TILE, y: OFFSET_Y + 1 * TILE, w: 4 * TILE, h: 3 * TILE },
    { x: 7 * TILE, y: OFFSET_Y + 1 * TILE, w: 5 * TILE, h: 3 * TILE },
    { x: 14 * TILE, y: OFFSET_Y + 1 * TILE, w: 5 * TILE, h: 3 * TILE }
  ];
  state.doors.forEach((door, idx) => {
    if (!door.unlocked) {
      const b = roomBounds[idx];
      ctx.fillStyle = "rgba(6, 7, 12, 0.82)";
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.fillStyle = "rgba(245, 197, 66, 0.35)";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("🔒 Sealed Mystery Room", b.x + b.w / 2, b.y + b.h / 2);
    }
  });

  // Draw Moving Obstacles (Ancient Sentinel Blockers)
  for (const obs of state.movingObstacles) {
    ctx.save();
    ctx.translate(obs.x, obs.y);
    ctx.rotate(time * 4);
    ctx.fillStyle = "rgba(248, 113, 113, 0.25)";
    ctx.beginPath();
    ctx.arc(0, 0, obs.r + 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ef4444";
    ctx.fillRect(-obs.r * 0.75, -obs.r * 0.75, obs.r * 1.5, obs.r * 1.5);
    ctx.strokeStyle = "#fca5a5";
    ctx.lineWidth = 2;
    ctx.strokeRect(-obs.r * 0.75, -obs.r * 0.75, obs.r * 1.5, obs.r * 1.5);
    ctx.restore();
  }

  // Draw Player (flash during invulnerability)
  if (state.player.invulnTimer > 0 && Math.floor(state.player.invulnTimer * 10) % 2 === 0) {
    ctx.globalAlpha = 0.45;
  }
  const px = state.player.x;
  const py = state.player.y + Math.sin(state.player.walkTimer) * 2;
  const pw = state.player.w;
  const ph = state.player.h;

  // Player lantern glow
  const pGrad = ctx.createRadialGradient(
    px + pw / 2,
    py + ph / 2,
    4,
    px + pw / 2,
    py + ph / 2,
    54
  );
  pGrad.addColorStop(0, "rgba(56, 189, 248, 0.22)");
  pGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
  ctx.fillStyle = pGrad;
  ctx.beginPath();
  ctx.arc(px + pw / 2, py + ph / 2, 54, 0, Math.PI * 2);
  ctx.fill();

  // Body / Cloak
  ctx.fillStyle = "#38bdf8";
  ctx.beginPath();
  ctx.roundRect(px, py + 6, pw, ph - 6, 8);
  ctx.fill();

  // Head
  ctx.fillStyle = "#fde68a";
  ctx.beginPath();
  ctx.arc(px + pw / 2, py + 8, 9, 0, Math.PI * 2);
  ctx.fill();

  // Particles
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// Vocabulary Challenge Logic (1 word + 4 possible meanings)
function openChallenge(door) {
  state.paused = true;
  const words = [...door.words];

  state.activeChallenge = {
    door,
    words,
    currentIndex: 0
  };

  document.getElementById("challenge-room-tag").textContent = door.roomName;
  document.getElementById("challenge-matched").textContent = "0";
  document.getElementById("challenge-total").textContent = words.length;

  const feedback = document.getElementById("challenge-feedback");
  feedback.classList.add("hidden");

  renderQuestion();
  modalChallenge.classList.remove("hidden");
}

function renderQuestion() {
  const ch = state.activeChallenge;
  const current = ch.words[ch.currentIndex];

  document.getElementById("challenge-word").textContent = current.word;
  document.getElementById("challenge-pos").textContent = current.pos;

  // Gather 3 distractor meanings from the current wing
  const allWingWords = VAULT_WINGS[state.wingIndex].rooms.flatMap((r) => r.words);
  const distractors = allWingWords
    .filter((w) => w.word !== current.word)
    .sort(() => Math.random() - 0.5)
    .slice(0, 3);

  const options = [current, ...distractors].sort(() => Math.random() - 0.5);

  const optionsList = document.getElementById("options-list");
  optionsList.innerHTML = "";

  options.forEach((opt) => {
    const btn = document.createElement("button");
    btn.className = "match-item";
    btn.textContent = opt.meaning;
    btn.addEventListener("click", () => handleOptionClick(opt, current, btn));
    optionsList.appendChild(btn);
  });
}

function handleOptionClick(selectedOpt, currentWord, btnEl) {
  const ch = state.activeChallenge;

  if (selectedOpt.word === currentWord.word) {
    sound.playCorrect();
    btnEl.classList.add("matched");
    state.streak += 1;
    if (state.streak > state.bestStreak) state.bestStreak = state.streak;
    const bonus = 25 + state.streak * 5;
    const points = 100 + state.streak * 25;
    state.gold += bonus;
    state.score += points;

    if (!state.codex.some((w) => w.word === currentWord.word)) {
      state.codex.push(currentWord);
    }

    ch.currentIndex += 1;
    document.getElementById("challenge-matched").textContent = "1";
    document.getElementById("challenge-total").textContent = "1";
    showFeedback(
      `Correct! +${points} pts — "${currentWord.word}" means: ${currentWord.meaning}. Example: "${currentWord.example}"`,
      "success"
    );
    updateHUD();

    // Each correct vocabulary match unlocks this treasure room & its chest
    setTimeout(() => {
      ch.door.unlocked = true;
      sound.playUnlock();
      spawnParticles(
        (ch.door.col + 0.5) * TILE,
        OFFSET_Y + (ch.door.row + 0.5) * TILE,
        "#34d399",
        28
      );
      const roomChest = state.chests[ch.door.roomIndex];
      if (roomChest && !roomChest.collected) {
        collectChest(roomChest);
      }
      closeChallenge();
    }, 1400);
  } else {
    sound.playWrong();
    state.streak = 0;
    state.hearts -= 1;
    btnEl.classList.add("wrong");
    setTimeout(() => btnEl.classList.remove("wrong"), 350);

    showFeedback(
      `Not quite! "${currentWord.word}" means: ${currentWord.meaning}. Tip: ${currentWord.hint}`,
      "error"
    );

    if (state.hearts <= 0) {
      updateHUD();
      closeChallenge();
      showGameOver("You lost all your lives!");
      return;
    }
    updateHUD();
  }
}

function showFeedback(msg, type = "info") {
  const el = document.getElementById("challenge-feedback");
  el.textContent = msg;
  el.className = `feedback-banner ${type}`;
  el.classList.remove("hidden");
}

function closeChallenge() {
  modalChallenge.classList.add("hidden");
  state.activeChallenge = null;
  state.paused = false;
}

function collectChest(chest) {
  chest.collected = true;
  sound.playChest();
  state.gold += 100;
  spawnParticles(
    (chest.col + 0.5) * TILE,
    OFFSET_Y + (chest.row + 0.5) * TILE,
    "#f5c542",
    35
  );
  updateHUD();

  const allCollected = state.chests.every((c) => c.collected);
  if (allCollected) {
    setTimeout(showWingComplete, 550);
  }
}

function showGameOver(reason) {
  state.paused = true;
  document.getElementById("gameover-reason").textContent = reason;
  document.getElementById("go-score").textContent = state.score;
  document.getElementById("go-words").textContent = state.codex.length;
  modalGameOver.classList.remove("hidden");
}

document.getElementById("btn-retry-wing").addEventListener("click", () => {
  modalGameOver.classList.add("hidden");
  state.hearts = 3;
  state.paused = false;
  loadWing(state.wingIndex);
});

document.getElementById("btn-gameover-menu").addEventListener("click", () => {
  modalGameOver.classList.add("hidden");
  state.started = false;
  state.hearts = 3;
  state.score = 0;
  state.gold = 0;
  modalStart.classList.remove("hidden");
});

function showWingComplete() {
  state.paused = true;
  sound.playLevelComplete();
  const isFinal = state.wingIndex >= VAULT_WINGS.length - 1;
  document.getElementById("victory-title").textContent = isFinal
    ? "Grand Master of the Vault!"
    : `${VAULT_WINGS[state.wingIndex].name} Cleared!`;
  document.getElementById("victory-desc").textContent = isFinal
    ? "You have unlocked every treasure room across all wings!"
    : "You unlocked every treasure room in this wing. Ready for deeper vaults?";
  document.getElementById("v-score").textContent = state.score;
  document.getElementById("v-gold").textContent = state.gold;
  document.getElementById("v-words").textContent = state.codex.length;
  document.getElementById("v-streak").textContent = state.bestStreak;
  document.getElementById("btn-next-level").textContent = isFinal
    ? "Play Again"
    : "Proceed to Next Wing";

  modalVictory.classList.remove("hidden");
}

function renderCodex() {
  const list = document.getElementById("codex-list");
  if (state.codex.length === 0) {
    list.innerHTML = `<div class="empty-codex">No words unlocked yet. Match words at a Vault Door to fill your Codex!</div>`;
    return;
  }
  list.innerHTML = state.codex
    .map(
      (w) => `
      <div class="codex-entry">
        <div class="codex-entry-head">
          <span class="codex-word">${w.word}</span>
          <span class="word-pos">${w.pos}</span>
        </div>
        <div class="codex-meaning">${w.meaning}</div>
        <div class="codex-example">"${w.example}"</div>
      </div>`
    )
    .join("");
}

function handleInteract() {
  if (!state.started || state.paused || !state.nearbyTarget) return;
  if (state.nearbyTarget.type === "door") {
    openChallenge(state.nearbyTarget.target);
  } else if (state.nearbyTarget.type === "chest") {
    collectChest(state.nearbyTarget.target);
  }
}

// Event Listeners
window.addEventListener("keydown", (e) => {
  state.keys[e.code] = true;
  if (e.code === "KeyE" || e.code === "Space") {
    if (!state.paused && state.started) {
      e.preventDefault();
      handleInteract();
    }
  }
  if (e.code === "Tab") {
    e.preventDefault();
    if (modalCodex.classList.contains("hidden")) {
      renderCodex();
      modalCodex.classList.remove("hidden");
      state.paused = true;
    } else {
      modalCodex.classList.add("hidden");
      state.paused = false;
    }
  }
});

window.addEventListener("keyup", (e) => {
  state.keys[e.code] = false;
});

document.getElementById("btn-start-game").addEventListener("click", () => {
  sound.init();
  sound.startMusic();
  const selectedWing = parseInt(document.getElementById("level-select").value, 10) || 0;
  modalStart.classList.add("hidden");
  state.started = true;
  state.paused = false;
  loadWing(selectedWing);
});

document.getElementById("btn-menu-instructions").addEventListener("click", () => {
  modalHelp.classList.remove("hidden");
});

document.getElementById("btn-menu-exit").addEventListener("click", () => {
  if (confirm("Exit Vocabulary Vault?")) {
    window.close();
    document.body.innerHTML =
      '<div style="text-align:center;color:#f1f5f9;font-family:sans-serif;"><h2>Thanks for playing Vocabulary Vault!</h2><p style="color:#94a3b8;margin-top:8px;">You can close this tab or refresh to play again.</p></div>';
  }
});

document.getElementById("btn-close-challenge").addEventListener("click", closeChallenge);

document.getElementById("btn-hint").addEventListener("click", () => {
  const ch = state.activeChallenge;
  if (!ch) return;
  if (state.gold < 10) {
    showFeedback("Not enough Gold for a hint!", "error");
    return;
  }
  const current = ch.words[ch.currentIndex];
  if (current) {
    state.gold -= 10;
    updateHUD();
    showFeedback(`💡 Hint for "${current.word}": ${current.hint}`, "info");
  }
});

document.getElementById("btn-codex").addEventListener("click", () => {
  renderCodex();
  modalCodex.classList.remove("hidden");
  state.paused = true;
});

document.getElementById("btn-close-codex").addEventListener("click", () => {
  modalCodex.classList.add("hidden");
  state.paused = false;
});

document.getElementById("btn-help").addEventListener("click", () => {
  modalHelp.classList.remove("hidden");
  state.paused = true;
});

document.getElementById("btn-close-help").addEventListener("click", () => {
  modalHelp.classList.add("hidden");
  state.paused = false;
});

function restartGame() {
  state.score = 0;
  state.gold = 0;
  state.streak = 0;
  state.bestStreak = 0;
  state.hearts = 3;
  state.codex = [];
  state.paused = false;
  state.started = true;
  modalChallenge.classList.add("hidden");
  modalCodex.classList.add("hidden");
  modalVictory.classList.add("hidden");
  modalGameOver.classList.add("hidden");
  modalHelp.classList.add("hidden");
  loadWing(0);
}

document.getElementById("btn-restart").addEventListener("click", restartGame);

document.getElementById("btn-mute").addEventListener("click", (e) => {
  const muted = sound.toggleMute();
  e.target.textContent = muted ? "🔇" : "🔊";
});

document.getElementById("btn-next-level").addEventListener("click", () => {
  modalVictory.classList.add("hidden");
  state.paused = false;
  if (state.wingIndex >= VAULT_WINGS.length - 1) {
    state.gold = 0;
    state.streak = 0;
    state.bestStreak = 0;
    state.hearts = 3;
    loadWing(0);
  } else {
    loadWing(state.wingIndex + 1);
  }
});

// Touch controls
document.querySelectorAll(".dpad-btn[data-dir]").forEach((btn) => {
  btn.addEventListener("pointerdown", () => (state.touchDir = btn.dataset.dir));
  btn.addEventListener("pointerup", () => (state.touchDir = null));
  btn.addEventListener("pointerleave", () => (state.touchDir = null));
});
document.getElementById("btn-touch-action").addEventListener("click", handleInteract);

// Main Loop
let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

loadWing(0);
requestAnimationFrame(loop);
