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
    },
    user: { getAllUsers: jest.fn() },
    medicalRecord: { getRecordsByPatientPage: jest.fn() },
  };
  return {
    useDatabase: () => ({ repositories, isInitialized: true }),
    __repos: repositories,
  };
});

import SearchPatient from '../../app/doctor/search-patient';
import MedicalRecordsScreen from '../../app/patient/medical-records';

const { __repos: repos } = require('../../src/hooks/useDatabase') as any;

describe('list screens', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    repos.patient.getPatientCount.mockResolvedValue(2);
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
      { _id: 'user_patient', role: 'patient', firstName: 'Ahmad', lastName: 'Ali' },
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
  });

  it('patient medical records shows the empty state', async () => {
    repos.user.getAllUsers.mockResolvedValue([
      { _id: 'user_patient', role: 'patient', firstName: 'Ahmad', lastName: 'Ali' },
    ]);
    repos.medicalRecord.getRecordsByPatientPage.mockResolvedValue({
      items: [],
      nextCursor: null,
      hasMore: false,
    });

    render(<MedicalRecordsScreen />);

    expect(await screen.findByText('No medical records found')).toBeTruthy();
  });
});
