import React from 'react';
import { Alert } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';

const mockReplace = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: mockReplace, back: jest.fn() }),
  useLocalSearchParams: () => ({}),
  useFocusEffect: () => {},
  Stack: { Screen: () => null },
}));

const mockSignOut = jest.fn();
jest.mock('../../src/context/AuthContext', () => ({
  useAuth: () => ({ signOut: mockSignOut }),
}));

const mockRepositories = {
  patient: {
    getPatientsPage: jest.fn(async () => ({
      items: [{ _id: 'patient_a', firstName: 'Sara', lastName: 'Ahmad', createdBy: 'dev' }],
      nextCursor: null,
      hasMore: false,
    })),
    getPatientByCreatedBy: jest.fn(async () => ({
      _id: 'patient_a',
      firstName: 'Sara',
      lastName: 'Ahmad',
      createdBy: 'dev',
    })),
    searchPatientsPage: jest.fn(),
  },
  user: {
    getAllUsers: jest.fn(async () => [
      { _id: 'user_patient', role: 'patient', firstName: 'Sara', lastName: 'Ahmad', deviceId: 'dev' },
    ]),
  },
};

jest.mock('../../src/hooks/useDatabase', () => ({
  useDatabase: () => ({
    currentUser: { firstName: 'Ali', lastName: 'Hassan', deviceId: 'dev' },
    deviceOwner: { firstName: 'Ali', lastName: 'Hassan', deviceId: 'dev' },
    repositories: mockRepositories,
    isInitialized: true,
  }),
}));

import DoctorDashboard from '../../app/doctor/dashboard';
import PatientDashboard from '../../app/patient';

function confirmLogout() {
  return jest
    .spyOn(Alert, 'alert')
    .mockImplementation((_title, _message, buttons) => {
      buttons?.find((button) => button.text === 'Log Out')?.onPress?.();
    });
}

describe('dashboard logout', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('signs the doctor out and returns to onboarding after confirmation', () => {
    const alertSpy = confirmLogout();
    render(<DoctorDashboard />);

    fireEvent.press(screen.getByText('Log Out'));

    expect(alertSpy).toHaveBeenCalled();
    expect(mockSignOut).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith('/onboarding');
    alertSpy.mockRestore();
  });

  it('signs the patient out and returns to onboarding after confirmation', async () => {
    const alertSpy = confirmLogout();
    render(<PatientDashboard />);
    expect(await screen.findByText('Sara Ahmad')).toBeTruthy();

    fireEvent.press(screen.getByText('Log Out'));

    expect(alertSpy).toHaveBeenCalled();
    expect(mockSignOut).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith('/onboarding');
    alertSpy.mockRestore();
  });

  it('does not sign out when the dialog is dismissed', () => {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    render(<DoctorDashboard />);

    fireEvent.press(screen.getByText('Log Out'));

    expect(alertSpy).toHaveBeenCalled();
    expect(mockSignOut).not.toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalled();
    alertSpy.mockRestore();
  });
});

