/**
 * BrandPattern — the Ship Lite mark's own parallelogram, tiled on the lattice
 * the mark is cut from (columns 110 apart, rows every 148, each column 20
 * higher than the last, edges slanted 1:2). Four adjacent pieces of this
 * field *are* the logo, so the pattern reads as the mark repeating forever.
 *
 * Colours come from CSS (`--brand-pattern-bg`, `--brand-pattern-piece`), so
 * the same pattern works in dark and light themes.
 *
 * Two sizing modes:
 * - `cover` (default): a 1600×1000 field scaled to cover its box — the splash.
 * - `tile`: a waving checkered flag of the mark's cells, drawn in CSS pixels at
 *   a fixed `scale` so a cell is the same size in a narrow sidebar as across a
 *   wide dialog — the backdrop on pop-ups.
 *
 * @module components/brand/BrandPattern
 */

import { useMemo, type CSSProperties } from 'react';

const VIEW_W = 1600;
const VIEW_H = 1000;
/** Lattice scale for `cover` — how big one piece is in the viewBox. */
const COVER_SCALE = 2.6;
/** Area a `tile` pattern covers, in CSS px. Wider than any dialog. */
const TILE_W = 1100;
const TILE_H = 900;

function piecePath(x: number, y: number, scale: number): string {
  const w = 110 * scale;
  const drop = 55 * scale;
  const t = 101 * scale;
  const f = (n: number) => Math.round(n * 10) / 10;
  return `M${f(x)} ${f(y)}L${f(x + w)} ${f(y + drop)}L${f(x + w)} ${f(y + drop + t)}L${f(x)} ${f(y + t)}Z`;
}

function latticePath(width: number, height: number, scale: number): string {
  const parts: string[] = [];
  const colW = 110 * scale;
  const rowH = 148 * scale;
  const cols = Math.ceil(width / colW);
  for (let k = -2; k <= cols + 2; k++) {
    // Each column sits 20 units higher than the last, so later columns need
    // extra rows below to still reach the bottom edge.
    const extra = Math.ceil((20 * scale * Math.max(k, 0)) / rowH);
    for (let j = -3; j <= Math.ceil(height / rowH) + 4 + extra; j++) {
      parts.push(piecePath(k * colW, (j * 148 - 20 * k) * scale, scale));
    }
  }
  return parts.join('');
}

/**
 * One block of the mark, as a quadrilateral with the mark's own corners: the
 * top-left and bottom-right are softly rounded (13 units), the top-right and
 * bottom-left tight (4 units), each curve easing along both edges exactly as
 * in SHIP_LITE_MARK_PATH. Corners go clockwise from the top-left.
 */
function blockPath(corners: [number, number][], scale: number): string {
  const radii = [13, 4, 13, 4].map((r) => r * scale);
  const f = (n: number) => Math.round(n * 10) / 10;
  const n = corners.length;
  let d = '';
  for (let i = 0; i < n; i++) {
    const [px, py] = corners[i];
    const [ax, ay] = corners[(i + n - 1) % n];
    const [bx, by] = corners[(i + 1) % n];
    const lenIn = Math.hypot(px - ax, py - ay);
    const lenOut = Math.hypot(bx - px, by - py);
    const r = radii[i];
    const sx = px - ((px - ax) / lenIn) * r;
    const sy = py - ((py - ay) / lenIn) * r;
    const ex = px + ((bx - px) / lenOut) * r;
    const ey = py + ((by - py) / lenOut) * r;
    d += `${i === 0 ? 'M' : 'L'}${f(sx)} ${f(sy)}Q${f(px)} ${f(py)} ${f(ex)} ${f(ey)}`;
  }
  return `${d}Z`;
}

/**
 * A checkered flag cut from the mark's blocks: columns 110 wide, each block's
 * top and bottom edge running from its own column's height to the next
 * column's, so diagonal neighbours meet exactly at their corners (soft corner
 * to soft corner, tight to tight, as the mark's own pieces join). Columns step
 * down the mark's 1:2 slope, plus a slow sine so the field waves like a flag.
 * Every other block is filled.
 */
function checkerPath(width: number, height: number, scale: number): string {
  const parts: string[] = [];
  const w = 110 * scale;
  const h = 101 * scale;
  const amp = 26 * scale;
  const offset = (k: number) => k * 55 * scale + amp * Math.sin(k * 0.55);
  const cols = Math.ceil(width / w) + 1;
  for (let k = -1; k <= cols; k++) {
    const x0 = k * w;
    const x1 = x0 + w;
    const a = offset(k);
    const b = offset(k + 1);
    // Rows far enough up and down to cover the box after the column's offset.
    const first = Math.floor(-b / h) - 1;
    const last = Math.ceil((height - a) / h) + 3;
    for (let j = first; j <= last; j++) {
      if ((((j + k) % 2) + 2) % 2 !== 0) continue;
      const t0 = a + j * h;
      const t1 = b + j * h;
      parts.push(
        blockPath(
          [
            [x0, t0],
            [x1, t1],
            [x1, t1 + h],
            [x0, t0 + h],
          ],
          scale
        )
      );
    }
  }
  return parts.join('');
}

interface BrandPatternProps {
  className?: string;
  /** Slowly drift along the lattice (disabled under reduced motion). */
  animated?: boolean;
  /** `cover` scales one field to its box; `tile` repeats at a fixed px size. */
  mode?: 'cover' | 'tile';
  /** `tile` only: lattice scale in px per unit (0.22 ≈ 24px-wide pieces). */
  scale?: number;
  /** `tile` only: area to cover in px. Default suits a dialog; the splash
   *  passes a full-screen size. */
  area?: { width: number; height: number };
}

export function BrandPattern({
  className,
  animated = false,
  mode = 'cover',
  scale = 0.22,
  area,
}: BrandPatternProps) {
  const tile = mode === 'tile';
  const areaW = area?.width ?? TILE_W;
  const areaH = area?.height ?? TILE_H;
  const d = useMemo(
    () => (tile ? checkerPath(areaW, areaH, scale) : latticePath(VIEW_W, VIEW_H, COVER_SCALE)),
    [tile, scale, areaW, areaH]
  );
  const classes = `brand-pattern${tile ? ' is-tile' : ''}${animated ? ' is-animated' : ''}${
    className ? ` ${className}` : ''
  }`;

  if (tile) {
    return (
      <svg
        className={classes}
        aria-hidden="true"
        // One loop of the rise animation: two rows, so filled cells land on
        // filled cells and the repeat is seamless.
        style={{ '--brand-pattern-rise': `${-2 * 101 * scale}px` } as CSSProperties}
      >
        {/* Corners are drawn into the path, so no rounding stroke. */}
        <path d={d} className="brand-pattern__pieces" />
      </svg>
    );
  }

  return (
    <svg
      className={classes}
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <rect width={VIEW_W} height={VIEW_H} className="brand-pattern__bg" />
      {/* Stroke-join rounding gives every piece the mark's soft corners. */}
      <path d={d} className="brand-pattern__pieces" />
    </svg>
  );
}
