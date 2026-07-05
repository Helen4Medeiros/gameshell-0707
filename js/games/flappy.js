
function createFlappyGame(api) {
  const POINTS_PER_PIPE = 10;
  const STARTING_SCORE = 100;
  const GRAVITY = 22;
  const FLAP_VELOCITY = -7.5;
  const MAX_FALL_SPEED = 12;
  const PIPE_SPEED = 4.2;
  const PIPE_GAP = 3.6; 
  const PIPE_INTERVAL_MS = 1500;
  const PIPE_WIDTH = 1.4;

  let container, hud, canvasWrap, canvas, ctx, overlay;
  let resizeObserver;
  let rafId = null;
  let pipeTimer = null;
  let lastFrameTime = 0;

  let gridW, gridH;
  let bird, pipes, score, running, isGameOver;

  function cssVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  function resetState() {
    gridW = 12;
    gridH = 16;
    bird = { x: gridW * 0.3, y: gridH / 2, vy: 0 };
    pipes = [];
    score = STARTING_SCORE;
    running = true;
    isGameOver = false;
    if (overlay) { overlay.remove(); overlay = null; }
    updateHud();
    restartPipeTimer();
  }

  function updateHud() {
    const highScore = api.getHighScore(api.gameId) || STARTING_SCORE;
    hud.innerHTML = `<span>SCORE ${score}</span><span>RECORDE ${highScore}</span>`;
  }

  function restartPipeTimer() {
    clearInterval(pipeTimer);
    spawnPipe();
    pipeTimer = setInterval(spawnPipe, PIPE_INTERVAL_MS);
  }

  function spawnPipe() {
    if (!running) return;
    const margin = 2;
    const gapCenter = margin + Math.random() * (gridH - margin * 2 - PIPE_GAP) + PIPE_GAP / 2;
    pipes.push({ x: gridW + 1, gapCenter, scored: false });
  }

  function flap() {
    if (isGameOver) return;
    bird.vy = FLAP_VELOCITY;
    api.beep(520, 0.05);
  }

  function endGame() {
    running = false;
    isGameOver = true;
    clearInterval(pipeTimer);
    api.beep(160, 0.2);
    const previousHighScore = api.getHighScore(api.gameId);
    const isRecord = api.setHighScore(api.gameId, score);
    showGameOver(isRecord, isRecord ? score : previousHighScore);
    updateHud();
  }

  function showGameOver(isRecord, highScoreToShow) {
    overlay = document.createElement("div");
    overlay.className = "game-over";
    overlay.innerHTML = `
      <p class="slide__title" style="font-size:12px">GAME OVER</p>
      <p class="slide__text">SCORE ${score}</p>
      <p class="slide__text">${isRecord ? "NOVO RECORDE!" : "RECORDE " + highScoreToShow}</p>
      <p class="slide__text blink" style="font-size:8px">JOGAR DE NOVO (A)</p>
      <p class="slide__text blink" style="font-size:8px">VOLTAR (B)</p>
    `;
    container.appendChild(overlay);
  }

  function update(dt) {
    if (!running) return;

    bird.vy = Math.min(MAX_FALL_SPEED, bird.vy + GRAVITY * dt);
    bird.y += bird.vy * dt;

    if (bird.y < 0 || bird.y > gridH) {
      endGame();
      return;
    }

    pipes.forEach(p => { p.x -= PIPE_SPEED * dt; });
    pipes = pipes.filter(p => p.x > -PIPE_WIDTH - 1);

    pipes.forEach(p => {
      const withinX = Math.abs(p.x - bird.x) < (PIPE_WIDTH / 2 + 0.4);
      const withinGap = Math.abs(bird.y - p.gapCenter) < PIPE_GAP / 2 - 0.2;
      if (withinX && !withinGap) endGame();

      if (!p.scored && p.x < bird.x) {
        p.scored = true;
        score += POINTS_PER_PIPE;
        api.beep(880, 0.05);
        updateHud();
      }
    });
  }

  function draw() {
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const cellW = w / gridW;
    const cellH = h / gridH;
    const inkDark = cssVar("--blue-ink");
    const bodyMid = cssVar("--blue-bezel");
    const bodyLight = cssVar("--blue-btn");
    const screenBg = cssVar("--blue-screen");

    pipes.forEach(p => {
      const px = p.x * cellW;
      const pw = PIPE_WIDTH * cellW;
      const gapTop = (p.gapCenter - PIPE_GAP / 2) * cellH;
      const gapBottom = (p.gapCenter + PIPE_GAP / 2) * cellH;
      const lipH = Math.min(cellH * 0.6, gapTop * 0.5);
      const lipExtra = pw * 0.18;

      ctx.fillStyle = bodyMid;

      ctx.fillRect(px - pw / 2, 0, pw, Math.max(0, gapTop - lipH));
      ctx.fillRect(px - pw / 2 - lipExtra, Math.max(0, gapTop - lipH), pw + lipExtra * 2, lipH);

      ctx.fillRect(px - pw / 2, gapBottom + lipH, pw, h - (gapBottom + lipH));
      ctx.fillRect(px - pw / 2 - lipExtra, gapBottom, pw + lipExtra * 2, lipH);
    });

    const bx = bird.x * cellW;
    const by = bird.y * cellH;
    const size = Math.min(cellW, cellH) * 1.8;
    const tilt = Math.max(-0.4, Math.min(0.6, bird.vy / 14)); 

    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(tilt);

    ctx.fillStyle = inkDark;
    ctx.fillRect(-size * 0.5, -size * 0.35, size, size * 0.7);
    ctx.fillRect(-size * 0.55, -size * 0.15, size * 0.1, size * 0.35); 
    ctx.fillRect(size * 0.35, -size * 0.15, size * 0.1, size * 0.35); 

    ctx.fillStyle = bodyMid;
    ctx.fillRect(-size * 0.25, -size * 0.05, size * 0.45, size * 0.3);

    ctx.fillStyle = bodyLight;
    ctx.fillRect(size * 0.45, -size * 0.08, size * 0.25, size * 0.18);

    ctx.fillStyle = screenBg;
    ctx.fillRect(size * 0.15, -size * 0.22, size * 0.14, size * 0.14);

    ctx.restore();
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
    title: "FLAPPY BIRD",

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
      clearInterval(pipeTimer);
      if (resizeObserver) resizeObserver.disconnect();
      container.innerHTML = "";
    },

    onDpad() {
      
    },

    onA() {
      if (isGameOver) {
        resetState();
      } else {
        flap();
      }
    }
  };
}