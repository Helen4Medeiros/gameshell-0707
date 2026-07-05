
function createSpaceInvadersGame(api) {
  const TOTAL_PHASES = 7;
  const BOSS_PHASE = 7;
  const POINTS_PER_INVADER = 10;
  const POINTS_PER_BOSS_HIT = 20;
  const STARTING_SCORE = 100;
  const STARTING_LIVES = 3;
  const PLAYER_SPEED = 6.5; 
  const PLAYER_ACCEL = 25; 
  const BULLET_SPEED = 60;
  const BOSS_BULLET_SPEED = 9;
  const INVADER_MARGIN = 1;
  const BOSS_SPEED_IDLE = 0.8; 
  const BOSS_SPEED_ATTACK = 2.2; 
  const BOSS_ATTACK_BOOST_MS = 500; 

  function getPhaseDefinition(phaseNumber, loopCount) {
    const difficultyBonus = loopCount * 60;
    const defs = {
      1: { rows: 2, cols: 6, stepMs: 700 - difficultyBonus, pattern: "bloco" },
      2: { rows: 3, cols: 6, stepMs: 620 - difficultyBonus, pattern: "bloco" },
      3: { rows: 3, cols: 7, stepMs: 560 - difficultyBonus, pattern: "losango" },
      4: { rows: 2, cols: 8, stepMs: 500 - difficultyBonus, pattern: "duas-linhas-espacadas" },
      5: { rows: 4, cols: 6, stepMs: 460 - difficultyBonus, pattern: "bloco" },
      6: { rows: 3, cols: 8, stepMs: 400 - difficultyBonus, pattern: "zigue-zague" },
      7: {
        boss: true,
        stepMs: 320 - difficultyBonus,
        bossHp: 10 + loopCount * 2,
        fireIntervalMs: Math.max(650, 1200 - loopCount * 100)
      }
    };
    const def = defs[phaseNumber];
    def.stepMs = Math.max(140, def.stepMs);
    return def;
  }

  let container, hud, livesBar, canvasWrap, canvas, ctx, overlay;
  let resizeObserver;
  let rafId = null;
  let invaderTimer = null;
  let bossFireTimer = null;
  let lastFrameTime = 0;

  let gridW, gridH;
  let invaders, invaderDir, invaderStepMs;
  let boss; 
  let bossAttackBoostUntil = 0; 
  let bossBullets; 
  let player, playerVelX, bullet, score, lives, running, isGameOver, awaitingContinue;
  let phaseNum = 1;
  let loopCount = 0;
  let heldDirection = null;
  let awaitingNextPhase = false;
  let invulnerableUntil = 0; 

  function cssVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  function buildInvaders(def) {
    invaders = [];
    const { rows, cols, pattern } = def;
    const startX = Math.floor((gridW - cols) / 2);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        let x = startX + c;
        let y = r + 1;
        let skip = false;

        if (pattern === "losango") {
          const distFromCenter = Math.abs(c - (cols - 1) / 2);
          if (distFromCenter > (rows - r)) skip = true;
        }
        if (pattern === "duas-linhas-espacadas") {
          y = r === 0 ? 1 : 4;
        }
        if (pattern === "zigue-zague") {
          x += (r % 2 === 0) ? 0 : 1;
        }

        if (!skip) invaders.push({ x, y, alive: true });
      }
    }
  }

  function buildBoss(def) {
    boss = {
      x: gridW / 2,
      y: 3,
      hp: def.bossHp,
      maxHp: def.bossHp,
      dir: 1,
      fireIntervalMs: def.fireIntervalMs
    };
    bossBullets = [];
    clearInterval(bossFireTimer);
    bossFireTimer = setInterval(bossFire, def.fireIntervalMs);
  }

  function bossFire() {
    if (!boss || !running) return;
    api.beep(300, 0.05);
    bossAttackBoostUntil = performance.now() + BOSS_ATTACK_BOOST_MS;
    bossBullets.push({ x: boss.x, y: boss.y + 1, vx: 0 });
    const aimDir = player.x > boss.x ? 1 : -1;
    bossBullets.push({ x: boss.x, y: boss.y + 1, vx: aimDir * 2.2 });
  }

  function setupPhase(phaseNumber) {
    const def = getPhaseDefinition(phaseNumber, loopCount);
    invaderDir = 1;
    invaderStepMs = def.stepMs;
    boss = null;
    bossBullets = [];
    invaders = [];
    clearInterval(bossFireTimer);

    if (def.boss) {
      buildBoss(def);
    } else {
      buildInvaders(def);
    }
    restartInvaderTimer();
  }

  function resetState() {
    gridW = 14;
    gridH = 13;
    phaseNum = 1;
    loopCount = 0;
    player = { x: gridW / 2, y: gridH - 1 };
    playerVelX = 0;
    bullet = null;
    score = STARTING_SCORE;
    lives = STARTING_LIVES;
    running = true;
    isGameOver = false;
    awaitingContinue = false;
    awaitingNextPhase = false;
    heldDirection = null;
    invulnerableUntil = 0;
    if (overlay) { overlay.remove(); overlay = null; }
    setupPhase(phaseNum);
    updateHud();
  }

  function nextPhase() {
    if (phaseNum >= TOTAL_PHASES) {
      showContinue();
      return;
    }
    phaseNum += 1;
    bullet = null;
    running = true;
    isGameOver = false;
    if (overlay) { overlay.remove(); overlay = null; }
    setupPhase(phaseNum);
    updateHud();
  }

  function renderLivesBar() {
    if (!livesBar) return;
    livesBar.innerHTML = "";
    for (let i = 0; i < STARTING_LIVES; i++) {
      const heartEl = document.createElement("div");
      heartEl.className = "pixel-art";
      heartEl.style.opacity = i < lives ? "1" : ".25";
      livesBar.appendChild(heartEl);
      renderPixelArt(heartEl, HEART_PATTERN, 6);
    }
  }

  function updateHud() {
    const highScore = api.getHighScore(api.gameId) || STARTING_SCORE;
    const phaseLabel = phaseNum === BOSS_PHASE ? "CHEFÃO" : `FASE ${phaseNum}/${TOTAL_PHASES}`;
    hud.innerHTML = `<span>${phaseLabel} · SCORE ${score}</span><span>RECORDE ${highScore}</span>`;
    renderLivesBar();
  }

  function restartInvaderTimer() {
    clearInterval(invaderTimer);
    invaderTimer = setInterval(stepInvaders, invaderStepMs);
  }

  function stepInvaders() {
    if (!running || boss) return;

    const alive = invaders.filter(inv => inv.alive);
    if (alive.length === 0) return;

    const minX = Math.min(...alive.map(inv => inv.x));
    const maxX = Math.max(...alive.map(inv => inv.x));

    const wouldHitRight = invaderDir > 0 && maxX + 1 > gridW - INVADER_MARGIN;
    const wouldHitLeft = invaderDir < 0 && minX - 1 < INVADER_MARGIN;

    if (wouldHitRight || wouldHitLeft) {
      invaders.forEach(inv => { if (inv.alive) inv.y += 1; });
      invaderDir *= -1;
    } else {
      invaders.forEach(inv => { if (inv.alive) inv.x += invaderDir; });
    }

    const maxY = Math.max(...invaders.filter(inv => inv.alive).map(inv => inv.y));
    if (maxY >= player.y) loseLife();
  }

  function stepBoss() {
    if (!boss || !running) return;
    const isAttacking = performance.now() < bossAttackBoostUntil;
    const speed = isAttacking ? BOSS_SPEED_ATTACK : BOSS_SPEED_IDLE;
    const willHitRight = boss.dir > 0 && boss.x + 1.5 > gridW - INVADER_MARGIN;
    const willHitLeft = boss.dir < 0 && boss.x - 1.5 < INVADER_MARGIN;
    if (willHitRight || willHitLeft) {
      boss.dir *= -1;
    } else {
      boss.x += boss.dir * speed;
    }
  }
  
  function tryFire() {
    if (bullet || isGameOver || awaitingContinue || awaitingNextPhase) return;
    bullet = { x: player.x, y: player.y - 0.5 };
    api.beep(660, 0.04);
  }

  function loseLife() {
    if (performance.now() < invulnerableUntil) return; 
    lives -= 1;
    api.beep(200, 0.12);
    invulnerableUntil = performance.now() + 1000;
    updateHud();
    if (lives <= 0) {
      endGame();
    }
  }

  function endGame() {
    running = false;
    isGameOver = true;
    clearInterval(invaderTimer);
    clearInterval(bossFireTimer);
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
      <p class="slide__text blink" style="font-size:8px">'A': PARA VOLTAR DO ZERO</p>
    `;
    container.appendChild(overlay);
  }

  function showPhaseCleared() {
    running = false;
    clearInterval(invaderTimer);
    api.beep(880, 0.12);
    overlay = document.createElement("div");
    overlay.className = "game-over";
    overlay.innerHTML = `
      <p class="slide__title" style="font-size:9px">FASE ${phaseNum} CONCLUÍDA!</p>
      <p class="slide__text blink" style="font-size:8px">'A': PRÓXIMA FASE</p>
    `;
    container.appendChild(overlay);
    awaitingNextPhase = true;
  }

  function showContinue() {
    running = false;
    awaitingContinue = true;
    clearInterval(invaderTimer);
    clearInterval(bossFireTimer);
    api.beep(880, 0.15);
    api.setHighScore(api.gameId, score);
    overlay = document.createElement("div");
    overlay.className = "game-over";
    overlay.innerHTML = `
      <p class="slide__title" style="font-size:12px">PARABÉNS!</p>
      <p class="slide__text" style="font-size:8px">VOCÊ VENCEU O CHEFÃO</p>
      <p class="slide__text" style="font-size:8px">E ZEROU AS 7 FASES!</p>
      <p class="slide__text" style="font-size:8px">DESEJA CONTINUAR?</p>
      <p class="slide__text blink" style="font-size:8px">SIM (A) NÃO (B)</p>
    `;
    container.appendChild(overlay);
  }

  function continueAfterVictory() {
    loopCount += 1;
    phaseNum = 1;
    bullet = null;
    lives = STARTING_LIVES;
    running = true;
    isGameOver = false;
    awaitingContinue = false;
    if (overlay) { overlay.remove(); overlay = null; }
    setupPhase(phaseNum);
    updateHud();
  }

  function update(dt) {
    if (!running) return;
    if (boss) stepBoss();

    const targetVel = heldDirection === "left" ? -PLAYER_SPEED
      : heldDirection === "right" ? PLAYER_SPEED
      : 0;
    if (playerVelX < targetVel) playerVelX = Math.min(targetVel, playerVelX + PLAYER_ACCEL * dt);
    if (playerVelX > targetVel) playerVelX = Math.max(targetVel, playerVelX - PLAYER_ACCEL * dt);

    player.x += playerVelX * dt;
    player.x = Math.max(0.5, Math.min(gridW - 0.5, player.x));

    if (boss && bossBullets.length) {
      bossBullets.forEach(b => {
        b.y += BOSS_BULLET_SPEED * dt;
        b.x += b.vx * dt;
      });
      bossBullets = bossBullets.filter(b => b.y < gridH + 1);
      const hitByBoss = bossBullets.find(b =>
        Math.abs(b.x - player.x) < 0.7 && Math.abs(b.y - player.y) < 0.7
      );
      if (hitByBoss) {
        bossBullets = bossBullets.filter(b => b !== hitByBoss);
        loseLife();
      }
    }

    if (bullet) {
      bullet.y -= BULLET_SPEED * dt;
      if (bullet.y < 0) {
        bullet = null;
        return;
      }

      if (boss) {
        if (Math.abs(boss.x - bullet.x) < 1.4 && Math.abs(boss.y - bullet.y) < 1.4) {
          bullet = null;
          boss.hp -= 1;
          score += POINTS_PER_BOSS_HIT;
          api.beep(440, 0.05);
          updateHud();
          if (boss.hp <= 0) {
            boss = null;
            clearInterval(invaderTimer);
            clearInterval(bossFireTimer);
            bossBullets = [];
            nextPhase();
          }
        }
        return;
      }

      const hit = invaders.find(inv =>
        inv.alive && Math.abs(inv.x - bullet.x) < 0.6 && Math.abs(inv.y - bullet.y) < 0.6
      );
      if (hit) {
        hit.alive = false;
        bullet = null;
        score += POINTS_PER_INVADER;
        api.beep(440, 0.05);
        updateHud();

        const remaining = invaders.filter(inv => inv.alive).length;
        if (remaining === 0) {
          clearInterval(invaderTimer);
          showPhaseCleared();
        }
      }
    }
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
    const shellLight = cssVar("--blue-shell-lt");

    if (boss) {
      const x = boss.x * cellW;
      const y = boss.y * cellH;
      const size = Math.min(cellW, cellH) * 3;

      ctx.fillStyle = bodyMid;
      ctx.fillRect(x - size / 2, y - size * 0.3, size, size * 0.6);
      ctx.fillRect(x - size * 0.65, y - size * 0.1, size * 0.2, size * 0.35);
      ctx.fillRect(x + size * 0.45, y - size * 0.1, size * 0.2, size * 0.35); 

      ctx.fillStyle = shellLight;
      ctx.fillRect(x - size * 0.15, y - size * 0.5, size * 0.3, size * 0.25); 

      ctx.fillStyle = inkDark;
      
      ctx.fillRect(x - size * 0.32, y - size * 0.22, size * 0.16, size * 0.06);
      ctx.fillRect(x - size * 0.26, y - size * 0.16, size * 0.1, size * 0.06);
      ctx.fillRect(x + size * 0.16, y - size * 0.16, size * 0.1, size * 0.06);
      ctx.fillRect(x + size * 0.16, y - size * 0.22, size * 0.16, size * 0.06);
      
      ctx.fillRect(x - size * 0.3, y - size * 0.12, size * 0.16, size * 0.14);
      ctx.fillRect(x + size * 0.14, y - size * 0.12, size * 0.16, size * 0.14);
      
      ctx.fillRect(x - size * 0.25, y + size * 0.15, size * 0.5, size * 0.08);
      ctx.fillRect(x - size * 0.3, y + size * 0.19, size * 0.08, size * 0.08);
      ctx.fillRect(x + size * 0.22, y + size * 0.19, size * 0.08, size * 0.08);

      const barW = cellW * 7;
      const barX = w / 2 - barW / 2;
      const barY = 6;
      ctx.fillStyle = bodyLight;
      ctx.fillRect(barX, barY, barW, 6);
      ctx.fillStyle = inkDark;
      ctx.fillRect(barX, barY, barW * (boss.hp / boss.maxHp), 6);

      bossBullets.forEach(b => {
        const bx = b.x * cellW;
        const by = b.y * cellH;
        ctx.fillStyle = inkDark;
        ctx.fillRect(bx - 3, by - 3, 6, 6);
      });
    } else {
      invaders.forEach(inv => {
        if (!inv.alive) return;
        const x = Math.floor(inv.x * cellW);
        const y = Math.floor(inv.y * cellH);
        const size = Math.ceil(Math.min(cellW, cellH) * 0.8);
        ctx.fillStyle = bodyMid;
        ctx.fillRect(x - size / 2, y - size / 2, size, size);
        ctx.fillStyle = inkDark;
        ctx.fillRect(x - size / 2, y - size / 2, size * 0.25, size * 0.25);
        ctx.fillRect(x + size / 4, y - size / 2, size * 0.25, size * 0.25);
      });
    }

    const px = Math.floor(player.x * cellW);
    const py = Math.floor(player.y * cellH);
    const isFlashing = performance.now() < invulnerableUntil && Math.floor(performance.now() / 100) % 2 === 0;
    const pw = Math.ceil(cellW * 1.5);
    const ph = Math.ceil(cellH * 0.8);
    ctx.fillStyle = isFlashing ? shellLight : inkDark;
    ctx.fillRect(px - pw / 2, py - ph * 0.3, pw, ph * 0.5); 
    ctx.fillRect(px - pw * 0.2, py - ph * 0.8, pw * 0.4, ph * 0.5); 
    ctx.fillRect(px - pw * 0.08, py - ph, pw * 0.16, ph * 0.3); 

    if (bullet) {
      const bx = Math.floor(bullet.x * cellW);
      const by = Math.floor(bullet.y * cellH);
      ctx.fillStyle = bodyLight;
      ctx.fillRect(bx - 1, by - cellH * 0.4, 2, cellH * 0.8);
    }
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
    title: "SPACE INVADERS",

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

      livesBar = document.createElement("div");
      livesBar.className = "game-lives";
      container.appendChild(livesBar);

      resetState();

      resizeObserver = new ResizeObserver(resizeCanvas);
      resizeObserver.observe(canvasWrap);
      resizeCanvas();

      lastFrameTime = 0;
      rafId = requestAnimationFrame(loop);
    },

    unmount() {
      cancelAnimationFrame(rafId);
      clearInterval(invaderTimer);
      clearInterval(bossFireTimer);
      if (resizeObserver) resizeObserver.disconnect();
      container.innerHTML = "";
    },

    onDpad(dir) {
      if (isGameOver || awaitingContinue || awaitingNextPhase) return;
      if (dir === "left" || dir === "right") {
        heldDirection = heldDirection === dir ? null : dir;
      }
    },

    onA() {
      if (awaitingContinue) {
        continueAfterVictory();
      } else if (awaitingNextPhase) {
        awaitingNextPhase = false;
        nextPhase();
      } else if (isGameOver) {
        resetState();
      } else {
        tryFire();
      }
    }
  };
}