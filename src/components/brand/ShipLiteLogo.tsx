/**
 * ShipLiteLogo — the mark with the "Ship Lite" wordmark set in SF Pro.
 *
 * @module components/brand/ShipLiteLogo
 */

import { ShipLiteMark } from './ShipLiteMark';

interface ShipLiteLogoProps {
  /** Mark height in px; the wordmark scales with it. */
  size?: number;
  className?: string;
}

export function ShipLiteLogo({ size = 32, className }: ShipLiteLogoProps) {
  return (
    <span
      className={`ship-lite-logo${className ? ` ${className}` : ''}`}
      style={{ fontSize: size * 0.72 }}
      role="img"
      aria-label="Ship Lite"
    >
      <ShipLiteMark size={size} aria-hidden="true" />
      <span className="ship-lite-logo__word" aria-hidden="true">
        Ship Lite
      </span>
    </span>
  );
}
