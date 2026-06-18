/**
 * e2e/helpers/api.ts
 * ──────────────────────────────────────────────────
 * Node-level API helpers for E2E test setup/teardown.
 * These run OUTSIDE the browser (in the Playwright Node process).
 */

const API_URL = 'http://localhost:3000';

export interface TestUser {
  token: string;
  userId: string;
  email: string;
  role: string;
  firstName: string;
  lastName: string;
}

/**
 * Register a new user via the backend REST API.
 * Uses Date.now() in the email to guarantee uniqueness.
 */
export async function registerUser(
  role: 'PATIENT' | 'DOCTOR',
  overrides: Record<string, string> = {},
): Promise<TestUser> {
  const timestamp = Date.now();
  const defaults =
    role === 'DOCTOR'
      ? {
          firstName: 'Dr. E2E',
          lastName: `Zimba-${timestamp}`,
          email: `e2e.doctor.${timestamp}@bwino-test.com`,
          password: 'Test1234!',
          role: 'DOCTOR',
          specialization: 'Cardiology',
          credentials: 'MD-E2E-001',
        }
      : {
          firstName: 'Alice',
          lastName: `E2EPatient-${timestamp}`,
          email: `e2e.patient.${timestamp}@bwino-test.com`,
          password: 'Test1234!',
          role: 'PATIENT',
        };

  const body = { ...defaults, ...overrides };

  const res = await fetch(`${API_URL}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(`Registration failed (${role}): ${err.message || res.statusText}`);
  }

  const data = await res.json();

  return {
    token: data.access_token,
    userId: data.user.id,
    email: data.user.email,
    role: data.user.role,
    firstName: body.firstName,
    lastName: body.lastName,
  };
}

/**
 * Delete a test user account.  Tolerates failures (user may already be gone).
 */
export async function deleteUser(token: string): Promise<void> {
  try {
    await fetch(`${API_URL}/auth/delete-account`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    // Swallow — cleanup is best-effort
  }
}
