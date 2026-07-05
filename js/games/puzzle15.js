
function createPuzzle15Game(api) {
  const SIZE = 4;
  const EMPTY = SIZE * SIZE - 1; 

  let container, hud, canvasWrap, canvas, ctx, overlay;
  let resizeObserver;
  let rafId = null;
  let lastFrameTime = 0;

  let tiles; 
  let elapsedSeconds, running, isSolved;
  let moveFlashTiles = []; 

  function cssVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  function indexToXY(i) { return { x: i % SIZE, y: Math.floor(i / SIZE) }; }
  function xyToIndex(x, y) { return y * SIZE + x; }

  function shuffledTiles() {
    const arr = [];
    for (let i = 0; i < SIZE * SIZE - 1; i++) arr.push(i);
    arr.push(null); 
    let emptyIndex = EMPTY;

    const shuffleMoves = 200;
    for (let m = 0; m < shuffleMoves; m++) {
      const { x, y } = indexToXY(emptyIndex);
      const neighbors = [];
      if (x > 0) neighbors.push(xyToIndex(x - 1, y));
      if (x < SIZE - 1) neighbors.push(xyToIndex(x + 1, y));
      if (y > 0) neighbors.push(xyToIndex(x, y - 1));
      if (y < SIZE - 1) neighbors.push(xyToIndex(x, y + 1));
      const pick = neighbors[Math.floor(Math.random() * neighbors.length)];
      [arr[emptyIndex], arr[pick]] = [arr[pick], arr[emptyIndex]];
      emptyIndex = pick;
    }
    return arr;
  }

  function resetState() {
    tiles = shuffledTiles();
    elapsedSeconds = 0;
    running = true;
    isSolved = false;
    moveFlashTiles = [];
    if (overlay) { overlay.remove(); overlay = null; }
    updateHud();
  }

  function formatTime(seconds) {
    return seconds.toFixed(2) + "s";
  }

  function updateHud() {
    const highScore = api.getHighScore(api.gameId);
    const recordLabel = highScore ? formatTime(highScore / 100) : "—";
    hud.innerHTML = `<span>TEMPO ${formatTime(elapsedSeconds)}</span><span>RECORDE ${recordLabel}</span>`;
  }

  function checkSolved() {
    for (let i = 0; i < SIZE * SIZE - 1; i++) {
      if (tiles[i] !== i) return false;
    }
    return true;
  }

  function moveEmpty(dir) {
    if (!running || isSolved) return;
    const emptyIndex = tiles.indexOf(null);
    const { x, y } = indexToXY(emptyIndex);

    let targetX = x, targetY = y;
    if (dir === "up") targetY = y + 1;
    if (dir === "down") targetY = y - 1;
    if (dir === "left") targetX = x + 1;
    if (dir === "right") targetX = x - 1;

    if (targetX < 0 || targetX >= SIZE || targetY < 0 || targetY >= SIZE) return;

    const targetIndex = xyToIndex(targetX, targetY);
    [tiles[emptyIndex], tiles[targetIndex]] = [tiles[targetIndex], tiles[emptyIndex]];
    api.beep(420, 0.03);
    moveFlashTiles.push({ index: emptyIndex, born: performance.now() });

    if (checkSolved()) {
      solvePuzzle();
    }
  }

  function solvePuzzle() {
    running = false;
    isSolved = true;
    api.beep(880, 0.2);
    
    const elapsedCentis = Math.round(elapsedSeconds * 100);
    const bestCentisSoFar = api.getHighScore(api.gameId);
    const isFirstTime = bestCentisSoFar === 0;
    const scoreValue = 999999 - elapsedCentis; 
    const previousScoreValue = 999999 - bestCentisSoFar;
    const isRecord = isFirstTime || scoreValue > previousScoreValue;
    if (isRecord) api.setHighScore(api.gameId, elapsedCentis === 0 ? 1 : elapsedCentis);

    const bestTimeLabel = isRecord ? formatTime(elapsedSeconds) : formatTime(api.getHighScore(api.gameId) / 100);
    showSolved(isRecord, bestTimeLabel);
    updateHud();
  }

  function showSolved(isRecord, bestTimeLabel) {
    overlay = document.createElement("div");
    overlay.className = "game-over";
    overlay.innerHTML = `
      <p class="slide__title" style="font-size:10px">RESOLVIDO!</p>
      <p class="slide__text">TEMPO ${formatTime(elapsedSeconds)}</p>
      <p class="slide__text">${isRecord ? "NOVO RECORDE!" : "RECORDE " + bestTimeLabel}</p>
      <p class="slide__text blink" style="font-size:6px">JOGAR DE NOVO (A)</p>
      <p class="slide__text blink" style="font-size:6px">VOLTAR (B)</p>
    `;
    container.appendChild(overlay);
  }

  function update(dt) {
    if (running && !isSolved) {
      elapsedSeconds += dt;
      updateHud();
    }
    moveFlashTiles = moveFlashTiles.filter(f => performance.now() - f.born < 150);
  }

  function draw() {
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const cellW = w / SIZE;
    const cellH = h / SIZE;
    const inkDark = cssVar("--blue-ink");
    const bodyMid = cssVar("--blue-bezel");
    const bodyLight = cssVar("--blue-btn");
    const screenBg = cssVar("--blue-screen");
    const pad = Math.min(cellW, cellH) * 0.06;

    for (let i = 0; i < SIZE * SIZE; i++) {
      const value = tiles[i];
      const { x, y } = indexToXY(i);
      const px = x * cellW;
      const py = y * cellH;

      if (value === null) continue; 

      const justMoved = moveFlashTiles.some(f => f.index === i);
      ctx.fillStyle = justMoved ? bodyLight : bodyMid;
      ctx.fillRect(px + pad, py + pad, cellW - pad * 2, cellH - pad * 2);

      ctx.fillStyle = inkDark;
      ctx.globalAlpha = 0.12;
      ctx.fillRect(px + pad, py + pad, (cellW - pad * 2) / 3, (cellH - pad * 2) / 3);
      ctx.globalAlpha = 1;

      drawDigits(value + 1, px, py, cellW, cellH, inkDark);
    }
  }

  function drawDigits(number, px, py, cellW, cellH, color) {
    const text = String(number);
    const digitW = cellW * 0.22;
    const digitH = cellH * 0.4;
    const gap = cellW * 0.06;
    const totalW = text.length * digitW + (text.length - 1) * gap;
    let startX = px + (cellW - totalW) / 2;
    const startY = py + (cellH - digitH) / 2;

    ctx.fillStyle = color;
    [...text].forEach(ch => {
      drawSevenSegmentDigit(ch, startX, startY, digitW, digitH);
      startX += digitW + gap;
    });
  }

  const SEGMENT_MAP = {
    "0": [1,1,1,0,1,1,1], "1": [0,0,1,0,0,1,0], "2": [1,0,1,1,1,0,1],
    "3": [1,0,1,1,0,1,1], "4": [0,1,1,1,0,1,0], "5": [1,1,0,1,0,1,1],
    "6": [1,1,0,1,1,1,1], "7": [1,0,1,0,0,1,0], "8": [1,1,1,1,1,1,1],
    "9": [1,1,1,1,0,1,1]
  };

  function drawSevenSegmentDigit(ch, x, y, w, h) {
    const seg = SEGMENT_MAP[ch];
    if (!seg) return;
    const t = Math.max(1, w * 0.18); 
    const halfH = h / 2;

    if (seg[0]) ctx.fillRect(x, y, w, t); 
    if (seg[1]) ctx.fillRect(x, y, t, halfH); 
    if (seg[2]) ctx.fillRect(x + w - t, y, t, halfH); 
    if (seg[3]) ctx.fillRect(x, y + halfH - t / 2, w, t); 
    if (seg[4]) ctx.fillRect(x, y + halfH, t, halfH); 
    if (seg[5]) ctx.fillRect(x + w - t, y + halfH, t, halfH); 
    if (seg[6]) ctx.fillRect(x, y + h - t, w, t); 
  }

  function loop(timestamp) {
    if (!lastFrameTime) lastFrameTime = timestamp;
    const dt = Math.min(0.05, (timestamp - lastFrameTime) / 1000);
    lastFrameTime = timestamp;
    update(dt);
    draw();
    rafId = requestAnimationFrame(loop);
  }

  function resizeCanvas() {
    const rect = canvasWrap.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    canvas.style.width = rect.width + "px";
    canvas.style.height = rect.height + "px";
    ctx.imageSmoothingEnabled = false;
    draw();
  }

  return {
    title: "15-PUZZLE",

    mount(el) {
      container = el;
      container.classList.add("game-screen");

      hud = document.createElement("div");
      hud.className = "game-hud";

      canvasWrap = document.createElement("div");
      canvasWrap.className = "game-canvas-wrap";

      canvas = document.createElement("canvas");
      canvas.className = "game-canvas";
      ctx = canvas.getContext("2d");

      canvasWrap.appendChild(canvas);
      container.appendChild(hud);
      container.appendChild(canvasWrap);

      resetState();

      resizeObserver = new ResizeObserver(resizeCanvas);
      resizeObserver.observe(canvasWrap);
      resizeCanvas();

      lastFrameTime = 0;
      rafId = requestAnimationFrame(loop);
    },

    unmount() {
      cancelAnimationFrame(rafId);
      if (resizeObserver) resizeObserver.disconnect();
      container.innerHTML = "";
    },

    onDpad(dir) {
      moveEmpty(dir);
    },

    onA() {
      if (isSolved) resetState();
    }
  };
}