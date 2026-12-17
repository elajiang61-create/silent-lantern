(function (global) {
  'use strict';

  const Geo = global.SilentLanternGeo;
  const AudioEngine = global.SilentLanternAudio;

  function computeGuardCone(state, g) {
    const rays = 36;
    const pts = [{ x: g.x, y: g.y }];
    const startA = g.angle - g.fov / 2;
    const step = g.fov / rays;
    for (let i = 0; i <= rays; i++) {
      const hit = Geo.castVisionRay(state, g.x, g.y, startA + i * step, g.range);
      pts.push({ x: hit.x, y: hit.y });
    }
    g.conePoly = pts;
  }

  function followPath(state, g, spd, dt, isChase) {
    if (!g.path || g.path.length === 0) return true;
    const node = g.path[0];
    const dx = node.x - g.x, dy = node.y - g.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 8) {
      g.path.shift();
      return g.path.length === 0;
    }
    const desiredAng = Math.atan2(dy, dx);
    g.angle += Geo.angleDiff(g.angle, desiredAng) * Math.min(1, dt * (isChase ? 11 : 7));
    const step = Math.min(dist, spd * dt);
    Geo.moveWithSlide(state, g, (dx / dist) * step, (dy / dist) * step, 12);

    g.stepTimer -= dt;
    if (g.stepTimer <= 0) {
      g.stepTimer = isChase ? 0.32 : 0.65;
      if (Math.hypot(g.x - state.player.x, g.y - state.player.y) < 280) {
        state.ripples.push({
          x: g.x, y: g.y, r: 5,
          maxR: isChase ? 58 : 34,
          alpha: isChase ? 0.65 : 0.32,
          color: isChase ? 'rgba(255, 84, 104, 0.7)' : 'rgba(245, 185, 66, 0.45)'
        });
      }
    }
    return false;
  }

  function updateGuard(state, g, dt, hooks) {
    const p = state.player;
    const dx = p.x - g.x, dy = p.y - g.y;
    const dist = Math.hypot(dx, dy);
    const angToPlayer = Math.atan2(dy, dx);
    const inFov = Math.abs(Geo.angleDiff(g.angle, angToPlayer)) <= g.fov / 2;

    let effRange = g.range;
    if (p.inShadow) effRange = 54;
    else if (p.inLitZone) effRange = g.range * 1.15;

    const canSeePlayer = dist <= effRange && inFov && Geo.hasLineOfSight(state, g.x, g.y, p.x, p.y);

    if (canSeePlayer) {
      const proximityFactor = 1.45 - Math.min(1, dist / Math.max(1, effRange)) * 0.75;
      const rate = (p.inLitZone ? 1.35 : 0.95) * proximityFactor;
      g.suspicion = Math.min(1, g.suspicion + rate * dt);
      g.investigatePos = { x: p.x, y: p.y };

      if (g.suspicion >= 1) {
        if (g.ai !== 'alert') {
          state.alertsTriggered++;
          AudioEngine.alert();
          hooks.emitNoise(g.x, g.y, 170, 'rgba(255, 84, 104, 0.85)', false);
          hooks.showToast('SPOTTED! Break line of sight or drop Smoke (F) to escape!', 2600);
        }
        g.ai = 'alert';
        g.alertTimer = 4.2;
      } else if (g.suspicion > 0.22 && g.ai === 'patrol') {
        g.ai = 'suspicious';
        g.searchTimer = 3.8;
        AudioEngine.suspicion();
      }
    } else {
      if (g.ai === 'alert') {
        g.alertTimer -= dt;
        if (g.alertTimer <= 0) {
          g.ai = 'search';
          g.searchTimer = 4.0;
          g.suspicion = 0.65;
        }
      } else if (g.ai === 'search' || g.ai === 'suspicious') {
        g.suspicion = Math.max(0, g.suspicion - 0.18 * dt);
      } else {
        g.suspicion = Math.max(0, g.suspicion - 0.35 * dt);
      }
    }

    if (g.type === 'sentinel') {
      if (canSeePlayer) {
        g.angle += Geo.angleDiff(g.angle, angToPlayer) * Math.min(1, dt * 5);
      } else {
        g.angle += g.sweepDir * g.sweepSpeed * dt;
        if (g.angle > g.sweepMax) { g.angle = g.sweepMax; g.sweepDir = -1; }
        if (g.angle < g.sweepMin) { g.angle = g.sweepMin; g.sweepDir = 1; }
      }
      if (g.ai === 'alert' && canSeePlayer) {
        for (const other of state.guards) {
          if (other !== g && other.type !== 'sentinel' && other.ai !== 'alert') {
            if (Math.hypot(other.x - g.x, other.y - g.y) < 320) {
              other.ai = 'suspicious';
              other.suspicion = Math.max(other.suspicion, 0.7);
              other.investigatePos = { x: p.x, y: p.y };
              other.path = Geo.findGridPath(state, other.x, other.y, p.x, p.y);
              other.searchTimer = 4.5;
            }
          }
        }
      }
    } else if (g.ai === 'alert') {
      const chaseSpeed = g.speed * 1.48;
      if (canSeePlayer) g.path = Geo.findGridPath(state, g.x, g.y, p.x, p.y);
      followPath(state, g, chaseSpeed, dt, true);
      if (Math.hypot(p.x - g.x, p.y - g.y) < 22) {
        hooks.finishLevel(false);
        return;
      }
    } else if (g.ai === 'suspicious' || g.ai === 'search') {
      if (g.path.length > 0) {
        followPath(state, g, g.speed * 1.08, dt, false);
      } else {
        g.searchTimer -= dt;
        g.angle += Math.sin(state.elapsed * 2.6 + g.id) * 1.4 * dt;
        if (g.searchTimer <= 0) {
          g.ai = 'patrol';
          g.suspicion = 0;
          const wp = g.waypoints[g.wpIndex];
          g.path = Geo.findGridPath(state, g.x, g.y, wp.x, wp.y);
        }
      }
    } else {
      if (g.pauseTimer > 0) {
        g.pauseTimer -= dt;
        g.angle += Math.sin(state.elapsed * 1.8 + g.id) * 0.55 * dt;
      } else {
        const target = g.waypoints[g.wpIndex];
        if (g.path.length === 0) g.path = Geo.findGridPath(state, g.x, g.y, target.x, target.y);
        const reached = followPath(state, g, g.speed, dt, false);
        if (reached && Math.hypot(g.x - target.x, g.y - target.y) < 14) {
          g.wpIndex = (g.wpIndex + 1) % g.waypoints.length;
          g.pauseTimer = g.pauseDur;
          g.path = [];
        }
      }
    }

    computeGuardCone(state, g);
  }

  global.SilentLanternAI = { computeGuardCone, updateGuard };
})(window);
