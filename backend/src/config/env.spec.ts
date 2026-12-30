import { isAllowedOrigin, validateEnv } from './env';

const good = {
  DATABASE_URL: 'postgresql://localhost/bwino',
  JWT_SECRET: 'a'.repeat(32),
  ENCRYPTION_KEY: 'b'.repeat(32),
};

describe('validateEnv', () => {
  it('accepts complete settings', () => {
    expect(validateEnv(good)).toBe(good);
  });

  it.each([
    ['a missing database', { DATABASE_URL: undefined }],
    ['a missing JWT_SECRET', { JWT_SECRET: undefined }],
    ['a short JWT_SECRET', { JWT_SECRET: 'secret' }],
    ['a missing ENCRYPTION_KEY', { ENCRYPTION_KEY: undefined }],
    ['one secret used twice', { ENCRYPTION_KEY: good.JWT_SECRET }],
  ])('refuses to start with %s', (_name, change) => {
    expect(() => validateEnv({ ...good, ...change })).toThrow('Cannot start');
  });
});

describe('isAllowedOrigin', () => {
  it('allows only the listed websites', () => {
    process.env.FRONTEND_URL = 'https://app.example, https://admin.example/';
    expect(isAllowedOrigin('https://app.example')).toBe(true);
    expect(isAllowedOrigin('https://admin.example')).toBe(true);
    expect(isAllowedOrigin('https://evil.example')).toBe(false);
  });
});
