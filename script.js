"use strict";

const $ = (id) => document.getElementById(id);
const ctx = $("canvas").getContext("2d");
const cells = 20;
const tile = $("canvas").width / cells;
const speeds = [
  ["Relaxed", 210],
  ["Normal", 150],
  ["Fast", 95],
];
const vectors = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};
const storageKey = "snake-os-best-v2";

let snake, food, direction, turns, score;
let state = "ready";
let speedIndex = 1;
let timer = null;
let best = 0;

// Storage is optional: the game also works when browser storage is blocked.
try {
  const saved = Number(localStorage.getItem(storageKey));
  if (Number.isSafeInteger(saved) && saved > 0) best = saved;
} catch {}
$("best").textContent = best;

function resetBoard() {
  snake = [
    { x: 10, y: 10 },
    { x: 10, y: 11 },
    { x: 10, y: 12 },
  ];
  food = { x: 4, y: 6 };
  direction = "up";
  turns = [];
  score = 0;
  $("score").textContent = score;
}

function placeFood() {
  const occupied = new Set(snake.map((p) => p.y * cells + p.x));
  const free = [];
  for (let i = 0; i < cells * cells; i++) {
    if (!occupied.has(i)) free.push(i);
  }
  if (!free.length) return null;
  const i = free[Math.floor(Math.random() * free.length)];
  return { x: i % cells, y: Math.floor(i / cells) };
}

function dot(x, y, radius, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function draw() {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);

  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      dot((x + 0.5) * tile, (y + 0.5) * tile, 1.5, "#212126");
    }
  }

  if (food) {
    ctx.save();
    ctx.shadowColor = "#ff325b";
    ctx.shadowBlur = 18;
    dot((food.x + 0.5) * tile, (food.y + 0.5) * tile, tile * 0.28, "#ff4769");
    ctx.restore();
  }

  snake.forEach(({ x, y }, i) => {
    ctx.save();
    ctx.fillStyle = i === 0 ? "#28edac" : i % 2 ? "#13b883" : "#119d73";
    if (i === 0) {
      ctx.shadowColor = "#17ed9d";
      ctx.shadowBlur = 19;
    }
    ctx.beginPath();
    ctx.roundRect(x * tile + 1.5, y * tile + 1.5, tile - 3, tile - 3, 6);
    ctx.fill();
    ctx.restore();
  });

  // Keep both eyes facing the direction of travel.
  const [dx, dy] = vectors[direction];
  const cx = (snake[0].x + 0.5) * tile + dx * 5;
  const cy = (snake[0].y + 0.5) * tile + dy * 5;
  for (const side of [-1, 1]) {
    dot(cx - dy * side * 5, cy + dx * side * 5, 2.3, "#054b36");
  }
}

function syncUI() {
  const paused = state === "paused";
  $("overlay").hidden = state === "playing";
  $("pause").disabled = !(paused || state === "playing");
  $("pauseIcon").textContent = paused ? "▶" : "Ⅱ";
  $("pause").title = paused ? "Resume game" : "Pause game";
  $("pause").setAttribute("aria-label", $("pause").title);

  const panels = {
    ready: [
      "Ready to play?",
      "Collect the red dots. Avoid the walls.",
      "Start Game",
    ],
    paused: ["Paused", "Your snake is right where you left it.", "Resume Game"],
    over: ["Game Over", `Final score: ${score}`, "Restart Game"],
    won: [
      "Board cleared!",
      `You filled every tile. Final score: ${score}`,
      "Restart Game",
    ],
  };

  if (panels[state]) {
    const [title, message, action] = panels[state];
    $("title").textContent = title;
    $("message").textContent = message;
    $("action").textContent = action;
  }
}

function scheduleTick() {
  clearTimeout(timer);
  if (state === "playing") timer = setTimeout(tick, speeds[speedIndex][1]);
}

function startGame() {
  resetBoard();
  state = "playing";
  syncUI();
  draw();
  scheduleTick();
}

function togglePause() {
  if (state !== "playing" && state !== "paused") return;
  state = state === "playing" ? "paused" : "playing";
  syncUI();
  scheduleTick();
}

function steer(next) {
  if (state !== "playing" || turns.length >= 2) return;
  const last = turns.length ? turns[turns.length - 1] : direction;
  // Only accept perpendicular turns, including for buffered touch input.
  if (
    vectors[last][0] * vectors[next][0] +
      vectors[last][1] * vectors[next][1] ===
    0
  ) {
    turns.push(next);
  }
}

function tick() {
  if (state !== "playing") return;
  const next = turns.shift() || direction;
  const [dx, dy] = vectors[next];
  const head = { x: snake[0].x + dx, y: snake[0].y + dy };
  const eating = head.x === food.x && head.y === food.y;

  // The tail vacates its tile this tick unless the snake is growing.
  const solidLength = snake.length - (eating ? 0 : 1);
  const hitBody = snake.some(
    (p, i) => i < solidLength && p.x === head.x && p.y === head.y,
  );

  if (
    head.x < 0 ||
    head.y < 0 ||
    head.x >= cells ||
    head.y >= cells ||
    hitBody
  ) {
    state = "over";
    syncUI();
    return;
  }

  direction = next;
  snake.unshift(head);
  if (eating) {
    score += 10;
    $("score").textContent = score;
    if (score > best) {
      best = score;
      $("best").textContent = best;
      try {
        localStorage.setItem(storageKey, String(best));
      } catch {}
    }
    food = placeFood();
    if (!food) {
      state = "won";
      syncUI();
    }
  } else {
    snake.pop();
  }

  draw();
  scheduleTick();
}

$("action").addEventListener("click", () => {
  if (state === "paused") togglePause();
  else startGame();
});
$("restart").addEventListener("click", startGame);
$("pause").addEventListener("click", togglePause);
$("speed").addEventListener("click", () => {
  speedIndex = (speedIndex + 1) % speeds.length;
  $("speedName").textContent = speeds[speedIndex][0];
  scheduleTick();
});

document.querySelectorAll("[data-dir]").forEach((button) => {
  button.addEventListener("click", () => steer(button.dataset.dir));
});

const keys = new Map([
  ["ArrowUp", "up"],
  ["w", "up"],
  ["ArrowDown", "down"],
  ["s", "down"],
  ["ArrowLeft", "left"],
  ["a", "left"],
  ["ArrowRight", "right"],
  ["d", "right"],
]);

document.addEventListener("keydown", (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if (keys.has(key)) {
    event.preventDefault();
    if (!event.repeat) steer(keys.get(key));
  } else if (
    event.code === "Space" &&
    (state === "playing" || state === "paused")
  ) {
    event.preventDefault();
    if (!event.repeat) togglePause();
  }
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden && state === "playing") togglePause();
});

resetBoard();
syncUI();
draw();
