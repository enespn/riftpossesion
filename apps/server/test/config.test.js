import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { buildConfig } = require('../src/config.js');

const { createRepository } = require('../src/db/repositories');
const { createApp } = require('../src/app.js');

const base ={ SESSION_SECRET: 'unit-test-secret-0123456789' };

describe('config: STORAGE and TRUST_PROXY', () => {
  const url = 'postgres://u:p@example.invalid/db';

  it('uses DATABASE_URL by default', () => {
    const c = buildConfig({ ...base, DATABASE_URL: url });
    expect(c.databaseUrl).toBe(url);
    expect(c.storage).toBe('auto');
  });

  it('STORAGE=memory ignores DATABASE_URL', () => {
    const c = buildConfig({ ...base, DATABASE_URL: url, STORAGE: 'memory' });
    expect(c.databaseUrl).toBe('');
    expect(c.storage).toBe('memory');
    const repo = createRepository(c, { warn() {}, info() {} });
    expect(repo.kind).toBe('memory');
  });

  it('rejects unknown STORAGE values', () => {
    expect(() => buildConfig({ ...base, STORAGE: 'postgres' })).toThrow(/STORAGE/);
  });

  it('TRUST_PROXY is off by default and numeric when set', () => {
    expect(buildConfig(base).trustProxy).toBe(false);
    expect(buildConfig({ ...base, TRUST_PROXY: '1' }).trustProxy).toBe(1);
    expect(() => buildConfig({ ...base, TRUST_PROXY: 'true' })).toThrow(/TRUST_PROXY/);
  });

  it('express honours the hop count for req.ip', () => {
    const quiet = { log() {}, warn() {}, error() {}, info() {} };
    const mk = (n) => {
      const inst = createApp(buildConfig({ ...base, TRUST_PROXY: n }), { logger: quiet });
      return inst.app.get('trust proxy fn');
    };
    // chain: client 9.9.9.9 -> proxy 10.0.0.1 -> server. Hop 0 is the proxy's address.
    expect(mk('0')('10.0.0.1', 0)).toBe(false);
    expect(mk('1')('10.0.0.1', 0)).toBe(true);
    expect(mk('1')('9.9.9.9', 1)).toBe(false);
  });

  it('express trusts no proxy without TRUST_PROXY', () => {
    const inst = createApp(buildConfig(base), { logger: { log() {}, warn() {}, error() {}, info() {} } });
    expect(inst.app.get('trust proxy')).toBe(false);
    expect(inst.app.get('trust proxy fn')('127.0.0.1', 0)).toBe(false);
  });
});

describe('config: reconnect grace and logging', () => {
  it('defaults to a 45 s grace, a 5 s checkpoint and a 5 min cleanup', () => {
    const c = buildConfig(base);
    expect(c.reconnectGraceSeconds).toBe(45);
    expect(c.daily).toEqual({ checkpointIntervalMs: 5000, staleCleanupIntervalMs: 300000, staleExtraSeconds: 60 });
    expect(c.logLevel).toBe('info');
  });

  it('reads RECONNECT_GRACE_SECONDS and LOG_LEVEL', () => {
    const c = buildConfig({ ...base, RECONNECT_GRACE_SECONDS: '60', LOG_LEVEL: 'debug' });
    expect(c.reconnectGraceSeconds).toBe(60);
    expect(c.logLevel).toBe('debug');
  });

  it('rejects out-of-range or malformed values', () => {
    for (const bad of ['0', '4', '301', 'abc', '1.5']) {
      expect(() => buildConfig({ ...base, RECONNECT_GRACE_SECONDS: bad })).toThrow(/RECONNECT_GRACE_SECONDS/);
    }
    expect(() => buildConfig({ ...base, LOG_LEVEL: 'shout' })).toThrow(/LOG_LEVEL/);
  });
});
