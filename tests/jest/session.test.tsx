import React from 'react';
import { Text } from 'react-native';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import AppLock from '../../components/AppLock';
import { AuthProvider, useAuth } from '../../src/context/AuthContext';
import { clearCredentials, setPassword } from '../../src/auth/AuthService';
import { clearSession, loadSession, saveSession } from '../../src/auth/session';
import { SecureStore } from '../../src/security/secureStore';

const USER = 'jest-session-user';
const OTHER_USER = 'jest-session-other';

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <AuthProvider>{children}</AuthProvider>
);

const mockedLocalAuth = LocalAuthentication as jest.Mocked<typeof LocalAuthentication>;

describe('persisted session', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await clearCredentials(USER);
    await clearCredentials(OTHER_USER);
    await clearSession();
    await SecureStore.removeItem('medmesh.auth.session.v1');
  });

  it('saves, loads and clears the session', async () => {
    saveSession({ userId: USER, role: 'patient' });
    expect(loadSession()).toEqual({ userId: USER, role: 'patient' });

    await clearSession();
    expect(loadSession()).toBeNull();
  });

  it('ignores corrupted session data', async () => {
    await SecureStore.setItem('medmesh.auth.session.v1', 'not-json');
    expect(loadSession()).toBeNull();
  });

  it('ignores a session whose credential no longer exists', () => {
    saveSession({ userId: OTHER_USER, role: 'doctor' });
    const { result } = renderHook(() => useAuth(), { wrapper });

    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.isLocked).toBe(false);
  });

  it('restores a session locked and unlocks it with the password', async () => {
    await setPassword('abd123123', USER);
    saveSession({ userId: USER, role: 'patient' });

    const { result } = renderHook(() => useAuth(), { wrapper });
    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.isLocked).toBe(true);

    await act(async () => {
      const error = await result.current.unlock('wrongpass1');
      expect(error).toBeTruthy();
    });
    expect(result.current.isLocked).toBe(true);

    await act(async () => {
      const error = await result.current.unlock('abd123123');
      expect(error).toBeNull();
    });
    expect(result.current.isLocked).toBe(false);
  });

  it('persists a sign-in and clears the stored session on sign-out', async () => {
    await setPassword('abd123123', USER);
    const { result } = renderHook(() => useAuth(), { wrapper });
    expect(result.current.isAuthenticated).toBe(false);

    await act(async () => {
      const res = await result.current.signIn({ id: USER, role: 'patient' }, 'abd123123');
      expect(res.ok).toBe(true);
    });
    expect(result.current.isLocked).toBe(false);
    expect(loadSession()).toEqual({ userId: USER, role: 'patient' });

    act(() => {
      result.current.signOut();
    });
    expect(result.current.isAuthenticated).toBe(false);
    expect(loadSession()).toBeNull();
  });

  it('allows locking and biometric unlock when enrolled', async () => {
    await setPassword('abd123123', USER);
    saveSession({ userId: USER, role: 'doctor' });

    mockedLocalAuth.authenticateAsync.mockResolvedValueOnce({ success: true } as never);

    const { result } = renderHook(() => useAuth(), { wrapper });
    expect(result.current.isLocked).toBe(true);

    await act(async () => {
      const ok = await result.current.unlockWithBiometrics();
      expect(ok).toBe(true);
    });
    expect(result.current.isLocked).toBe(false);

    act(() => {
      result.current.lock();
    });
    expect(result.current.isLocked).toBe(true);
  });

  it('shows the lock screen over the app and hides it after password unlock', async () => {
    await setPassword('abd123123', USER);
    saveSession({ userId: USER, role: 'patient' });

    render(
      <AuthProvider>
        <AppLock>
          <Text>Protected content</Text>
        </AppLock>
      </AuthProvider>
    );

    expect(await screen.findByText('MedMesh Locked')).toBeTruthy();
    expect(screen.getByText('Protected content')).toBeTruthy();

    fireEvent.changeText(screen.getByPlaceholderText('Password'), 'abd123123');
    fireEvent.press(screen.getByText('Unlock'));

    await waitFor(
      () => {
        expect(screen.queryByText('MedMesh Locked')).toBeNull();
      },
      { timeout: 20000, interval: 100 }
    );
  }, 30000);
});
