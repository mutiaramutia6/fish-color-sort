const COLORS = ["blue", "orange", "brown"];
const COLOR_LABELS = {
  blue: "biru",
  orange: "oranye",
  brown: "cokelat",
};

const FISH_IMAGES = {
  blue: ["fish-blue-1.png", "fish-blue-2.png"],
  orange: ["fish-orange-1.png", "fish-orange-2.png"],
  brown: ["fish-brown-1.png", "fish-brown-2.png"],
};

const state = {
  running: false,
  score: 0,
  combo: 1,
  timeLeft: 60,
  sorted: 0,
  target: 18,
  selectedFish: null,
  timerId: null,
  spawnId: null,
  muted: false,
};

const pond = document.querySelector("#pond");
const bowls = [...document.querySelectorAll(".bowl")];
const scoreEl = document.querySelector("#score");
const timerEl = document.querySelector("#timer");
const comboEl = document.querySelector("#combo");
const startButton = document.querySelector("#startButton");
const resetButton = document.querySelector("#resetButton");
const soundToggle = document.querySelector("#soundToggle");
const messagePanel = document.querySelector("#messagePanel");
const messageTitle = document.querySelector("#messageTitle");
const messageText = document.querySelector("#messageText");
const messageButton = document.querySelector("#messageButton");

const audio = {
  bgm: new Audio("assets/audio/bgm.mp3"),
  correct: new Audio("assets/audio/correct.wav"),
  wrong: new Audio("assets/audio/wrong.wav"),
  win: new Audio("assets/audio/win.wav"),
};

audio.bgm.loop = true;
audio.bgm.volume = 0.35;

let musicContext = null;
let musicNodes = [];

function startFallbackMusic() {
  if (state.muted || musicNodes.length) return;
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;
  musicContext = musicContext || new AudioContext();
  const gain = musicContext.createGain();
  gain.gain.value = 0.025;
  gain.connect(musicContext.destination);

  [247, 330, 392].forEach((frequency, index) => {
    const oscillator = musicContext.createOscillator();
    oscillator.type = index === 0 ? "sine" : "triangle";
    oscillator.frequency.value = frequency;
    oscillator.connect(gain);
    oscillator.start();
    musicNodes.push(oscillator);
  });
  musicNodes.push(gain);
}

function stopFallbackMusic() {
  musicNodes.forEach((node) => {
    if (typeof node.stop === "function") node.stop();
    if (typeof node.disconnect === "function") node.disconnect();
  });
  musicNodes = [];
}

function playSound(name) {
  if (state.muted) return;
  const clip = audio[name];
  if (!clip) return;
  clip.currentTime = 0;
  clip.play().catch(() => {});
}

function updateHud() {
  scoreEl.textContent = state.score;
  timerEl.textContent = state.timeLeft;
  comboEl.textContent = `x${state.combo}`;
}

function showMessage(title, text, buttonText = "Main") {
  messageTitle.textContent = title;
  messageText.textContent = text;
  messageButton.textContent = buttonText;
  messagePanel.classList.add("active");
}

function hideMessage() {
  messagePanel.classList.remove("active");
}

function randomFrom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function spawnFish() {
  if (!state.running || pond.children.length >= 7) return;

  const color = randomFrom(COLORS);
  const fish = document.createElement("button");
  const image = document.createElement("img");
  fish.className = "fish";
  fish.type = "button";
  fish.dataset.color = color;
  fish.setAttribute("aria-label", `Ikan ${COLOR_LABELS[color]}`);
  image.src = `assets/images/${randomFrom(FISH_IMAGES[color])}`;
  image.alt = "";
  fish.append(image);

  const rect = pond.getBoundingClientRect();
  const maxX = Math.max(12, rect.width - 140);
  const maxY = Math.max(12, rect.height - 92);
  fish.style.left = `${12 + Math.random() * (maxX - 12)}px`;
  fish.style.top = `${18 + Math.random() * (maxY - 18)}px`;
  fish.style.animationDelay = `${Math.random() * -2}s`;
  if (Math.random() > 0.5) fish.style.scale = "-1 1";

  fish.addEventListener("pointerdown", startDrag);
  fish.addEventListener("click", () => selectFish(fish));
  pond.append(fish);
}

function selectFish(fish) {
  if (!state.running) return;
  if (state.selectedFish) state.selectedFish.classList.remove("selected");
  state.selectedFish = fish;
  fish.classList.add("selected");
  bowls.forEach((bowl) => bowl.classList.add("ready"));
}

function clearSelection() {
  if (state.selectedFish) state.selectedFish.classList.remove("selected");
  state.selectedFish = null;
  bowls.forEach((bowl) => bowl.classList.remove("ready"));
}

function startDrag(event) {
  if (!state.running) return;
  const fish = event.currentTarget;
  selectFish(fish);
  fish.classList.add("dragging");
  fish.setPointerCapture(event.pointerId);
  moveFish(fish, event.clientX, event.clientY);

  const onMove = (moveEvent) => moveFish(fish, moveEvent.clientX, moveEvent.clientY);
  const onUp = (upEvent) => {
    fish.classList.remove("dragging");
    fish.releasePointerCapture(upEvent.pointerId);
    fish.removeEventListener("pointermove", onMove);
    fish.removeEventListener("pointerup", onUp);
    fish.removeEventListener("pointercancel", onUp);
    const bowl = bowlAt(upEvent.clientX, upEvent.clientY);
    if (bowl) sortFish(fish, bowl.dataset.color, bowl);
  };

  fish.addEventListener("pointermove", onMove);
  fish.addEventListener("pointerup", onUp);
  fish.addEventListener("pointercancel", onUp);
}

function moveFish(fish, clientX, clientY) {
  const rect = pond.getBoundingClientRect();
  const x = clientX - rect.left - fish.offsetWidth / 2;
  const y = clientY - rect.top - fish.offsetHeight / 2;
  fish.style.left = `${Math.max(4, Math.min(rect.width - fish.offsetWidth - 4, x))}px`;
  fish.style.top = `${Math.max(4, Math.min(rect.height - fish.offsetHeight - 4, y))}px`;
}

function bowlAt(clientX, clientY) {
  return bowls.find((bowl) => {
    const rect = bowl.getBoundingClientRect();
    return clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom;
  });
}

function sortFish(fish, targetColor, bowl) {
  if (!fish || !fish.isConnected) return;

  if (fish.dataset.color === targetColor) {
    state.score += 10 * state.combo;
    state.combo = Math.min(5, state.combo + 1);
    state.sorted += 1;
    popText("+10", bowl);
    playSound("correct");
    fish.remove();
    clearSelection();
    spawnFish();
    if (state.sorted >= state.target) finishGame(true);
  } else {
    state.score = Math.max(0, state.score - 5);
    state.combo = 1;
    popText("Oops", bowl);
    playSound("wrong");
  }

  updateHud();
}

function popText(text, anchor) {
  const marker = document.createElement("div");
  const anchorRect = anchor.getBoundingClientRect();
  const playRect = document.querySelector(".play-area").getBoundingClientRect();
  marker.className = "pop";
  marker.textContent = text;
  marker.style.left = `${anchorRect.left - playRect.left + anchorRect.width / 2 - 24}px`;
  marker.style.top = `${anchorRect.top - playRect.top + 22}px`;
  document.querySelector(".play-area").append(marker);
  marker.addEventListener("animationend", () => marker.remove());
}

function startGame() {
  state.running = true;
  state.score = 0;
  state.combo = 1;
  state.timeLeft = 60;
  state.sorted = 0;
  pond.replaceChildren();
  clearSelection();
  updateHud();
  hideMessage();
  audio.bgm.play().catch(startFallbackMusic);

  for (let i = 0; i < 5; i += 1) spawnFish();

  clearInterval(state.timerId);
  clearInterval(state.spawnId);
  state.timerId = setInterval(() => {
    state.timeLeft -= 1;
    updateHud();
    if (state.timeLeft <= 0) finishGame(false);
  }, 1000);
  state.spawnId = setInterval(spawnFish, 1600);
}

function finishGame(won) {
  if (!state.running) return;
  state.running = false;
  clearInterval(state.timerId);
  clearInterval(state.spawnId);
  clearSelection();
  audio.bgm.pause();
  stopFallbackMusic();

  if (won) {
    playSound("win");
    showMessage("Hebat!", `Kamu menyortir ${state.sorted} ikan dengan skor ${state.score}.`, "Main lagi");
  } else {
    playSound("wrong");
    showMessage("Waktu Habis", `Skor kamu ${state.score}. Coba susun ikan lebih cepat lagi.`, "Coba lagi");
  }
}

bowls.forEach((bowl) => {
  bowl.addEventListener("click", () => {
    if (state.selectedFish) sortFish(state.selectedFish, bowl.dataset.color, bowl);
  });
});

startButton.addEventListener("click", startGame);
resetButton.addEventListener("click", startGame);
messageButton.addEventListener("click", startGame);
soundToggle.addEventListener("click", () => {
  state.muted = !state.muted;
  soundToggle.textContent = state.muted ? "×" : "♪";
  if (state.muted) {
    audio.bgm.pause();
    stopFallbackMusic();
  }
  if (!state.muted && state.running) audio.bgm.play().catch(startFallbackMusic);
});

window.addEventListener("resize", () => {
  [...pond.querySelectorAll(".fish")].forEach((fish) => {
    const rect = pond.getBoundingClientRect();
    fish.style.left = `${Math.min(parseFloat(fish.style.left), rect.width - fish.offsetWidth - 4)}px`;
    fish.style.top = `${Math.min(parseFloat(fish.style.top), rect.height - fish.offsetHeight - 4)}px`;
  });
});

updateHud();
