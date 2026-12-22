import {
  clearCredentials,
  hasPassword,
  setPassword,
  verifyPassword,
} from '../../src/auth/AuthService';
import { cancelSync } from '../../src/hooks/useSync';

const USER = 'jest-auth-user';

describe('local authentication', () => {
  beforeEach(async () => {
    await clearCredentials(USER);
  });

  it('rejects a wrong password', async () => {
    await setPassword('abd123123', USER);
    expect(await verifyPassword('wrongpass1', USER)).toBe(false);
    expect(await verifyPassword('ABD123123', USER)).toBe(false);
  });

  it('opens with the correct password', async () => {
    await setPassword('abd123123', USER);
    expect(await verifyPassword('abd123123', USER)).toBe(true);
  });

  it('does not expose a credential before a password is created', async () => {
    expect(hasPassword(USER)).toBe(false);
    expect(await verifyPassword('abd123123', USER)).toBe(false);
  });

  it('cancels the single sync handle on sign-out', () => {
    // cancelSync is wired into AuthContext.closeSession; here we assert the
    // exported controller itself is safe to call repeatedly.
    expect(() => {
      cancelSync();
      cancelSync();
    }).not.toThrow();
  });
});
