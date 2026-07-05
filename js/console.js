
const screenEl = document.getElementById("screen");
const powerLed = document.getElementById("powerLed");
const screenLabelLeft = document.getElementById("screenLabelLeft");
const screenLabelRight = document.getElementById("screenLabelRight");

screenLabelLeft.textContent = CONFIG.apelidoTela;
screenLabelRight.textContent = CONFIG.nomeDaPessoa;

let state = "boot";
let menuIndex = 0;
let activeGame = null;
let muted = false;

let audioCtx = null;
function beep(freq = 520, duration = 0.06) {
  if (muted) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "square";
    osc.frequency.value = freq;
    gain.gain.value = 0.03;
    osc.connect(gain).connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch (e) {
    
  }
}

function adjustContrast(delta) {
  const root = document.documentElement;
  const current = parseFloat(getComputedStyle(root).getPropertyValue("--gb-contrast")) || 1;
  const next = Math.min(1.4, Math.max(0.7, current + delta));
  root.style.setProperty("--gb-contrast", next);
}

function enterBoot() {
  state = "boot";
  powerLed.classList.remove("is-on");
  screenEl.innerHTML = `
    <div class="slide is-active">
      <div class="pixel-art" id="bootShell" aria-hidden="true"></div>
      <p class="slide__text blink">PRESSIONE START</p>
    </div>
  `;
  renderPixelArt(document.getElementById("bootShell"), SHELL_PATTERN, 5);
}

function enterMenu() {
  state = "menu";
  menuIndex = 0;
  powerLed.classList.add("is-on");
  renderMenu();
}

function renderMenu() {
  screenEl.innerHTML = `
    <div class="slide is-active">
      <p class="slide__title" style="font-size:9px">CARTUCHOS</p>
      <ul class="menu-list" id="menuList"></ul>
    </div>
  `;
  const list = document.getElementById("menuList");
  GAMES.forEach((game, i) => {
    const li = document.createElement("li");
    li.className = "menu-item" + (!game.available ? " is-locked" : "");
    li.textContent = game.available ? game.title : `${game.title} (EM BREVE)`;
    list.appendChild(li);
  });
  updateMenuSelection();
}

function updateMenuSelection() {
  document.querySelectorAll(".menu-item").forEach((li, i) => {
    li.classList.toggle("is-selected", i === menuIndex);
  });
}

function enterGame(index) {
  const meta = GAMES[index];
  if (!meta.available) {
    beep(120, 0.08);
    return;
  }
  state = "game";
  screenEl.innerHTML = "";
  const wrap = document.createElement("div");
  screenEl.appendChild(wrap);

  activeGame = meta.create({
    gameId: meta.id,
    getHighScore,
    setHighScore,
    beep
  });
  activeGame.mount(wrap);
}

function exitGame() {
  if (activeGame) {
    activeGame.unmount();
    activeGame = null;
  }
  enterMenu();
}

function onStart() {
  beep(660, 0.09);
  if (state === "boot") {
    enterMenu();
  } else if (state !== "game") {
    enterBoot();
  }
}

function onSelect() {
  muted = !muted;
  beep(300, 0.05);
}

function onA() {
  beep(880, 0.05);
  if (state === "boot") {
    enterMenu();
  } else if (state === "menu") {
    enterGame(menuIndex);
  } else if (state === "game" && activeGame) {
    activeGame.onA();
  }
}

function onB() {
  beep(220, 0.05);
  if (state === "menu") {
    enterBoot();
  } else if (state === "game") {
    exitGame();
  }
}

function onDpad(dir) {
  if (state === "menu") {
    if (dir === "up") {
      menuIndex = (menuIndex - 1 + GAMES.length) % GAMES.length;
      beep(500, 0.03);
      updateMenuSelection();
    }
    if (dir === "down") {
      menuIndex = (menuIndex + 1) % GAMES.length;
      beep(500, 0.03);
      updateMenuSelection();
    }
  } else if (state === "game" && activeGame) {
    activeGame.onDpad(dir);
  }
}

document.querySelectorAll(".dpad__btn").forEach(btn => {
  btn.addEventListener("click", () => onDpad(btn.dataset.dir));
});
document.querySelector('[data-action="a"]').addEventListener("click", onA);
document.querySelector('[data-action="b"]').addEventListener("click", onB);
document.querySelector('[data-action="start"]').addEventListener("click", onStart);
document.querySelector('[data-action="select"]').addEventListener("click", onSelect);

window.addEventListener("keydown", (e) => {
  const map = {
    ArrowUp: () => onDpad("up"),
    ArrowDown: () => onDpad("down"),
    ArrowLeft: () => onDpad("left"),
    ArrowRight: () => onDpad("right"),
    Enter: onA,
    " ": onA,
    Backspace: onB,
    Escape: onB
  };
  if (map[e.key]) { e.preventDefault(); map[e.key](); }
});

enterBoot();
