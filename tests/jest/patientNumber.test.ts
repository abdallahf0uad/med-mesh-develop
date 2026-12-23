import {
  derivePatientNumberFromId,
  formatPatientId,
  generatePatientNumber,
  isPatientNumber,
  PATIENT_NUMBER_DIGITS,
} from '../../src/utils/patientNumber';

describe('numeric Patient ID', () => {
  it('generates unique 9-digit numeric strings', () => {
    const numbers = Array.from({ length: 100 }, () => generatePatientNumber());
    expect(numbers.every((n) => isPatientNumber(n) && n.length === PATIENT_NUMBER_DIGITS)).toBe(true);
    expect(new Set(numbers).size).toBe(100);
  });

  it('derives a stable numeric fallback from a document id', () => {
    const id = 'patient_cd5bef2aa8c1af7b71b01f0203bce91ac2cccb90bedb287c5855ac0fd0e11fb4';
    const first = derivePatientNumberFromId(id);
    expect(isPatientNumber(first)).toBe(true);
    expect(derivePatientNumberFromId(id)).toBe(first);
    expect(derivePatientNumberFromId(`${id}x`)).not.toBe(first);
  });

  it('prefers the stored patientNumber and falls back for legacy patients', () => {
    expect(formatPatientId({ _id: 'patient_legacy', patientNumber: '004512345' })).toBe('004512345');
    expect(formatPatientId({ _id: 'patient_legacy' })).toBe(
      derivePatientNumberFromId('patient_legacy')
    );
    expect(formatPatientId(null)).toBe('');
  });
});
