import React from 'react';
import { render, screen, waitFor } from '@testing-library/react-native';

// Both list screens read their data through useDatabase. Supplying repositories
// here keeps the render test focused on rows and the empty state.
jest.mock('../../src/hooks/useDatabase', () => {
  const repositories = {
    patient: {
      getPatientsPage: jest.fn(),
      searchPatientsPage: jest.fn(),
      getPatientCount: jest.fn(async () => 2),
      getPatientByCreatedBy: jest.fn(),
    },
    user: { getAllUsers: jest.fn() },
    medicalRecord: { getRecordsByPatientPage: jest.fn() },
  };
  return {
    useDatabase: () => ({
      repositories,
      isInitialized: true,
      deviceOwner: { deviceId: 'patient-device' },
    }),
    __repos: repositories,
  };
});

jest.mock('../../src/context/AuthContext', () => ({
  useAuth: () => ({
    signOut: jest.fn(),
    userId: 'user_patient',
    role: 'patient',
  }),
}));

import SearchPatient from '../../app/doctor/search-patient';
import PatientDashboard from '../../app/patient';
import MedicalRecordsScreen from '../../app/patient/medical-records';
import { formatPatientId } from '../../src/utils/patientNumber';

const { __repos: repos } = require('../../src/hooks/useDatabase') as any;

describe('list screens', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    repos.patient.getPatientCount.mockResolvedValue(2);
    repos.patient.getPatientByCreatedBy.mockResolvedValue({
      _id: 'patient_local',
      firstName: 'Ahmad',
      lastName: 'Ali',
      createdBy: 'patient-device',
    });
  });

  it('doctor patient search renders a row for each loaded patient', async () => {
    repos.patient.getPatientsPage.mockResolvedValue({
      items: [
        { _id: 'patient_a', firstName: 'Ahmad', lastName: 'Ali' },
        { _id: 'patient_b', firstName: 'Zaid', lastName: 'Hassan' },
      ],
      nextCursor: null,
      hasMore: false,
    });

    render(<SearchPatient />);

    expect(await screen.findByText('Ahmad Ali', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByText('Zaid Hassan')).toBeTruthy();
    expect(screen.queryByText('Patient ID: patient_a')).toBeNull();
    expect(screen.getByText(`Patient ID: ${formatPatientId({ _id: 'patient_a' })}`)).toBeTruthy();
    expect(repos.patient.getPatientsPage).toHaveBeenCalledWith({ limit: 20 });
  });

  it('doctor patient search shows the empty state', async () => {
    repos.patient.getPatientsPage.mockResolvedValue({
      items: [],
      nextCursor: null,
      hasMore: false,
    });

    render(<SearchPatient />);

    expect(await screen.findByText('No patients found')).toBeTruthy();
  });

  it('patient medical records renders a row for each loaded record', async () => {
    repos.user.getAllUsers.mockResolvedValue([
      {
        _id: 'user_patient',
        role: 'patient',
        deviceId: 'patient-device',
        firstName: 'Ahmad',
        lastName: 'Ali',
      },
    ]);
    repos.medicalRecord.getRecordsByPatientPage.mockResolvedValue({
      items: [
        {
          _id: 'medical_record_a',
          title: 'Visit note',
          content: 'Everything is fine',
          syncStatus: 'synced',
          createdAt: '2024-01-01T10:00:00.000Z',
        },
      ],
      nextCursor: null,
      hasMore: false,
    });

    render(<MedicalRecordsScreen />);

    expect(await screen.findByText('Visit note')).toBeTruthy();
    expect(screen.getByText('Ahmad Ali')).toBeTruthy();
    expect(repos.patient.getPatientByCreatedBy).toHaveBeenCalledWith('patient-device');
    expect(repos.medicalRecord.getRecordsByPatientPage).toHaveBeenCalledWith(
      'patient_local',
      expect.objectContaining({ limit: 20 })
    );
  });

  it('patient medical records shows the empty state', async () => {
    repos.user.getAllUsers.mockResolvedValue([
      {
        _id: 'user_patient',
        role: 'patient',
        deviceId: 'patient-device',
        firstName: 'Ahmad',
        lastName: 'Ali',
      },
    ]);
    repos.medicalRecord.getRecordsByPatientPage.mockResolvedValue({
      items: [],
      nextCursor: null,
      hasMore: false,
    });

    render(<MedicalRecordsScreen />);

    expect(await screen.findByText('No medical records found')).toBeTruthy();
  });

  it('patient dashboard shows the local patient even when synced patients exist', async () => {
    repos.patient.getPatientByCreatedBy.mockResolvedValue({
      _id: 'patient_local',
      firstName: 'Ahmad',
      lastName: 'Ali',
      createdBy: 'patient-device',
    });
    repos.user.getAllUsers.mockResolvedValue([
      {
        _id: 'user_patient',
        role: 'patient',
        deviceId: 'patient-device',
        firstName: 'Ahmad',
        lastName: 'Ali',
      },
    ]);

    render(<PatientDashboard />);

    expect(await screen.findByText('Ahmad Ali')).toBeTruthy();
    expect(screen.getByText(formatPatientId({ _id: 'patient_local' }))).toBeTruthy();
    expect(screen.queryByText('patient_local')).toBeNull();
    expect(screen.queryByText('Unknown Patient')).toBeNull();
    expect(repos.patient.getPatientsPage).not.toHaveBeenCalled();
  });
});
