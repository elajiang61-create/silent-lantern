(function (global) {
  'use strict';

  const { COLS, ROWS, TILE } = global.SilentLanternLevels;

  function tileCenter(c, r) {
    return { x: c * TILE + TILE / 2, y: r * TILE + TILE / 2 };
  }

  function buildOpaqueSegments(grid) {
    const segs = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const ch = grid[r][c];
        if (ch === '#' || ch === 'P') {
          const x = c * TILE, y = r * TILE;
          const pad = ch === 'P' ? 4 : 0;
          const x1 = x + pad, y1 = y + pad, x2 = x + TILE - pad, y2 = y + TILE - pad;
          segs.push([x1, y1, x2, y1], [x2, y1, x2, y2], [x2, y2, x1, y2], [x1, y2, x1, y1]);
        }
      }
    }
    return segs;
  }

  function isSolidTile(state, c, r) {
    if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return true;
    const ch = state.grid[r][c];
    if (ch === '#' || ch === 'P' || ch === 'G') return true;
    if (ch === 'D' && !state.gatesOpen) return true;
    return false;
  }

  function circleHitsSolid(state, x, y, rad) {
    const minC = Math.floor((x - rad) / TILE);
    const maxC = Math.floor((x + rad) / TILE);
    const minR = Math.floor((y - rad) / TILE);
    const maxR = Math.floor((y + rad) / TILE);
    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        if (!isSolidTile(state, c, r)) continue;
        const rx = c * TILE, ry = r * TILE;
        const nearX = Math.max(rx, Math.min(x, rx + TILE));
        const nearY = Math.max(ry, Math.min(y, ry + TILE));
        const dx = x - nearX, dy = y - nearY;
        if (dx * dx + dy * dy < rad * rad) return true;
      }
    }
    return false;
  }

  function moveWithSlide(state, ent, dx, dy, rad) {
    const nx = ent.x + dx;
    if (!circleHitsSolid(state, nx, ent.y, rad)) ent.x = nx;
    const ny = ent.y + dy;
    if (!circleHitsSolid(state, ent.x, ny, rad)) ent.y = ny;
  }

  function raySegDist(ox, oy, dx, dy, x1, y1, x2, y2) {
    const sx = x2 - x1, sy = y2 - y1;
    const denom = dx * sy - dy * sx;
    if (Math.abs(denom) < 1e-7) return null;
    const qpx = x1 - ox, qpy = y1 - oy;
    const t = (qpx * sy - qpy * sx) / denom;
    const u = (qpx * dy - qpy * dx) / denom;
    if (t >= 0 && u >= 0 && u <= 1) return t;
    return null;
  }

  function rayCircleDist(ox, oy, dx, dy, cx, cy, r) {
    const fx = ox - cx, fy = oy - cy;
    const b = 2 * (fx * dx + fy * dy);
    const c = fx * fx + fy * fy - r * r;
    const disc = b * b - 4 * c;
    if (disc < 0) return null;
    const t = (-b - Math.sqrt(disc)) / 2;
    return t >= 0 ? t : null;
  }

  function castVisionRay(state, ox, oy, angle, maxDist) {
    const dx = Math.cos(angle), dy = Math.sin(angle);
    let best = maxDist;
    const segs = state.opaqueSegments;
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      const t = raySegDist(ox, oy, dx, dy, s[0], s[1], s[2], s[3]);
      if (t !== null && t < best) best = t;
    }
    for (let i = 0; i < state.smokes.length; i++) {
      const sm = state.smokes[i];
      const t = rayCircleDist(ox, oy, dx, dy, sm.x, sm.y, sm.r * 0.85);
      if (t !== null && t < best) best = t;
    }
    return { x: ox + dx * best, y: oy + dy * best, dist: best };
  }

  function hasLineOfSight(state, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) return true;
    const hit = castVisionRay(state, x1, y1, Math.atan2(dy, dx), dist);
    return hit.dist >= dist - 4;
  }

  function findGridPath(state, sx, sy, tx, ty) {
    const sc = Math.max(0, Math.min(COLS - 1, Math.floor(sx / TILE)));
    const sr = Math.max(0, Math.min(ROWS - 1, Math.floor(sy / TILE)));
    const tc = Math.max(0, Math.min(COLS - 1, Math.floor(tx / TILE)));
    const tr = Math.max(0, Math.min(ROWS - 1, Math.floor(ty / TILE)));
    if (sc === tc && sr === tr) return [{ x: tx, y: ty }];
    const visited = new Uint8Array(COLS * ROWS);
    const parent = new Int16Array(COLS * ROWS).fill(-1);
    const queue = [sr * COLS + sc];
    visited[sr * COLS + sc] = 1;
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    let found = false;
    while (queue.length) {
      const cur = queue.shift();
      const cc = cur % COLS, cr = (cur - cc) / COLS;
      if (cc === tc && cr === tr) { found = true; break; }
      for (const [dc, dr] of dirs) {
        const nc = cc + dc, nr = cr + dr;
        if (nc < 0 || nr < 0 || nc >= COLS || nr >= ROWS) continue;
        const ni = nr * COLS + nc;
        if (visited[ni] || isSolidTile(state, nc, nr)) continue;
        visited[ni] = 1;
        parent[ni] = cur;
        queue.push(ni);
      }
    }
    if (!found) return [{ x: tx, y: ty }];
    const pts = [];
    let cur = tr * COLS + tc;
    while (cur !== -1 && cur !== sr * COLS + sc) {
      const cc = cur % COLS, cr = (cur - cc) / COLS;
      pts.push(tileCenter(cc, cr));
      cur = parent[cur];
    }
    pts.reverse();
    return pts;
  }

  function angleDiff(a, b) {
    let d = b - a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  global.SilentLanternGeo = {
    tileCenter,
    buildOpaqueSegments,
    isSolidTile,
    moveWithSlide,
    castVisionRay,
    hasLineOfSight,
    findGridPath,
    angleDiff
  };
})(window);
