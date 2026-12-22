import { parseDateOfBirth } from '../../src/utils/dates';
import { validateName, validatePassword } from '../../src/utils/validation';

describe('shared utilities', () => {
  it('parses 08/10/1999 as 8 October 1999', () => {
    const parsed = parseDateOfBirth('08/10/1999');
    expect(parsed).not.toBeNull();
    expect(parsed!.getFullYear()).toBe(1999);
    expect(parsed!.getMonth()).toBe(9);
    expect(parsed!.getDate()).toBe(8);
  });

  it('accepts Arabic and Latin names', () => {
    expect(validateName('عبدالله', 'First name')).toBeNull();
    expect(validateName('محمد علي', 'First name')).toBeNull();
    expect(validateName('Ahmad', 'First name')).toBeNull();
    expect(validateName("O'Brien", 'Last name')).toBeNull();
  });

  it('rejects digits and empty names', () => {
    expect(validateName('', 'First name')).not.toBeNull();
    expect(validateName('   ', 'First name')).not.toBeNull();
    expect(validateName('John3', 'First name')).not.toBeNull();
  });

  it('enforces the password policy', () => {
    expect(validatePassword('abd123123')).toBeNull();
    expect(validatePassword('short1')).not.toBeNull();
    expect(validatePassword('12345678')).not.toBeNull();
  });
});
