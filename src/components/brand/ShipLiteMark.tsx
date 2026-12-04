/**
 * ShipLiteMark — the Ship Lite "S" mark as inline SVG (inherits `color`).
 * Geometry source: docs/brand/final.py (rebuilt from the original artwork).
 *
 * @module components/brand/ShipLiteMark
 */

import type { SVGProps } from 'react';

export const SHIP_LITE_MARK_PATH =
  'M121.63 5.81L216.42 53.21Q220 55 220 59L220 143Q220 156 208.37 150.19L122.52 107.26Q110 101 110 115L110 134Q110 148 122.52 154.26L216.42 201.21Q220 203 220 207L220 291Q220 304 208.37 298.19L122.52 255.26Q110 249 110 263L110 311Q110 324 98.37 318.19L3.58 270.79Q0 269 0 265L0 181Q0 168 11.63 173.81L97.48 216.74Q110 223 110 209L110 190Q110 176 97.48 169.74L3.58 122.79Q0 121 0 117L0 33Q0 20 11.63 25.81L97.48 68.74Q110 75 110 61L110 13Q110 0 121.63 5.81Z';

interface ShipLiteMarkProps extends Omit<SVGProps<SVGSVGElement>, 'viewBox'> {
  /** Rendered height in px; width follows the mark's 220:324 aspect. */
  size?: number;
  title?: string;
}

export function ShipLiteMark({ size = 32, title = 'Ship Lite', ...props }: ShipLiteMarkProps) {
  return (
    <svg
      viewBox="0 0 220 324"
      height={size}
      width={(size * 220) / 324}
      fill="currentColor"
      role="img"
      aria-label={title}
      {...props}
    >
      <path d={SHIP_LITE_MARK_PATH} />
    </svg>
  );
}
