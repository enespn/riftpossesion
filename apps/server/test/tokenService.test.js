import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createTokenService } = require('../src/services/tokenService.js');

const ID = '3f2b8c1e-9a4d-4e5f-8a6b-1c2d3e4f5a6b';
const tokens = createTokenService('unit-test-secret-0123456789');

describe('token service', () => {
  it('round-trips a signed token', () => {
    const token = tokens.sign(ID);
    expect(token.startsWith(`${ID}.`)).toBe(true);
    expect(tokens.verify(token)).toBe(ID);
  });

  it('rejects a token signed with another secret', () => {
    const other = createTokenService('another-secret-0123456789');
    expect(tokens.verify(other.sign(ID))).toBeNull();
  });

  it('rejects tampered ids and signatures', () => {
    const [, sig] = tokens.sign(ID).split('.');
    const otherId = '4f2b8c1e-9a4d-4e5f-8a6b-1c2d3e4f5a6b';
    expect(tokens.verify(`${otherId}.${sig}`)).toBeNull();
    expect(tokens.verify(`${ID}.${sig.slice(0, -1)}A`)).toBeNull();
    expect(tokens.verify(`${ID}.`)).toBeNull();
    expect(tokens.verify(`${ID}.${sig}.x`)).toBeNull();
  });

  it('rejects malformed input without throwing', () => {
    for (const t of [undefined, null, 5, {}, '', 'abc', '.', `${'a'.repeat(300)}.sig`, 'not-a-uuid.sig']) {
      expect(tokens.verify(t)).toBeNull();
    }
  });

  it('refuses a weak secret', () => {
    expect(() => createTokenService('short')).toThrow();
  });
});
