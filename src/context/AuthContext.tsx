import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import {
  clearCredentials,
  getLockoutRemainingMs,
  hasPassword,
  setPassword,
  verifyPassword,
} from '../auth/AuthService';
import { validatePassword } from '../utils/validation';
import { cancelSync } from '../hooks/useSync';

export type AuthRole = 'doctor' | 'patient';

export interface AuthSubject {
  id: string;
  role: AuthRole;
}

export type AuthResult =
  | { ok: true; createdPassword: boolean }
  | { ok: false; error: string };

interface AuthContextProps {
  /** True once a password was entered successfully during this app session. */
  isAuthenticated: boolean;
  userId: string | null;
  role: AuthRole | null;
  /** Whether this profile already has a password stored on the device. */
  hasCredential: (userId: string) => boolean;
  /** Verifies an existing password and opens a session. */
  signIn: (subject: AuthSubject, password: string) => Promise<AuthResult>;
  /** Creates or replaces the password for a profile and opens a session. */
  signUp: (subject: AuthSubject, password: string) => Promise<AuthResult>;
  /** Re-checks the password of the signed-in profile (used before syncing). */
  confirmPassword: (password: string) => Promise<string | null>;
  signOut: () => void;
  /** Forgets the password of a profile (used when the profile is deleted). */
  resetCredential: (userId: string) => Promise<void>;
  /** Role of the profile currently being created, if any. */
  setupRole: AuthRole | null;
  /** Marks the start of a sign-up flow so the route guard can allow it. */
  beginSetup: (role: AuthRole) => void;
  cancelSetup: () => void;
}

const AuthContext = createContext<AuthContextProps | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

/** User-facing message for a rejected password, including an active lockout. */
function rejectionMessage(userId: string): string {
  const lockedForMs = getLockoutRemainingMs(userId);
  if (lockedForMs > 0) {
    return `Too many failed attempts. Try again in ${Math.ceil(lockedForMs / 1000)}s.`;
  }
  return 'Incorrect password.';
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [userId, setUserId] = useState<string | null>(null);
  const [role, setRole] = useState<AuthRole | null>(null);
  const [setupRole, setSetupRole] = useState<AuthRole | null>(null);

  const openSession = useCallback((subject: AuthSubject) => {
    setUserId(subject.id);
    setRole(subject.role);
    setSetupRole(null);
  }, []);

  const closeSession = useCallback(() => {
    cancelSync();
    setUserId(null);
    setRole(null);
  }, []);

  const signIn = useCallback(
    async (subject: AuthSubject, password: string): Promise<AuthResult> => {
      if (!subject?.id) {
        return { ok: false, error: 'No profile exists on this device yet.' };
      }

      // A profile without a password must be taken through create-password
      // instead: never let the first typed string silently become the password.
      if (!hasPassword(subject.id)) {
        return {
          ok: false,
          error: 'No password is set for this profile. Please create one first.',
        };
      }

      if (!password) {
        return { ok: false, error: 'Password is required.' };
      }

      // Yield once so the caller can paint its "verifying" state before the
      // (synchronous) key derivation runs.
      await new Promise((resolve) => setTimeout(resolve, 0));

      const ok = await verifyPassword(password, subject.id);
      if (!ok) {
        return { ok: false, error: rejectionMessage(subject.id) };
      }

      openSession(subject);
      return { ok: true, createdPassword: false };
    },
    [openSession]
  );

  const signUp = useCallback(
    async (subject: AuthSubject, password: string): Promise<AuthResult> => {
      if (!subject?.id) {
        return { ok: false, error: 'No profile exists on this device yet.' };
      }

      if (setupRole && setupRole !== subject.role) {
        return {
          ok: false,
          error: 'This device is being set up for a different profile type.',
        };
      }

      await new Promise((resolve) => setTimeout(resolve, 0));

      const passwordError = validatePassword(password);
      if (passwordError) {
        return { ok: false, error: passwordError };
      }

      try {
        // The only place a password is persisted (see src/auth/AuthService.ts).
        await setPassword(password, subject.id);
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Could not save the password.',
        };
      }

      openSession(subject);
      return { ok: true, createdPassword: true };
    },
    [openSession, setupRole]
  );

  const confirmPassword = useCallback(
    async (password: string): Promise<string | null> => {
      if (!userId) {
        return 'You need to sign in first.';
      }
      if (!hasPassword(userId)) {
        return 'No password is set for this profile.';
      }

      const ok = await verifyPassword(password, userId);
      return ok ? null : rejectionMessage(userId);
    },
    [userId]
  );

  const resetCredential = useCallback(
    async (targetUserId: string) => {
      await clearCredentials(targetUserId);
      if (userId === targetUserId) {
        closeSession();
      }
    },
    [closeSession, userId]
  );

  const beginSetup = useCallback((nextRole: AuthRole) => {
    closeSession();
    setSetupRole(nextRole);
  }, [closeSession]);

  const cancelSetup = useCallback(() => {
    setSetupRole(null);
  }, []);

  const value = useMemo<AuthContextProps>(
    () => ({
      isAuthenticated: userId !== null,
      userId,
      role,
      hasCredential: hasPassword,
      signIn,
      signUp,
      confirmPassword,
      signOut: closeSession,
      resetCredential,
      setupRole,
      beginSetup,
      cancelSetup,
    }),
    [
      userId,
      role,
      signIn,
      signUp,
      confirmPassword,
      closeSession,
      resetCredential,
      setupRole,
      beginSetup,
      cancelSetup,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export default AuthProvider;
