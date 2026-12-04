// =====================================================================
//  collide.js: collision helpers for carts
// ---------------------------------------------------------------------
//  Almost every game needs the same three things, and they're fiddly
//  to get right, so the console has them built in:
//
//    solid(x, y)         is there a wall tile at this pixel?
//    overlap(a, b)       are these two things touching?
//    move(obj, dx, dy)   move something, stopping right at walls
//
//  "Things" are objects with x and y (their top-left corner) and,
//  if they aren't 8×8, w and h. A wall is any tile of the current map,
//  on any layer, that has flag 0 switched on in the ART tab.
//  collidelayers(1, 2) limits the check to just those layers (so a
//  far-away parallax background never blocks the player).
// =====================================================================

export function collisionApi(gfx) {
  const size = (o) => [o.w ?? 8, o.h ?? 8];

  /** Is there a solid tile (flag 0) under pixel (x, y) on any collision layer? */
  function solid(x, y) {
    const tx = Math.floor(x / 8), ty = Math.floor(y / 8);
    for (const l of gfx.collideLayers) if (gfx.fget(gfx.mget(tx, ty, l), 0)) return true;
    return false;
  }

  /** Does any collision layer have a tile with this flag at pixel (x, y)? For ladders, water, doors... */
  function flagat(x, y, bit) {
    const tx = Math.floor(x / 8), ty = Math.floor(y / 8);
    for (const l of gfx.collideLayers) if (gfx.fget(gfx.mget(tx, ty, l), bit)) return true;
    return false;
  }

  /** Choose which map layers count for solid() and move(). collidelayers() means all four. */
  function collidelayers(...layers) {
    const list = layers.flat().map((l) => l | 0).filter((l) => l >= 0 && l < 4);
    gfx.collideLayers = list.length ? list : [0, 1, 2, 3];
  }

  // Would a w×h box with its corner at (x, y) touch a solid tile?
  // We test points along its edges no more than 8 pixels apart, so no tile slips between them.
  function boxHitsWall(x, y, w, h) {
    const right = x + w - 1, bottom = y + h - 1;
    for (let px = x; ; px = Math.min(px + 8, right)) {
      for (let py = y; ; py = Math.min(py + 8, bottom)) {
        if (solid(px, py)) return true;
        if (py >= bottom) break;
      }
      if (px >= right) break;
    }
    return false;
  }

  /** Do two boxes overlap? Each has x, y and (optionally) w, h. */
  function overlap(a, b) {
    if (!a || !b) return false;
    const [aw, ah] = size(a), [bw, bh] = size(b);
    return a.x < b.x + bw && b.x < a.x + aw && a.y < b.y + bh && b.y < a.y + ah;
  }

  /**
   * Move obj by (dx, dy), one pixel at a time, stopping just before solid tiles.
   * Left/right first, then up/down, so things slide along walls instead of sticking.
   * Returns what happened: { x: bumped left/right?, y: bumped up/down?, ground: standing on something? }
   */
  function move(obj, dx = 0, dy = 0) {
    if (!obj || typeof obj !== 'object') throw new Error('move: the first thing must be an object with x and y, like move(player, 1, 0)');
    const [w, h] = size(obj);
    const hit = { x: false, y: false, ground: false };
    const axis = (key, amount) => {
      let left = amount;
      while (Math.abs(left) > 1e-9) {
        const step = Math.sign(left) * Math.min(1, Math.abs(left));
        const nx = key === 'x' ? obj.x + step : obj.x, ny = key === 'y' ? obj.y + step : obj.y;
        if (boxHitsWall(Math.floor(nx), Math.floor(ny), w, h)) { hit[key] = true; break; }
        obj[key] += step;
        left -= step;
      }
    };
    axis('x', dx);
    axis('y', dy);
    hit.ground = boxHitsWall(Math.floor(obj.x), Math.floor(obj.y) + 1, w, h);
    return hit;
  }

  return { solid, flagat, collidelayers, overlap, move };
}
