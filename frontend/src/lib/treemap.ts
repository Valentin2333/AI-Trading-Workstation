export const MORE_KEY = "__more__";

export interface TileInput {
  key: string;
  value: number;
}

export interface Rect {
  key: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Smallest tile we try to keep readable, in px. */
const MIN_TILE_AREA = 44 * 32;
/** Share below which a tile is folded into "+N more" (higher once grouped, for hysteresis). */
const GROUP_SHARE = 0.015;
const GROUP_SHARE_STICKY = 0.02;
/** Minimum share given to the "more" tile so it stays clickable. */
const MORE_MIN_SHARE = 0.05;

/**
 * Squarified treemap with small positions folded into a single "+N more" tile.
 * `wasGrouped` adds hysteresis so the layout doesn't flicker as weights move.
 */
export function layoutTiles(
  items: TileInput[],
  width: number,
  height: number,
  { wasGrouped = false }: { wasGrouped?: boolean } = {},
): { rects: Rect[]; grouped: string[] } {
  const w = Math.max(0, width);
  const h = Math.max(0, height);
  const sorted = items
    .map((i) => ({ key: i.key, value: Math.max(0, i.value) }))
    .sort((a, b) => b.value - a.value || a.key.localeCompare(b.key));
  if (sorted.length === 0 || w === 0 || h === 0) return { rects: [], grouped: [] };

  const total = sorted.reduce((s, i) => s + i.value, 0);
  if (total <= 0) {
    // Nothing has value yet: equal tiles.
    return {
      rects: squarify(
        sorted.map((i) => ({ ...i, value: 1 })),
        0,
        0,
        w,
        h,
      ),
      grouped: [],
    };
  }

  const maxTiles = Math.max(2, Math.floor((w * h) / MIN_TILE_AREA));
  const threshold = wasGrouped ? GROUP_SHARE_STICKY : GROUP_SHARE;
  let keep = sorted.filter((i, idx) => idx < maxTiles - 1 && i.value / total >= threshold);
  if (keep.length === 0) keep = sorted.slice(0, 1);
  let rest = sorted.slice(keep.length);
  // Folding a single tile buys nothing; show it.
  if (rest.length === 1) {
    keep = sorted;
    rest = [];
  }

  const tiles: TileInput[] = [...keep];
  if (rest.length) {
    const restValue = rest.reduce((s, i) => s + i.value, 0);
    tiles.push({ key: MORE_KEY, value: Math.max(restValue, total * MORE_MIN_SHARE) });
  }
  return { rects: squarify(tiles, 0, 0, w, h), grouped: rest.map((i) => i.key) };
}

function worst(row: number[], side: number): number {
  const sum = row.reduce((s, v) => s + v, 0);
  const max = Math.max(...row);
  const min = Math.min(...row);
  const s2 = side * side;
  const sum2 = sum * sum;
  return Math.max((s2 * max) / sum2, sum2 / (s2 * min));
}

function squarify(items: TileInput[], x: number, y: number, w: number, h: number): Rect[] {
  const total = items.reduce((s, i) => s + i.value, 0);
  if (!items.length || total <= 0) return [];
  const scale = (w * h) / total;
  const areas = items.map((i) => ({ key: i.key, area: i.value * scale }));
  const out: Rect[] = [];

  let rx = x;
  let ry = y;
  let rw = w;
  let rh = h;
  let i = 0;
  while (i < areas.length) {
    const side = Math.min(rw, rh);
    const row = [areas[i]];
    i++;
    while (i < areas.length) {
      const cur = row.map((r) => r.area);
      const next = [...cur, areas[i].area];
      if (worst(next, side) > worst(cur, side)) break;
      row.push(areas[i]);
      i++;
    }
    const rowArea = row.reduce((s, r) => s + r.area, 0);
    if (rw >= rh) {
      // Lay the row as a column on the left.
      const colW = rh > 0 ? rowArea / rh : 0;
      let cy = ry;
      for (const r of row) {
        const th = colW > 0 ? r.area / colW : 0;
        out.push({ key: r.key, x: rx, y: cy, w: colW, h: th });
        cy += th;
      }
      rx += colW;
      rw -= colW;
    } else {
      // Lay the row along the top.
      const rowH = rw > 0 ? rowArea / rw : 0;
      let cx = rx;
      for (const r of row) {
        const tw = rowH > 0 ? r.area / rowH : 0;
        out.push({ key: r.key, x: cx, y: ry, w: tw, h: rowH });
        cx += tw;
      }
      ry += rowH;
      rh -= rowH;
    }
  }
  return out.map((r) => ({
    key: r.key,
    x: Math.round(r.x),
    y: Math.round(r.y),
    w: Math.max(0, Math.round(r.x + r.w) - Math.round(r.x)),
    h: Math.max(0, Math.round(r.y + r.h) - Math.round(r.y)),
  }));
}
