/**
 * Persisted sign-in session (profile id + role) kept in secure storage.
 *
 * Only identifiers are stored here; the password is never written anywhere.
 * A restored session always starts locked and must be unlocked with the
 * password (or biometrics when available) before the UI is shown.
 */
import { SecureStore } from '../security/secureStore';

export type SessionRole = 'doctor' | 'patient';

export interface StoredSession {
  userId: string;
  role: SessionRole;
}

const SESSION_KEY = 'medmesh.auth.session.v1';

function isRole(value: unknown): value is SessionRole {
  return value === 'doctor' || value === 'patient';
}

export function saveSession(session: StoredSession): void {
  SecureStore.setItem(
    SESSION_KEY,
    JSON.stringify({
      userId: session.userId,
      role: session.role,
      savedAt: new Date().toISOString(),
    })
  );
}

export function loadSession(): StoredSession | null {
  const raw = SecureStore.getItem(SESSION_KEY);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as { userId?: unknown; role?: unknown };
    if (typeof parsed?.userId === 'string' && parsed.userId && isRole(parsed.role)) {
      return { userId: parsed.userId, role: parsed.role };
    }
  } catch {
    // Corrupted data cannot identify a session; treat it as absent.
  }

  return null;
}

export async function clearSession(): Promise<void> {
  try {
    await SecureStore.removeItem(SESSION_KEY);
  } catch {
    // Removing an unreadable key is not worth crashing sign-out over.
  }
}
