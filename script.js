const RECIPE = {
  lettuce: 3,
  tomato: 1,
  cucumber: 1,
};

const state = {
  running: false,
  turn: 0,
  customersTotal: 0,
  customersServed: 0,
  baskets: { lettuce: 0, tomato: 0, cucumber: 0 },
  inventory: { lettuce: 0, tomato: 0, cucumber: 0 },
  chopped: { lettuce: 0, tomato: 0, cucumber: 0 },
  frames: [],
  selectedFrameIndex: -1,
  lastAction: "",
  message: "Press Start New Game to begin.",
};

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const messageEl = document.getElementById("message");
const framePreviewEl = document.getElementById("framePreview");
const frameLabelEl = document.getElementById("frameLabel");

const customersInput = document.getElementById("customersInput");
const lettuceBasketInput = document.getElementById("lettuceBasketInput");
const tomatoBasketInput = document.getElementById("tomatoBasketInput");
const cucumberBasketInput = document.getElementById("cucumberBasketInput");

const actionButtons = Array.from(document.querySelectorAll("[data-action]"));

document.getElementById("startBtn").addEventListener("click", startGame);
document.getElementById("prevFrameBtn").addEventListener("click", () => moveFrame(-1));
document.getElementById("nextFrameBtn").addEventListener("click", () => moveFrame(1));
document.getElementById("downloadFrameBtn").addEventListener("click", downloadCurrentFrame);
document.getElementById("downloadLogBtn").addEventListener("click", downloadFrameLog);
actionButtons.forEach((btn) => {
  btn.addEventListener("click", () => runAction(btn.dataset.action));
});

updateUI();
render();

function startGame() {
  state.running = true;
  state.turn = 0;
  state.customersTotal = Math.max(1, Number(customersInput.value) || 1);
  state.customersServed = 0;
  state.baskets.lettuce = Math.max(0, Number(lettuceBasketInput.value) || 0);
  state.baskets.tomato = Math.max(0, Number(tomatoBasketInput.value) || 0);
  state.baskets.cucumber = Math.max(0, Number(cucumberBasketInput.value) || 0);
  state.inventory = { lettuce: 0, tomato: 0, cucumber: 0 };
  state.chopped = { lettuce: 0, tomato: 0, cucumber: 0 };
  state.frames = [];
  state.selectedFrameIndex = -1;
  state.lastAction = "Game started";
  setMessage(`New game started. Serve ${state.customersTotal} customers.`);
  saveFrame("Game started");
  updateUI();
  render();
}

function runAction(action) {
  if (!state.running) {
    setMessage("Start a game first.");
    return;
  }

  let success = false;
  let actionText = "";

  if (action.startsWith("take-")) {
    const item = action.replace("take-", "");
    if (state.baskets[item] > 0) {
      state.baskets[item] -= 1;
      state.inventory[item] += 1;
      actionText = `Took 1 ${item}.`;
      success = true;
    } else {
      actionText = `No ${item} left in basket.`;
    }
  }

  if (action.startsWith("chop-")) {
    const item = action.replace("chop-", "");
    if (state.inventory[item] > 0) {
      state.inventory[item] -= 1;
      state.chopped[item] += 1;
      actionText = `Chopped 1 ${item}.`;
      success = true;
    } else {
      actionText = `No raw ${item} in inventory to chop.`;
    }
  }

  if (action === "serve") {
    if (canServe()) {
      for (const item of Object.keys(RECIPE)) {
        state.chopped[item] -= RECIPE[item];
      }
      state.customersServed += 1;
      success = true;
      actionText = `Served customer #${state.customersServed}!`;
      if (state.customersServed >= state.customersTotal) {
        state.running = false;
        actionText += " You served everyone. Victory!";
      }
    } else {
      actionText = "Cannot serve: chopped ingredients do not match recipe requirement.";
    }
  }

  state.turn += 1;
  state.lastAction = actionText;
  setMessage(actionText);
  saveFrame(actionText, { success });
  updateUI();
  render();
}

function canServe() {
  return Object.keys(RECIPE).every((item) => state.chopped[item] >= RECIPE[item]);
}

function setMessage(text) {
  state.message = text;
  messageEl.textContent = text;
}

function saveFrame(action, meta = {}) {
  render();
  const snapshot = {
    frame: state.frames.length + 1,
    turn: state.turn,
    action,
    ...meta,
    customersServed: state.customersServed,
    customersTotal: state.customersTotal,
    baskets: { ...state.baskets },
    inventory: { ...state.inventory },
    chopped: { ...state.chopped },
    image: canvas.toDataURL("image/png"),
    capturedAt: new Date().toISOString(),
  };

  state.frames.push(snapshot);
  state.selectedFrameIndex = state.frames.length - 1;
  updateFramePreview();
}

function moveFrame(direction) {
  if (state.frames.length === 0) return;
  state.selectedFrameIndex = Math.min(
    state.frames.length - 1,
    Math.max(0, state.selectedFrameIndex + direction)
  );
  updateFramePreview();
}

function updateFramePreview() {
  if (state.frames.length === 0 || state.selectedFrameIndex < 0) {
    framePreviewEl.removeAttribute("src");
    frameLabelEl.textContent = "No frames yet.";
    return;
  }

  const f = state.frames[state.selectedFrameIndex];
  framePreviewEl.src = f.image;
  frameLabelEl.textContent = `Frame ${f.frame} / ${state.frames.length} • Turn ${f.turn} • ${f.action}`;
}

function downloadCurrentFrame() {
  if (state.selectedFrameIndex < 0) {
    setMessage("No frame selected.");
    return;
  }

  const f = state.frames[state.selectedFrameIndex];
  const a = document.createElement("a");
  a.href = f.image;
  a.download = `salad-rush-frame-${f.frame}.png`;
  a.click();
}

function downloadFrameLog() {
  if (state.frames.length === 0) {
    setMessage("No frame log to download yet.");
    return;
  }

  const exportFrames = state.frames.map(({ image, ...rest }) => rest);
  const blob = new Blob([JSON.stringify(exportFrames, null, 2)], {
    type: "application/json",
  });

  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "salad-rush-frame-log.json";
  a.click();
  URL.revokeObjectURL(a.href);
}

function updateUI() {
  actionButtons.forEach((btn) => {
    btn.disabled = !state.running;
  });
  updateFramePreview();
}

function render() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  drawBackground();
  drawBaskets();
  drawCuttingStation();
  drawServeCounter();
  drawAgent();
  drawHud();
}

function drawBackground() {
  ctx.fillStyle = "#263657";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "#1a253e";
  ctx.fillRect(0, 330, canvas.width, 150);

  ctx.fillStyle = "#2e3e65";
  ctx.fillRect(40, 30, 260, 250);
  ctx.fillRect(360, 30, 260, 250);
  ctx.fillRect(680, 30, 260, 250);
}

function drawPanelTitle(text, x, y) {
  ctx.fillStyle = "#f9fbff";
  ctx.font = "600 18px Inter";
  ctx.fillText(text, x, y);
}

function drawBaskets() {
  drawPanelTitle("Ingredient Baskets", 60, 60);
  drawBasket(70, 100, "Lettuce", "#5dbb63", state.baskets.lettuce);
  drawBasket(70, 165, "Tomato", "#ff6b6b", state.baskets.tomato);
  drawBasket(70, 230, "Cucumber", "#73d2a2", state.baskets.cucumber);
}

function drawBasket(x, y, label, color, value) {
  ctx.fillStyle = "#7a5f47";
  ctx.fillRect(x, y, 160, 50);
  ctx.fillStyle = color;
  ctx.fillRect(x + 6, y + 6, 38, 38);
  ctx.fillStyle = "#fff";
  ctx.font = "500 15px Inter";
  ctx.fillText(`${label}: ${value}`, x + 52, y + 31);
}

function drawCuttingStation() {
  drawPanelTitle("Inventory / Chopping", 375, 60);
  drawInventoryRow(380, 105, "Raw", state.inventory);
  drawInventoryRow(380, 185, "Chopped", state.chopped);
}

function drawInventoryRow(x, y, label, counts) {
  ctx.fillStyle = "#1d2a47";
  ctx.fillRect(x, y, 220, 58);
  ctx.fillStyle = "#fff";
  ctx.font = "600 15px Inter";
  ctx.fillText(label, x + 10, y + 22);
  ctx.font = "500 14px Inter";
  ctx.fillText(`L:${counts.lettuce}  T:${counts.tomato}  C:${counts.cucumber}`, x + 10, y + 44);
}

function drawServeCounter() {
  drawPanelTitle("Serve Counter", 700, 60);

  ctx.fillStyle = "#203153";
  ctx.fillRect(710, 100, 210, 148);
  ctx.fillStyle = "#fff";
  ctx.font = "600 15px Inter";
  ctx.fillText(`Customers: ${state.customersServed}/${state.customersTotal}`, 722, 130);

  ctx.font = "500 14px Inter";
  ctx.fillText("Salad recipe:", 722, 160);
  ctx.fillText(`Lettuce x${RECIPE.lettuce}`, 722, 182);
  ctx.fillText(`Tomato x${RECIPE.tomato}`, 722, 202);
  ctx.fillText(`Cucumber x${RECIPE.cucumber}`, 722, 222);
}

function drawAgent() {
  const x = 500;
  const y = 330;

  ctx.fillStyle = "#ffc6a3";
  ctx.beginPath();
  ctx.arc(x, y - 110, 26, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#f4f4f4";
  ctx.fillRect(x - 32, y - 84, 64, 76);

  ctx.fillStyle = "#06d6a0";
  ctx.fillRect(x - 28, y - 78, 56, 18);

  ctx.fillStyle = "#dfe8ff";
  ctx.font = "600 14px Inter";
  ctx.fillText("Agent", x - 22, y - 48);
}

function drawHud() {
  ctx.fillStyle = "#f6f8ff";
  ctx.font = "600 18px Inter";
  ctx.fillText(`Turn: ${state.turn}`, 40, 366);

  ctx.font = "500 14px Inter";
  ctx.fillText(`Last action: ${state.lastAction || "-"}`, 40, 392);
  ctx.fillStyle = canServe() ? "#7CFF9D" : "#FFD166";
  ctx.fillText(canServe() ? "Ready to serve!" : "Collect + chop ingredients to serve", 40, 416);

  if (!state.running && state.customersTotal > 0 && state.customersServed >= state.customersTotal) {
    ctx.fillStyle = "#7CFF9D";
    ctx.font = "700 28px Inter";
    ctx.fillText("VICTORY! All customers served", 40, 456);
  }
}
