import { describe, it, expect, vi } from 'vitest';
import {
  checkForUpdate,
  compareVersions,
  isNewerVersion,
  isPlatformMissingFromManifest,
} from './updater';

vi.mock('@tauri-apps/api/app', () => ({
  getVersion: vi.fn(),
}));

describe('isPlatformMissingFromManifest', () => {
  it('recognizes the updater plugin platform-not-found error (issue #512)', () => {
    expect(
      isPlatformMissingFromManifest(
        'the platform `windows-x86_64` was not found on the response `platforms` object'
      )
    ).toBe(true);
    expect(
      isPlatformMissingFromManifest(
        'the platform `darwin-aarch64` was not found on the response `platforms` object'
      )
    ).toBe(true);
  });

  it('does not swallow genuine failures', () => {
    expect(isPlatformMissingFromManifest('error sending request for url')).toBe(false);
    expect(isPlatformMissingFromManifest('Could not fetch a valid release JSON')).toBe(false);
    expect(isPlatformMissingFromManifest('signature verification failed')).toBe(false);
  });
});

describe('compareVersions', () => {
  it('orders release versions numerically, not lexically', () => {
    expect(compareVersions('0.18.7', '0.18.7')).toBe(0);
    expect(compareVersions('0.18.7', '0.18.10')).toBe(-1);
    expect(compareVersions('0.19.0', '0.18.7')).toBe(1);
    expect(compareVersions('1.0.0', '0.99.99')).toBe(1);
  });

  it('tolerates a leading v, build metadata and short versions', () => {
    expect(compareVersions('v0.18.7', '0.18.7')).toBe(0);
    expect(compareVersions('0.18.7+build.9', '0.18.7')).toBe(0);
    expect(compareVersions('0.19', '0.19.0')).toBe(0);
  });

  it('ranks a prerelease below its release', () => {
    expect(compareVersions('0.19.0-beta.1', '0.19.0')).toBe(-1);
    expect(compareVersions('0.19.0-beta.2', '0.19.0-beta.10')).toBe(-1);
  });

  it('returns null rather than guessing at unparseable input', () => {
    expect(compareVersions('nightly', '0.18.7')).toBeNull();
    expect(compareVersions('0.18.7', '')).toBeNull();
  });
});

describe('isNewerVersion', () => {
  it('is false for equal and older versions', () => {
    expect(isNewerVersion('0.18.7', '0.18.7')).toBe(false);
    expect(isNewerVersion('0.18.6', '0.18.7')).toBe(false);
    expect(isNewerVersion('v0.18.7', '0.18.7')).toBe(false);
  });

  it('is true for a strictly newer version', () => {
    expect(isNewerVersion('0.18.8', '0.18.7')).toBe(true);
    expect(isNewerVersion('0.19.0', '0.18.7')).toBe(true);
  });

  it('shows an uncomparable version rather than swallowing a real update', () => {
    expect(isNewerVersion('nightly', '0.18.7')).toBe(true);
  });
});

describe('checkForUpdate', () => {
  // Ship Lite has no update feed: the updater plugin was removed, so there is
  // nothing to check and nothing that could replace this build.
  it('never offers an update outside the dev-only simulation', async () => {
    await expect(checkForUpdate()).resolves.toBeNull();
  });
});
