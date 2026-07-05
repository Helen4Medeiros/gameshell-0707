
function createSnakeGame(api) {
  const GRID_W = 16;
  const GRID_H = 14;
  const TICK_START_MS = 160;
  const TICK_MIN_MS = 80;
  const TICK_STEP_MS = 4;
  const POINTS_PER_FOOD = 10; 
  const STARTING_SCORE = 100;

  let container, hud, canvasWrap, canvas, ctx, overlay;
  let resizeObserver;
  let intervalId = null;

  let snake, direction, nextDirection, food, score, tickMs, running, isGameOver;

  function cssVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  function resetState() {
    snake = [{ x: 8, y: 7 }, { x: 7, y: 7 }, { x: 6, y: 7 }];
    direction = "right";
    nextDirection = "right";
    score = STARTING_SCORE;
    tickMs = TICK_START_MS;
    running = true;
    isGameOver = false;
    placeFood();
    updateHud();
  }

  function placeFood() {
    let pos;
    do {
      pos = {
        x: Math.floor(Math.random() * GRID_W),
        y: Math.floor(Math.random() * GRID_H)
      };
    } while (snake.some(s => s.x === pos.x && s.y === pos.y));
    food = pos;
  }

  function updateHud() {
    const highScore = api.getHighScore(api.gameId) || STARTING_SCORE;
    hud.innerHTML = `<span>SCORE ${score}</span><span>RECORDE ${highScore}</span>`;
  }

  function restartLoop() {
    clearInterval(intervalId);
    intervalId = setInterval(tick, tickMs);
  }

  function tick() {
    if (!running) return;

    direction = nextDirection;
    const head = { ...snake[0] };
    if (direction === "up") head.y -= 1;
    if (direction === "down") head.y += 1;
    if (direction === "left") head.x -= 1;
    if (direction === "right") head.x += 1;

    const hitWall = head.x < 0 || head.x >= GRID_W || head.y < 0 || head.y >= GRID_H;
    const hitSelf = snake.some(s => s.x === head.x && s.y === head.y);

    if (hitWall || hitSelf) {
      endGame();
      return;
    }

    snake.unshift(head);

    if (head.x === food.x && head.y === food.y) {
      score += POINTS_PER_FOOD;
      api.beep(880, 0.05);
      tickMs = Math.max(TICK_MIN_MS, tickMs - TICK_STEP_MS);
      placeFood();
      updateHud();
      restartLoop();
    } else {
      snake.pop();
    }

    draw();
  }

  function endGame() {
    running = false;
    isGameOver = true;
    clearInterval(intervalId);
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
      <p class="slide__title" style="font-size:10px">GAME OVER</p>
      <p class="slide__text">SCORE ${score}</p>
      <p class="slide__text">${isRecord ? "NOVO RECORDE!" : "RECORDE " + highScoreToShow}</p>
      <p class="slide__text blink" style="font-size:6px">JOGAR DE NOVO (A)</p>
      <p class="slide__text blink" style="font-size:6px">VOLTAR (B)</p>
    `;
    container.appendChild(overlay);
  }

  function draw() {
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const cellW = w / GRID_W;
    const cellH = h / GRID_H;
    const inkDark = cssVar("--blue-ink");
    const bodyMid = cssVar("--blue-bezel");
    const bodyLight = cssVar("--blue-btn");
    const screenBg = cssVar("--blue-screen");

    snake.forEach((segment, i) => {
      if (i === 0) return; 
      const x = Math.floor(segment.x * cellW);
      const y = Math.floor(segment.y * cellH);
      const cw = Math.ceil(cellW);
      const ch = Math.ceil(cellH);

      ctx.fillStyle = i % 2 === 0 ? bodyMid : bodyLight;
      ctx.fillRect(x, y, cw, ch);

      ctx.fillStyle = inkDark;
      ctx.globalAlpha = 0.15;
      ctx.fillRect(x, y, Math.ceil(cw / 3), Math.ceil(ch / 3));
      ctx.globalAlpha = 1;
    });

    const head = snake[0];
    const hx = Math.floor(head.x * cellW);
    const hy = Math.floor(head.y * cellH);
    const hw = Math.ceil(cellW);
    const hh = Math.ceil(cellH);

    ctx.fillStyle = inkDark;
    ctx.fillRect(hx, hy, hw, hh);

    const eyeSize = Math.max(1, Math.round(hw / 5));
    const eyeOffsets = {
      right: [[hw * 0.6, hh * 0.2], [hw * 0.6, hh * 0.65]],
      left: [[hw * 0.15, hh * 0.2], [hw * 0.15, hh * 0.65]],
      up: [[hw * 0.2, hh * 0.15], [hw * 0.6, hh * 0.15]],
      down: [[hw * 0.2, hh * 0.65], [hw * 0.6, hh * 0.65]]
    };
    ctx.fillStyle = screenBg;
    eyeOffsets[direction].forEach(([ox, oy]) => {
      ctx.fillRect(hx + ox, hy + oy, eyeSize, eyeSize);
    });

    const fx = Math.floor(food.x * cellW);
    const fy = Math.floor(food.y * cellH);
    const fw = Math.ceil(cellW);
    const fh = Math.ceil(cellH);

    ctx.fillStyle = inkDark;
  
    ctx.fillRect(fx + fw * 0.15, fy + fh * 0.25, fw * 0.7, fh * 0.65);
    ctx.fillRect(fx + fw * 0.25, fy + fh * 0.15, fw * 0.5, fh * 0.15);
    
    ctx.fillStyle = bodyLight;
    ctx.fillRect(fx + fw * 0.45, fy, fw * 0.2, fh * 0.2);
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
    title: "SNAKE",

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

      restartLoop();
    },

    unmount() {
      clearInterval(intervalId);
      if (resizeObserver) resizeObserver.disconnect();
      container.innerHTML = "";
    },

    onDpad(dir) {
      if (isGameOver) return;
      const opposite = { up: "down", down: "up", left: "right", right: "left" };
      if (dir !== opposite[direction]) nextDirection = dir;
    },

    onA() {
      if (isGameOver) {
        if (overlay) overlay.remove();
        resetState();
        restartLoop();
      }
    }
  };
}
