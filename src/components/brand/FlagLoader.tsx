/**
 * FlagLoader — "working", drawn as the Ship Lite mark waving like a flag. The
 * mark is four of the flag's blocks; each one rises and falls a beat after the
 * one before it, so a ripple runs across the mark from left to right.
 *
 * @module components/brand/FlagLoader
 */

/**
 * The mark's four blocks (viewBox 0 0 220 324), left column then right, top
 * to bottom, with the mark's own corners. The same shapes are used by the
 * phone app's working indicator.
 */
export const FLAG_BLOCKS = [
  'M0 33Q0 20 11.6 25.8L106.4 73.2Q110 75 110 79L110 163Q110 176 98.4 170.2L3.6 122.8Q0 121 0 117Z',
  'M0 181Q0 168 11.6 173.8L106.4 221.2Q110 223 110 227L110 311Q110 324 98.4 318.2L3.6 270.8Q0 269 0 265Z',
  'M110 13Q110 0 121.6 5.8L216.4 53.2Q220 55 220 59L220 143Q220 156 208.4 150.2L113.6 102.8Q110 101 110 97Z',
  'M110 161Q110 148 121.6 153.8L216.4 201.2Q220 203 220 207L220 291Q220 304 208.4 298.2L113.6 250.8Q110 249 110 245Z',
] as const;

interface FlagLoaderProps {
  /** Height in px; the width follows the mark's 220:324 shape. */
  size?: number;
  className?: string;
  /** Read by screen readers. */
  label?: string;
}

export function FlagLoader({ size = 14, className, label = 'Working' }: FlagLoaderProps) {
  return (
    <svg
      className={`flag-loader${className ? ` ${className}` : ''}`}
      viewBox="-12 -40 244 404"
      height={size}
      width={(size * 244) / 404}
      fill="currentColor"
      role="img"
      aria-label={label}
    >
      {FLAG_BLOCKS.map((d, i) => (
        <path key={d} d={d} className={`flag-loader-block is-col-${i < 2 ? 0 : 1}`} />
      ))}
    </svg>
  );
}
