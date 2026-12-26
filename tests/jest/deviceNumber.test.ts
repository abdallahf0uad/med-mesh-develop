import {
  deriveDeviceNumberFromId,
  formatDeviceId,
  generateDeviceNumber,
  isDeviceNumber,
} from '../../src/utils/deviceNumber';

describe('numeric Device ID', () => {
  it('generates unique 8-digit numeric strings', () => {
    const numbers = Array.from({ length: 100 }, () => generateDeviceNumber());
    expect(numbers.every((n) => isDeviceNumber(n) && n.length === 8)).toBe(true);
    expect(new Set(numbers).size).toBe(100);
  });

  it('derives a stable numeric fallback for legacy device ids', () => {
    const legacy = 'device-1798109555834';
    const first = deriveDeviceNumberFromId(legacy);
    expect(isDeviceNumber(first)).toBe(true);
    expect(deriveDeviceNumberFromId(legacy)).toBe(first);
    expect(deriveDeviceNumberFromId(`${legacy}x`)).not.toBe(first);
  });

  it('prefers a stored numeric deviceId and falls back for legacy ids', () => {
    expect(formatDeviceId('48291507')).toBe('48291507');
    expect(formatDeviceId('device-1798109555834')).toBe(
      deriveDeviceNumberFromId('device-1798109555834')
    );
    expect(formatDeviceId(null)).toBe('');
  });
});
