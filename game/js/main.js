(function (global) {
  'use strict';

  const { COLS, ROWS, TILE, WORLD_W, WORLD_H, LEVELS } = global.SilentLanternLevels;
  const AudioEngine = global.SilentLanternAudio;
  const Geo = global.SilentLanternGeo;
  const AI = global.SilentLanternAI;
  const Renderer = global.SilentLanternRenderer;

  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const stageEl = document.getElementById('stage');

  const levelSelect = document.getElementById('levelSelect');
  const statusPill = document.getElementById('statusPill');
  const relicCountEl = document.getElementById('relicCount');
  const timerTextEl = document.getElementById('timerText');
  const chimeCountEl = document.getElementById('chimeCount');
  const smokeCountEl = document.getElementById('smokeCount');
  const crouchBtn = document.getElementById('crouchBtn');
  const chimeBtn = document.getElementById('chimeBtn');
  const smokeBtn = document.getElementById('smokeBtn');
  const interactBtn = document.getElementById('interactBtn');
  const objectiveHintEl = document.getElementById('objectiveHint');
  const toastEl = document.getElementById('toast');

  const titleOverlay = document.getElementById('titleOverlay');
  const resultOverlay = document.getElementById('resultOverlay');
  const startBtn = document.getElementById('startBtn');
  const closeTitleBtn = document.getElementById('closeTitleBtn');
  const nextLevelBtn = document.getElementById('nextLevelBtn');
  const retryLevelBtn = document.getElementById('retryLevelBtn');
  const muteBtn = document.getElementById('muteBtn');
  const padBtn = document.getElementById('padBtn');
  const helpBtn = document.getElementById('helpBtn');
  const restartBtn = document.getElementById('restartBtn');
  const touchPad = document.getElementById('touchPad');

  let state = null;
  let rafId = null;
  let lastTs = 0;
  let toastTimer = null;

  const keys = Object.create(null);
  const dpadState = { up: false, down: false, left: false, right: false };
  const mouse = { x: WORLD_W / 2, y: WORLD_H / 2, inside: false };

  function showToast(msg, dur = 2400) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), dur);
  }

  function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function loadLevel(idx, keepPaused = false) {
    const def = LEVELS[idx] || LEVELS[0];
    const grid = def.map.map(row => row.split(''));
    const startPos = Geo.tileCenter(def.start.c, def.start.r);
    const exitPos = Geo.tileCenter(def.exit.c, def.exit.r);

    const guards = def.guards.map((g, i) => {
      const wp = g.waypoints.map(p => Geo.tileCenter(p.c, p.r));
      const p0 = wp[0];
      const p1 = wp[1] || p0;
      const initAngle = g.type === 'sentinel'
        ? (g.sweepMin + g.sweepMax) / 2
        : Math.atan2(p1.y - p0.y, p1.x - p0.x);
      return {
        id: i,
        type: g.type,
        x: p0.x, y: p0.y,
        angle: initAngle,
        speed: g.speed,
        fov: g.fov,
        range: g.range,
        waypoints: wp,
        wpIndex: wp.length > 1 ? 1 : 0,
        pauseDur: g.pause || 1.0,
        pauseTimer: 0,
        sweepMin: g.sweepMin || 0,
        sweepMax: g.sweepMax || Math.PI,
        sweepSpeed: g.sweepSpeed || 0.8,
        sweepDir: 1,
        ai: 'patrol',
        suspicion: 0,
        alertTimer: 0,
        searchTimer: 0,
        investigatePos: null,
        path: [],
        stepTimer: 0,
        conePoly: []
      };
    });

    state = {
      levelIdx: idx,
      def,
      grid,
      opaqueSegments: Geo.buildOpaqueSegments(grid),
      gatesOpen: def.switches.length === 0,
      mode: keepPaused ? 'title' : 'playing',
      elapsed: 0,
      alertsTriggered: 0,
      lampsSnuffed: 0,
      hasMoved: false,
      startPromptAlpha: 1.0,
      nearbyInteractable: null,
      clickGuardUntil: 0,
      titleDismissedOnce: !keepPaused,
      player: {
        x: startPos.x, y: startPos.y,
        r: 12,
        angle: -Math.PI / 2,
        crouching: false,
        sprinting: false,
        inShadow: false,
        inLitZone: false,
        chimes: def.chimes,
        smokes: def.smokes,
        stepTimer: 0,
        trail: []
      },
      exit: { x: exitPos.x, y: exitPos.y, unlocked: false },
      relics: def.relics.map(r => ({
        ...Geo.tileCenter(r.c, r.r),
        name: r.name,
        collected: false,
        bob: Math.random() * Math.PI * 2
      })),
      lanterns: def.lanterns.map(l => ({
        ...Geo.tileCenter(l.c, l.r),
        lit: l.lit,
        radius: 118
      })),
      switches: def.switches.map(s => ({
        ...Geo.tileCenter(s.c, s.r),
        activated: false,
        label: s.label
      })),
      guards,
      ripples: [],
      smokes: [],
      chimeProjectiles: [],
      ambientMotes: Array.from({ length: 34 }, () => ({
        x: Math.random() * WORLD_W,
        y: Math.random() * WORLD_H,
        r: 1 + Math.random() * 1.8,
        vx: (Math.random() - 0.5) * 8,
        vy: -4 - Math.random() * 8,
        alpha: 0.15 + Math.random() * 0.35
      }))
    };

    for (const g of state.guards) AI.computeGuardCone(state, g);

    levelSelect.value = String(idx);
    resultOverlay.classList.add('hidden');
    if (keepPaused) {
      titleOverlay.classList.remove('hidden');
      closeTitleBtn.style.display = 'none';
    } else {
      titleOverlay.classList.add('hidden');
      showToast(`${def.name} — ${def.subtitle}`, 3200);
    }
    syncHud();
  }

  function emitNoise(x, y, radius, color = 'rgba(130, 225, 255, 0.75)', alertGuards = true) {
    state.ripples.push({ x, y, r: 8, maxR: radius, alpha: 0.9, color });
    if (!alertGuards) return;
    for (const g of state.guards) {
      if (g.type === 'sentinel') continue;
      const hearBoost = g.type === 'inspector' ? 1.25 : 1.0;
      const d = Math.hypot(g.x - x, g.y - y);
      if (d <= radius * hearBoost && g.ai !== 'alert') {
        g.ai = 'suspicious';
        g.suspicion = Math.max(g.suspicion, 0.52);
        g.investigatePos = { x, y };
        g.path = Geo.findGridPath(state, g.x, g.y, x, y);
        g.searchTimer = 4.2;
        AudioEngine.suspicion();
      }
    }
  }

  function tossChime(tx, ty) {
    if (state.mode !== 'playing') return;
    const p = state.player;
    if (p.chimes <= 0) {
      showToast('No Brass Chimes remaining!');
      return;
    }
    const dx = tx - p.x, dy = ty - p.y;
    const dist = Math.min(240, Math.hypot(dx, dy));
    const ang = dist > 2 ? Math.atan2(dy, dx) : p.angle;
    const hit = Geo.castVisionRay(state, p.x, p.y, ang, Math.max(40, dist));
    const landDist = Math.max(16, hit.dist - 12);
    p.chimes--;
    state.chimeProjectiles.push({
      sx: p.x, sy: p.y,
      tx: p.x + Math.cos(ang) * landDist,
      ty: p.y + Math.sin(ang) * landDist,
      t: 0, dur: 0.28
    });
    syncHud();
  }

  function dropSmoke() {
    if (state.mode !== 'playing') return;
    const p = state.player;
    if (p.smokes <= 0) {
      showToast('No Smoke Vials remaining!');
      return;
    }
    p.smokes--;
    state.smokes.push({ x: p.x, y: p.y, r: 18, maxR: 78, life: 6.5, maxLife: 6.5 });
    AudioEngine.smoke();
    showToast('Smoke Vial deployed — vision blocked!', 1800);
    syncHud();
  }

  function findNearbyInteractable() {
    if (!state) return null;
    const p = state.player;
    for (const sw of state.switches) {
      if (!sw.activated && Math.hypot(p.x - sw.x, p.y - sw.y) < 52) {
        return { type: 'switch', target: sw, label: '[E] Flip Switch' };
      }
    }
    for (const l of state.lanterns) {
      if (l.lit && Math.hypot(p.x - l.x, p.y - l.y) < 58) {
        return { type: 'lantern', target: l, label: '[E] Snuff Lantern' };
      }
    }
    return null;
  }

  function enterGameFromTitle() {
    titleOverlay.classList.add('hidden');
    state.mode = 'playing';
    state.clickGuardUntil = performance.now() + 250;
    if (!state.titleDismissedOnce) {
      state.titleDismissedOnce = true;
      showToast(`${state.def.name} — ${state.def.subtitle}`, 3200);
    }
  }

  function interactNearby() {
    if (state.mode !== 'playing') return;
    const p = state.player;
    for (const sw of state.switches) {
      if (!sw.activated && Math.hypot(p.x - sw.x, p.y - sw.y) < 52) {
        sw.activated = true;
        state.gatesOpen = true;
        AudioEngine.switchClick();
        emitNoise(sw.x, sw.y, 120, 'rgba(56, 217, 192, 0.8)', true);
        showToast(`${sw.label} triggered — Chime Gate lowered!`, 2500);
        return;
      }
    }
    for (const l of state.lanterns) {
      if (l.lit && Math.hypot(p.x - l.x, p.y - l.y) < 58) {
        l.lit = false;
        state.lampsSnuffed++;
        AudioEngine.snuff();
        emitNoise(l.x, l.y, 95, 'rgba(245, 185, 66, 0.75)', true);
        showToast('Lantern snuffed — new shadow pocket created.', 1800);
        return;
      }
    }
    showToast('Move closer to a Lantern or Floor Switch to interact.', 1400);
  }

  function finishLevel(won) {
    state.mode = won ? 'won' : 'lost';
    const rTag = document.getElementById('resultTag');
    const rTitle = document.getElementById('resultTitle');
    const rDesc = document.getElementById('resultDesc');
    const rRank = document.getElementById('resultRank');

    document.getElementById('statTime').textContent = formatTime(state.elapsed);
    document.getElementById('statAlerts').textContent = String(state.alertsTriggered);
    document.getElementById('statSnuffed').textContent = String(state.lampsSnuffed);

    if (won) {
      AudioEngine.win();
      let rank = 'S';
      if (state.alertsTriggered >= 2) rank = 'B';
      else if (state.alertsTriggered === 1 || state.elapsed > 75) rank = 'A';
      rRank.textContent = rank;
      rRank.style.display = 'inline-flex';
      rTag.textContent = `${state.def.name} Cleared`;
      rTitle.innerHTML = rank === 'S' ? 'Unseen <span>Phantom</span>' : 'Heist <span>Complete</span>';
      rDesc.textContent = state.levelIdx === LEVELS.length - 1
        ? 'You conquered all four floors of the Moonlit Conservatory!'
        : (rank === 'S'
          ? 'Zero alerts triggered. The wardens never knew you were there.'
          : 'Relics secured and exit reached. Try again for a zero-alert S rank!');
      nextLevelBtn.style.display = state.levelIdx < LEVELS.length - 1 ? 'inline-block' : 'none';
    } else {
      AudioEngine.caught();
      rRank.style.display = 'none';
      rTag.textContent = 'Apprehended';
      rTitle.innerHTML = 'Caught in <span>Lanternlight</span>';
      rDesc.textContent = 'Tip: Drop a Smoke Vial (F) to break line of sight, or toss a Brass Chime (Q/Click) to pull guards away.';
      nextLevelBtn.style.display = 'none';
    }
    resultOverlay.classList.remove('hidden');
  }

  function syncHud(anyAlert = false, anySuspicious = false) {
    const p = state.player;
    const collected = state.relics.filter(r => r.collected).length;
    relicCountEl.textContent = `${collected}/${state.relics.length}`;
    timerTextEl.textContent = formatTime(state.elapsed);
    chimeCountEl.textContent = String(p.chimes);
    smokeCountEl.textContent = String(p.smokes);

    crouchBtn.classList.toggle('active', p.crouching);
    chimeBtn.classList.toggle('disabled', p.chimes <= 0);
    smokeBtn.classList.toggle('disabled', p.smokes <= 0);
    interactBtn.classList.toggle('active', Boolean(state.nearbyInteractable));

    statusPill.className = 'pill';
    if (anyAlert) {
      statusPill.classList.add('status-alert');
      statusPill.textContent = 'HUNTED!';
    } else if (anySuspicious) {
      statusPill.classList.add('status-caution');
      statusPill.textContent = 'SUSPICIOUS';
    } else if (p.inShadow) {
      statusPill.classList.add('status-hidden');
      statusPill.textContent = 'HIDDEN';
    } else if (p.inLitZone) {
      statusPill.classList.add('status-caution');
      statusPill.textContent = 'EXPOSED';
    } else {
      statusPill.textContent = 'DIM LIGHT';
    }

    objectiveHintEl.textContent = state.exit.unlocked
      ? 'Exit Gate unlocked! Slip out through the glowing emerald archway.'
      : `Steal ${state.relics.length - collected} more Relic${state.relics.length - collected > 1 ? 's' : ''} to unlock the Moonlit Exit Gate.`;
  }

  function update(dt, nowMs) {
    for (const m of state.ambientMotes) {
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.y < 0) { m.y = WORLD_H; m.x = Math.random() * WORLD_W; }
      if (m.x < 0) m.x = WORLD_W;
      if (m.x > WORLD_W) m.x = 0;
    }

    if (state.mode !== 'playing') {
      for (const g of state.guards) {
        if (g.type === 'sentinel') {
          g.angle += g.sweepDir * g.sweepSpeed * dt * 0.6;
          if (g.angle > g.sweepMax) { g.angle = g.sweepMax; g.sweepDir = -1; }
          if (g.angle < g.sweepMin) { g.angle = g.sweepMin; g.sweepDir = 1; }
        }
        AI.computeGuardCone(state, g);
      }
      return;
    }

    state.elapsed += dt;
    const p = state.player;

    let ix = 0, iy = 0;
    if (keys['KeyW'] || keys['ArrowUp'] || dpadState.up) iy -= 1;
    if (keys['KeyS'] || keys['ArrowDown'] || dpadState.down) iy += 1;
    if (keys['KeyA'] || keys['ArrowLeft'] || dpadState.left) ix -= 1;
    if (keys['KeyD'] || keys['ArrowRight'] || dpadState.right) ix += 1;
    const moving = ix !== 0 || iy !== 0;

    p.sprinting = Boolean((keys['ShiftLeft'] || keys['ShiftRight']) && moving && !p.crouching);
    const speed = p.crouching ? 88 : (p.sprinting ? 215 : 145);

    if (moving) {
      state.hasMoved = true;
      const len = Math.hypot(ix, iy);
      ix /= len; iy /= len;
      Geo.moveWithSlide(state, p, ix * speed * dt, iy * speed * dt, p.r);
      p.angle = Math.atan2(iy, ix);

      p.stepTimer -= dt;
      const stepInterval = p.sprinting ? 0.24 : (p.crouching ? 0.55 : 0.38);
      if (p.stepTimer <= 0) {
        p.stepTimer = stepInterval;
        AudioEngine.step(p.crouching);
        if (p.sprinting) {
          emitNoise(p.x, p.y, 155, 'rgba(255, 196, 100, 0.72)', true);
        } else if (!p.crouching) {
          emitNoise(p.x, p.y, 58, 'rgba(130, 210, 255, 0.45)', false);
        }
        p.trail.push({ x: p.x, y: p.y, alpha: 0.45 });
      }
    }

    const pc = Math.floor(p.x / TILE), pr = Math.floor(p.y / TILE);
    const onFern = (pr >= 0 && pr < ROWS && pc >= 0 && pc < COLS && state.grid[pr][pc] === 'F');
    let insideSmoke = false;
    for (const sm of state.smokes) {
      if (Math.hypot(p.x - sm.x, p.y - sm.y) < sm.r) { insideSmoke = true; break; }
    }
    let litByLantern = false;
    for (const l of state.lanterns) {
      if (l.lit && Math.hypot(p.x - l.x, p.y - l.y) < l.radius) { litByLantern = true; break; }
    }
    p.inLitZone = litByLantern && !insideSmoke;
    p.inShadow = insideSmoke || (onFern && (p.crouching || !moving)) || (!litByLantern && p.crouching);
    state.nearbyInteractable = findNearbyInteractable();

    if (state.startPromptAlpha > 0) {
      if (state.hasMoved) {
        state.startPromptAlpha = Math.max(0, state.startPromptAlpha - dt * 2.8);
      } else if (state.elapsed > 5.0) {
        state.startPromptAlpha = Math.max(0, state.startPromptAlpha - dt * 0.9);
      }
    }

    for (let i = p.trail.length - 1; i >= 0; i--) {
      p.trail[i].alpha -= dt * 0.65;
      if (p.trail[i].alpha <= 0) p.trail.splice(i, 1);
    }

    for (let i = state.chimeProjectiles.length - 1; i >= 0; i--) {
      const cp = state.chimeProjectiles[i];
      cp.t += dt;
      if (cp.t >= cp.dur) {
        AudioEngine.chime();
        emitNoise(cp.tx, cp.ty, 225, 'rgba(245, 185, 66, 0.92)', true);
        state.chimeProjectiles.splice(i, 1);
      }
    }

    for (let i = state.smokes.length - 1; i >= 0; i--) {
      const sm = state.smokes[i];
      sm.life -= dt;
      sm.r += (sm.maxR - sm.r) * Math.min(1, dt * 6);
      if (sm.life <= 0) state.smokes.splice(i, 1);
    }

    for (let i = state.ripples.length - 1; i >= 0; i--) {
      const rp = state.ripples[i];
      rp.r += (rp.maxR - rp.r) * Math.min(1, dt * 4.5) + 45 * dt;
      rp.alpha -= dt * 0.95;
      if (rp.alpha <= 0 || rp.r >= rp.maxR) state.ripples.splice(i, 1);
    }

    let collectedCount = 0;
    for (const rel of state.relics) {
      rel.bob += dt * 3;
      if (!rel.collected && Math.hypot(p.x - rel.x, p.y - rel.y) < 26) {
        rel.collected = true;
        AudioEngine.relic();
        showToast(`Relic stolen: ${rel.name}!`, 2200);
      }
      if (rel.collected) collectedCount++;
    }
    if (!state.exit.unlocked && collectedCount === state.relics.length) {
      state.exit.unlocked = true;
      showToast('All relics secured! Slip through the Moonlit Exit Gate.', 3000);
    }

    if (state.exit.unlocked && Math.hypot(p.x - state.exit.x, p.y - state.exit.y) < 28) {
      finishLevel(true);
      return;
    }

    let anyAlert = false;
    let anySuspicious = false;
    const hooks = { emitNoise, showToast, finishLevel };
    for (const g of state.guards) {
      AI.updateGuard(state, g, dt, hooks);
      if (g.ai === 'alert') anyAlert = true;
      else if (g.ai === 'suspicious' || g.ai === 'search') anySuspicious = true;
    }
    if (anyAlert) AudioEngine.heartbeat(nowMs);

    syncHud(anyAlert, anySuspicious);
  }

  function resizeCanvas() {
    const rect = stageEl.getBoundingClientRect();
    const availW = Math.max(280, rect.width - 16);
    const availH = Math.max(180, rect.height - 16);
    const scale = Math.min(availW / WORLD_W, availH / WORLD_H);
    const cssW = Math.floor(WORLD_W * scale);
    const cssH = Math.floor(WORLD_H * scale);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;
    canvas.width = Math.floor(WORLD_W * dpr);
    canvas.height = Math.floor(WORLD_H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (state) Renderer.renderWorld(ctx, state, mouse);
  }

  function loop(ts) {
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    update(dt, ts);
    Renderer.renderWorld(ctx, state, mouse);
    rafId = requestAnimationFrame(loop);
  }

  function getCanvasCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * WORLD_W,
      y: ((clientY - rect.top) / rect.height) * WORLD_H
    };
  }

  window.addEventListener('keydown', e => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    keys[e.code] = true;
    if (state.mode === 'title') {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        enterGameFromTitle();
      }
      return;
    }
    if (state.mode !== 'playing') {
      if (e.code === 'KeyR' && (state.mode === 'won' || state.mode === 'lost')) loadLevel(state.levelIdx, false);
      return;
    }
    if (e.code === 'KeyC' || e.code === 'Space') { state.player.crouching = !state.player.crouching; syncHud(); }
    else if (e.code === 'KeyQ') tossChime(mouse.x, mouse.y);
    else if (e.code === 'KeyF') dropSmoke();
    else if (e.code === 'KeyE') interactNearby();
    else if (e.code === 'KeyR') loadLevel(state.levelIdx, false);
  });

  window.addEventListener('keyup', e => { keys[e.code] = false; });

  canvas.addEventListener('mousemove', e => {
    const pt = getCanvasCoords(e.clientX, e.clientY);
    mouse.x = pt.x; mouse.y = pt.y; mouse.inside = true;
  });
  canvas.addEventListener('mouseleave', () => { mouse.inside = false; });
  canvas.addEventListener('mousedown', e => {
    if (e.button !== 0) return;
    if (state.mode !== 'playing') return;
    if (performance.now() < state.clickGuardUntil) return;
    const pt = getCanvasCoords(e.clientX, e.clientY);
    mouse.x = pt.x; mouse.y = pt.y;
    if (Math.hypot(pt.x - state.player.x, pt.y - state.player.y) < 24) return;
    tossChime(pt.x, pt.y);
  });

  levelSelect.addEventListener('change', () => { loadLevel(Number(levelSelect.value), false); levelSelect.blur(); });
  startBtn.addEventListener('click', () => enterGameFromTitle());
  closeTitleBtn.addEventListener('click', () => enterGameFromTitle());
  helpBtn.addEventListener('click', () => {
    if (state.mode === 'playing') {
      state.mode = 'title';
      closeTitleBtn.style.display = 'inline-block';
      titleOverlay.classList.remove('hidden');
    } else if (state.mode === 'title') {
      titleOverlay.classList.add('hidden');
      state.mode = 'playing';
    }
  });
  restartBtn.addEventListener('click', () => loadLevel(state.levelIdx, false));
  retryLevelBtn.addEventListener('click', () => loadLevel(state.levelIdx, false));
  nextLevelBtn.addEventListener('click', () => loadLevel(Math.min(LEVELS.length - 1, state.levelIdx + 1), false));
  muteBtn.addEventListener('click', () => {
    const m = AudioEngine.toggleMute();
    muteBtn.textContent = m ? 'Sound: OFF' : 'Sound: ON';
    muteBtn.classList.toggle('active', !m);
  });
  padBtn.addEventListener('click', () => {
    const vis = touchPad.classList.toggle('visible');
    padBtn.classList.toggle('active', vis);
  });
  crouchBtn.addEventListener('click', () => { if (state.mode === 'playing') { state.player.crouching = !state.player.crouching; syncHud(); } });
  chimeBtn.addEventListener('click', () => {
    if (state.mode !== 'playing') return;
    const p = state.player;
    tossChime(p.x + Math.cos(p.angle) * 160, p.y + Math.sin(p.angle) * 160);
  });
  smokeBtn.addEventListener('click', () => dropSmoke());
  interactBtn.addEventListener('click', () => interactNearby());

  touchPad.querySelectorAll('.dpad-btn').forEach(btn => {
    const dir = btn.dataset.dir;
    const press = e => {
      e.preventDefault();
      if (dir === 'crouch') {
        if (state.mode === 'playing') { state.player.crouching = !state.player.crouching; syncHud(); }
      } else dpadState[dir] = true;
    };
    const release = e => { e.preventDefault(); if (dir !== 'crouch') dpadState[dir] = false; };
    btn.addEventListener('pointerdown', press);
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointerleave', release);
    btn.addEventListener('pointercancel', release);
  });

  window.addEventListener('resize', resizeCanvas);
  window.addEventListener('load', () => {
    loadLevel(0, true);
    resizeCanvas();
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(loop);
  });

})(window);
