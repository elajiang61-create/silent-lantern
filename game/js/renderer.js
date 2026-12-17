(function (global) {
  'use strict';

  const { COLS, ROWS, TILE, WORLD_W, WORLD_H } = global.SilentLanternLevels;

  function drawFloatingPill(ctx, cx, cy, text, accentColor, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.font = '700 11px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    const padX = 9;
    const h = 22;
    const w = Math.ceil(ctx.measureText(text).width) + padX * 2;
    const x = Math.max(8, Math.min(WORLD_W - w - 8, cx - w / 2));
    const y = Math.max(8, cy - h / 2);

    ctx.fillStyle = 'rgba(11, 16, 27, 0.9)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 999);
    ctx.fill();
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.fillStyle = '#e8eef7';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + w / 2, y + h / 2 + 0.5);
    ctx.restore();
  }

  function renderWorld(ctx, state, mouse) {
    ctx.save();
    ctx.clearRect(0, 0, WORLD_W, WORLD_H);

    // 1. Stone Floor & Carpet Runners
    ctx.fillStyle = '#0e1626';
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const ch = state.grid[r][c];
        const x = c * TILE, y = r * TILE;
        ctx.fillStyle = (r + c) % 2 === 0 ? '#121c30' : '#10192b';
        ctx.fillRect(x, y, TILE, TILE);
        ctx.strokeStyle = 'rgba(120, 155, 200, 0.05)';
        ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);

        if (ch === 'C') {
          ctx.fillStyle = '#1f2342';
          ctx.fillRect(x + 4, y, TILE - 8, TILE);
          ctx.fillStyle = 'rgba(245, 185, 66, 0.25)';
          ctx.fillRect(x + 6, y, 2, TILE);
          ctx.fillRect(x + TILE - 8, y, 2, TILE);
        }
      }
    }

    // Diagonal moonlight window shafts
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const shaftGrad = ctx.createLinearGradient(0, 0, WORLD_W, WORLD_H);
    shaftGrad.addColorStop(0, 'rgba(100, 175, 255, 0.06)');
    shaftGrad.addColorStop(0.5, 'rgba(80, 145, 230, 0.02)');
    shaftGrad.addColorStop(1, 'rgba(100, 175, 255, 0.05)');
    ctx.fillStyle = shaftGrad;
    for (let i = -1; i < 5; i++) {
      ctx.beginPath();
      const bx = i * 240 + 60;
      ctx.moveTo(bx, 0); ctx.lineTo(bx + 90, 0);
      ctx.lineTo(bx - 90, WORLD_H); ctx.lineTo(bx - 180, WORLD_H);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();

    // 2. Warm Lantern Pools
    for (const l of state.lanterns) {
      if (l.lit) {
        const g = ctx.createRadialGradient(l.x, l.y, 4, l.x, l.y, l.radius);
        g.addColorStop(0, 'rgba(255, 200, 92, 0.28)');
        g.addColorStop(0.55, 'rgba(245, 165, 55, 0.11)');
        g.addColorStop(1, 'rgba(245, 165, 55, 0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(l.x, l.y, l.radius, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.strokeStyle = 'rgba(56, 217, 192, 0.16)';
        ctx.setLineDash([4, 5]);
        ctx.beginPath(); ctx.arc(l.x, l.y, 56, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // 3. Emerald Fern Shadow Alcoves
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (state.grid[r][c] !== 'F') continue;
        const x = c * TILE + TILE / 2, y = r * TILE + TILE / 2;
        ctx.fillStyle = 'rgba(8, 28, 30, 0.72)';
        ctx.beginPath(); ctx.arc(x, y, 20, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(56, 217, 192, 0.32)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = '#1f7a68';
        for (let a = 0; a < 6; a++) {
          const ang = a * (Math.PI / 3) + 0.3;
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(ang);
          ctx.beginPath();
          ctx.ellipse(9, 0, 8, 3.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.fillStyle = '#38d9c0';
        ctx.beginPath(); ctx.arc(x, y, 2.8, 0, Math.PI * 2); ctx.fill();
      }
    }

    // 4. Floor Switches
    for (const sw of state.switches) {
      ctx.fillStyle = sw.activated ? 'rgba(56, 217, 192, 0.22)' : 'rgba(245, 185, 66, 0.22)';
      ctx.beginPath(); ctx.arc(sw.x, sw.y, 16, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = sw.activated ? '#38d9c0' : '#f5b942';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = sw.activated ? '#38d9c0' : '#f5b942';
      ctx.fillRect(sw.x - 5, sw.y - 5, 10, 10);
    }

    // 5. Raycasted Guard Vision Cones
    for (const g of state.guards) {
      if (!g.conePoly || g.conePoly.length < 3) continue;
      const grad = ctx.createRadialGradient(g.x, g.y, 10, g.x, g.y, g.range);
      if (g.ai === 'alert') {
        grad.addColorStop(0, 'rgba(255, 72, 96, 0.48)');
        grad.addColorStop(1, 'rgba(255, 72, 96, 0.05)');
      } else if (g.ai === 'suspicious' || g.ai === 'search') {
        grad.addColorStop(0, 'rgba(255, 152, 56, 0.44)');
        grad.addColorStop(1, 'rgba(255, 152, 56, 0.05)');
      } else if (g.type === 'sentinel') {
        grad.addColorStop(0, 'rgba(92, 225, 230, 0.36)');
        grad.addColorStop(1, 'rgba(92, 225, 230, 0.04)');
      } else {
        grad.addColorStop(0, 'rgba(248, 196, 86, 0.36)');
        grad.addColorStop(1, 'rgba(248, 196, 86, 0.04)');
      }

      ctx.beginPath();
      ctx.moveTo(g.conePoly[0].x, g.conePoly[0].y);
      for (let i = 1; i < g.conePoly.length; i++) ctx.lineTo(g.conePoly[i].x, g.conePoly[i].y);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = g.ai === 'alert'
        ? 'rgba(255, 96, 114, 0.55)'
        : (g.ai === 'suspicious' || g.ai === 'search' ? 'rgba(255, 168, 76, 0.5)' : 'rgba(248, 196, 86, 0.25)');
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // 6. Architectural Cover
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const ch = state.grid[r][c];
        const x = c * TILE, y = r * TILE;
        if (ch === '#') {
          ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
          ctx.fillRect(x + 3, y + 5, TILE, TILE);
          ctx.fillStyle = '#22314d';
          ctx.fillRect(x, y, TILE, TILE);
          ctx.fillStyle = '#2e4163';
          ctx.fillRect(x + 2, y + 2, TILE - 4, TILE - 6);
          ctx.strokeStyle = 'rgba(160, 195, 238, 0.16)';
          ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
        } else if (ch === 'P') {
          ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
          ctx.fillRect(x + 6, y + 8, TILE - 8, TILE - 8);
          ctx.fillStyle = '#33486e';
          ctx.fillRect(x + 4, y + 4, TILE - 8, TILE - 8);
          ctx.strokeStyle = '#6d8cb8';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x + 6.5, y + 6.5, TILE - 13, TILE - 13);
        } else if (ch === 'G') {
          ctx.fillStyle = 'rgba(120, 210, 255, 0.16)';
          ctx.fillRect(x + 4, y + 4, TILE - 8, TILE - 8);
          ctx.strokeStyle = 'rgba(155, 228, 255, 0.6)';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x + 4.5, y + 4.5, TILE - 9, TILE - 9);
          ctx.beginPath();
          ctx.moveTo(x + 8, y + TILE - 10);
          ctx.lineTo(x + TILE - 10, y + 8);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
          ctx.stroke();
        } else if (ch === 'D' && !state.gatesOpen) {
          ctx.fillStyle = 'rgba(255, 84, 104, 0.18)';
          ctx.fillRect(x, y + 12, TILE, 16);
          ctx.strokeStyle = '#ff5468';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(x, y + 20); ctx.lineTo(x + TILE, y + 20);
          ctx.stroke();
        }
      }
    }

    // 7. Lantern Fixtures
    for (const l of state.lanterns) {
      ctx.fillStyle = l.lit ? '#ffd166' : '#3a4a63';
      ctx.beginPath(); ctx.arc(l.x, l.y, 6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = l.lit ? '#fff3c4' : '#647896';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // 8. Exit Archway
    const ex = state.exit;
    const pulse = 0.5 + 0.5 * Math.sin(state.elapsed * 4.2);
    ctx.save();
    ctx.translate(ex.x, ex.y);
    ctx.fillStyle = ex.unlocked ? `rgba(56, 217, 192, ${0.22 + pulse * 0.18})` : 'rgba(148, 163, 184, 0.14)';
    ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = ex.unlocked ? '#38d9c0' : '#7387a6';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = ex.unlocked ? '#eafffb' : '#94a3b8';
    ctx.font = '700 9.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('EXIT', 0, 3.5);
    ctx.restore();

    // 9. Relics
    for (const rel of state.relics) {
      if (rel.collected) continue;
      const by = Math.sin(rel.bob) * 3;
      const rg = ctx.createRadialGradient(rel.x, rel.y, 2, rel.x, rel.y, 24);
      rg.addColorStop(0, 'rgba(255, 214, 102, 0.65)');
      rg.addColorStop(1, 'rgba(255, 214, 102, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.arc(rel.x, rel.y, 24, 0, Math.PI * 2); ctx.fill();

      ctx.save();
      ctx.translate(rel.x, rel.y + by);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(-7, -7, 14, 14);
      ctx.strokeStyle = '#fff8dc';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(-7, -7, 14, 14);
      ctx.restore();
    }

    // 10. Sound Ripples & Player Footstep Trail
    for (const tr of state.player.trail) {
      ctx.fillStyle = `rgba(56, 217, 192, ${tr.alpha * 0.45})`;
      ctx.beginPath(); ctx.arc(tr.x, tr.y, 3.2, 0, Math.PI * 2); ctx.fill();
    }
    for (const rp of state.ripples) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, rp.alpha);
      ctx.strokeStyle = rp.color;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    // 11. Chime Projectiles
    for (const cp of state.chimeProjectiles) {
      const k = Math.min(1, cp.t / cp.dur);
      const x = cp.sx + (cp.tx - cp.sx) * k;
      const y = cp.sy + (cp.ty - cp.sy) * k - Math.sin(k * Math.PI) * 28;
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(x, y, 4.5, 0, Math.PI * 2); ctx.fill();
    }

    // 12. Player
    const p = state.player;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.strokeStyle = p.inShadow ? 'rgba(56, 217, 192, 0.78)' : (p.inLitZone ? 'rgba(245, 185, 66, 0.72)' : 'rgba(148, 179, 214, 0.35)');
    ctx.lineWidth = p.inShadow ? 2.2 : 1.4;
    ctx.beginPath(); ctx.arc(0, 0, p.crouching ? 14 : 16, 0, Math.PI * 2); ctx.stroke();

    ctx.rotate(p.angle);
    ctx.fillStyle = p.inShadow ? '#153b47' : '#1e3a5f';
    ctx.beginPath(); ctx.arc(0, 0, p.crouching ? 10.5 : 12, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#38d9c0';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#7bf5e3';
    ctx.beginPath();
    ctx.moveTo(10, 0); ctx.lineTo(2, -4.5); ctx.lineTo(2, 4.5);
    ctx.closePath(); ctx.fill();
    ctx.restore();

    // 13. Guards
    for (const g of state.guards) {
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.rotate(g.angle);

      if (g.type === 'sentinel') {
        ctx.fillStyle = '#3c4d66';
        ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#67e8f9';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#f5b942';
        ctx.fillRect(4, -4, 12, 8);
      } else {
        ctx.fillStyle = g.type === 'inspector' ? '#4a2335' : '#2a374f';
        ctx.beginPath(); ctx.ellipse(-1, 0, 11, 14, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = g.ai === 'alert' ? '#ff5468' : '#f5b942';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = g.ai === 'alert' ? '#ff6b7d' : '#ffd166';
        ctx.beginPath(); ctx.arc(12, 6, 4.2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();

      if (g.suspicion > 0.05 || g.ai === 'alert' || g.ai === 'search') {
        const bx = g.x, by = g.y - 24;
        ctx.fillStyle = 'rgba(11, 16, 27, 0.85)';
        ctx.fillRect(bx - 16, by - 5, 32, 6);
        ctx.fillStyle = g.ai === 'alert' ? '#ff5468' : '#f5b942';
        ctx.fillRect(bx - 15, by - 4, 30 * Math.min(1, g.suspicion), 4);
        ctx.font = '800 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = g.ai === 'alert' ? '#ff5468' : '#ffd166';
        ctx.fillText(g.ai === 'alert' ? '!' : '?', bx, by - 8);
      }
    }

    // 14. Smoke Clouds
    for (const sm of state.smokes) {
      const a = Math.min(0.82, (sm.life / sm.maxLife) * 1.4);
      const sg = ctx.createRadialGradient(sm.x, sm.y, 8, sm.x, sm.y, sm.r);
      sg.addColorStop(0, `rgba(175, 205, 228, ${a})`);
      sg.addColorStop(0.65, `rgba(110, 142, 170, ${a * 0.72})`);
      sg.addColorStop(1, 'rgba(70, 95, 125, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.arc(sm.x, sm.y, sm.r, 0, Math.PI * 2); ctx.fill();
    }

    // 15. Ambient Floating Dust Motes
    for (const m of state.ambientMotes) {
      ctx.fillStyle = `rgba(210, 232, 255, ${m.alpha})`;
      ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2); ctx.fill();
    }

    // 15b. Nearby Interactable [E] Highlight & Floating Label
    if (state.mode === 'playing' && state.nearbyInteractable) {
      const nb = state.nearbyInteractable;
      const t = nb.target;
      const pulseR = 20 + Math.sin(state.elapsed * 5.2) * 3.5;
      const accent = nb.type === 'switch' ? '#38d9c0' : '#f5b942';
      ctx.save();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.8;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(t.x, t.y, pulseR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      drawFloatingPill(ctx, t.x, t.y - 32, nb.label, accent, 0.96);
    }

    // 15c. Start-of-Level Player Locator Ring & Floating Tag
    if (state.mode === 'playing' && state.startPromptAlpha > 0.02) {
      const a = state.startPromptAlpha;
      const wave = (state.elapsed * 1.4) % 1;
      const ringR = 16 + wave * 28;
      ctx.save();
      ctx.strokeStyle = `rgba(56, 217, 192, ${(1 - wave) * 0.78 * a})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, ringR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      drawFloatingPill(ctx, p.x, p.y - 32, 'YOU · WASD to Move', 'rgba(56, 217, 192, 0.85)', a);
    }

    // 16. Aim Reticle
    if (state.mode === 'playing' && mouse.inside && state.player.chimes > 0) {
      ctx.strokeStyle = 'rgba(245, 185, 66, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(mouse.x, mouse.y, 9, 0, Math.PI * 2); ctx.stroke();
    }

    ctx.restore();
  }

  global.SilentLanternRenderer = { renderWorld };
})(window);
