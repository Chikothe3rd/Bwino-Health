/**
 * Settings the server cannot run safely without. There are no built-in
 * fallbacks: a fallback secret in public code is the same as no secret.
 */
const MIN_SECRET_LENGTH = 32;

export function validateEnv(env: Record<string, unknown>) {
  const problems: string[] = [];

  if (!env.DATABASE_URL) problems.push('DATABASE_URL is missing.');
  for (const name of ['JWT_SECRET', 'ENCRYPTION_KEY']) {
    const value = typeof env[name] === 'string' ? env[name] : '';
    if (value.length < MIN_SECRET_LENGTH) {
      problems.push(
        `${name} must be at least ${MIN_SECRET_LENGTH} characters long.`,
      );
    }
  }
  if (env.JWT_SECRET && env.JWT_SECRET === env.ENCRYPTION_KEY) {
    problems.push('JWT_SECRET and ENCRYPTION_KEY must be different.');
  }

  if (problems.length) {
    throw new Error(
      `Cannot start Bwino-Health:\n- ${problems.join('\n- ')}\nSee backend/.env.example.`,
    );
  }
  return env;
}

/** FRONTEND_URL may list several addresses separated by commas. */
export function isAllowedOrigin(origin?: string): boolean {
  if (!origin) return true; // Not a browser cross-site request.
  const allowed = (
    process.env.FRONTEND_URL || 'http://localhost:5173,http://localhost:5174'
  )
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''));
  return allowed.includes(origin);
}

export const corsOrigin = (
  origin: string | undefined,
  done: (err: Error | null, allow?: boolean) => void,
) => done(null, isAllowedOrigin(origin));
