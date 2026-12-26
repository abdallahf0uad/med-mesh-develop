import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useDatabase } from './DatabaseContext';
import { User } from '../database/types';
import { PatientDocument } from '../database/types/pouchdb';
import { generateDeviceNumber } from '../utils/deviceNumber';

// Web-compatible UserRole type
type UserRole = 'patient' | 'doctor';

// Split a single full-name string into first / middle / last parts
function splitFullName(name: string): { firstName: string; middleName?: string; lastName: string } {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) {
    return { firstName: parts[0] || '', lastName: '' };
  }
  if (parts.length === 2) {
    return { firstName: parts[0], lastName: parts[1] };
  }
  return {
    firstName: parts[0],
    middleName: parts.slice(1, -1).join(' '),
    lastName: parts[parts.length - 1],
  };
}

// Display name for a user
function fullNameOf(user: Pick<User, 'firstName' | 'middleName' | 'lastName'>): string {
  return [user.firstName, user.middleName, user.lastName].filter(Boolean).join(' ');
}

interface UserContextProps {
  currentUser: User | null;
  isDeviceSetup: boolean;
  isCreatingUser: boolean;
  error: string | null;
  createDeviceUser: (name: string, role: 'patient' | 'doctor') => Promise<User>;
  updateUser: (updates: Partial<User>) => Promise<User | null>;
  switchUser: (userId: string) => Promise<boolean>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  // Doctor self-recording
  ensureDoctorPatientProfile: () => Promise<string | null>; // Returns patient ID
  getDoctorPatientId: () => string | null;
}

const UserContext = createContext<UserContextProps | undefined>(undefined);

export const useUser = () => {
  const context = useContext(UserContext);
  if (!context) {
    throw new Error('useUser must be used within a UserProvider');
  }
  return context;
};

export const UserProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { deviceOwner, isDeviceSetup, isInitialized, refreshCurrentUser: refreshDbUser, repositories } = useDatabase();
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isCreatingUser, setIsCreatingUser] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isInitialized && deviceOwner) {
      setCurrentUser(deviceOwner);
    }
  }, [isInitialized, deviceOwner]);

  const createDeviceUser = useCallback(async (name: string, role: UserRole): Promise<User> => {
    try {
      console.log('Creating device user:', { name, role });
      setIsCreatingUser(true);
      setError(null);

      // Generate a unique device ID
      const deviceId = generateDeviceNumber();

      const userData = {
        ...splitFullName(name),
        role,
        deviceId,
      };

      console.log('User data:', userData);
      const user = await repositories.user.createOrUpdateUser(userData);
      console.log('User created:', user);
      setCurrentUser(user);

      // Refresh database context
      console.log('Refreshing database context...');
      await refreshDbUser();
      console.log('Database context refreshed');

      return user;
    } catch (err) {
      console.error('Failed to create user:', err);
      const errorMessage = err instanceof Error ? err.message : 'Failed to create user';
      setError(errorMessage);
      throw new Error(errorMessage);
    } finally {
      setIsCreatingUser(false);
    }
  }, [repositories, refreshDbUser]);

  const updateUser = useCallback(async (updates: Partial<User>): Promise<User | null> => {
    if (!currentUser) {
      throw new Error('No current user');
    }

    try {
      setError(null);

      // Create update data (excluding fields that shouldn't be updated)
      const updateData: Partial<User> = {};
      if (updates.firstName !== undefined) updateData.firstName = updates.firstName;
      if (updates.middleName !== undefined) updateData.middleName = updates.middleName;
      if (updates.lastName !== undefined) updateData.lastName = updates.lastName;
      if (updates.role !== undefined) updateData.role = updates.role;

      const updatedUser = await repositories.user.createOrUpdateUser({
        ...currentUser,
        ...updateData,
      });
      setCurrentUser(updatedUser);
      await refreshDbUser();
      return updatedUser;
    } catch (err) {
      console.error('Failed to update user:', err);
      const errorMessage = err instanceof Error ? err.message : 'Failed to update user';
      setError(errorMessage);
      throw new Error(errorMessage);
    }
  }, [currentUser, repositories, refreshDbUser]);

  const switchUser = useCallback(async (userId: string): Promise<boolean> => {
    try {
      setError(null);
      // Since we only have one user per device, this method doesn't make much sense
      // but we'll keep it for compatibility
      const user = await repositories.user.getDeviceUser();
      if (user && user.id === userId) {
        setCurrentUser(user);
        return true;
      }
      return false;
    } catch (err) {
      console.error('Failed to switch user:', err);
      const errorMessage = err instanceof Error ? err.message : 'Failed to switch user';
      setError(errorMessage);
      return false;
    }
  }, [repositories]);

  const logout = useCallback(() => {
    setCurrentUser(null);
    setError(null);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      await refreshDbUser();
    } catch (err) {
      console.error('Failed to refresh user:', err);
    }
  }, [refreshDbUser]);

  // Doctor self-recording methods
  const ensureDoctorPatientProfile = useCallback(async (): Promise<string | null> => {
    if (!currentUser || currentUser.role !== 'doctor') {
      return null;
    }

    try {
      // Check if doctor already has a patient profile
      const patients = (await repositories.patient.getAllPatients()) as unknown as PatientDocument[];
      const doctorPatient = patients.find(
        p => p.createdBy === currentUser.id &&
          p.firstName === currentUser.firstName &&
          p.lastName === currentUser.lastName
      );

      if (doctorPatient) {
        console.log('Doctor patient profile already exists:', doctorPatient._id);
        return doctorPatient._id;
      }

      // Create a new patient profile for the doctor
      console.log('Creating patient profile for doctor:', fullNameOf(currentUser));
      const newPatient = await repositories.patient.createPatient(
        currentUser.firstName,
        currentUser.lastName,
        currentUser.id,
        currentUser.middleName,
      );
      console.log('Doctor patient profile created:', newPatient.id);

      return newPatient.id;
    } catch (err) {
      console.error('Failed to ensure doctor patient profile:', err);
      throw new Error('Failed to create doctor patient profile');
    }
  }, [currentUser, repositories]);

  const getDoctorPatientId = useCallback((): string | null => {
    if (!currentUser || currentUser.role !== 'doctor') {
      return null;
    }

    // For now, we'll use a simple naming convention
    // In a real implementation, this would be stored in MMKV or another key-value store
    try {
      const doctorPatientKey = `doctor_patient_${currentUser.id}`;
      return localStorage.getItem(doctorPatientKey);
    } catch {
      return null;
    }
  }, [currentUser]);

  const value = useMemo<UserContextProps>(
    () => ({
      currentUser,
      isDeviceSetup,
      isCreatingUser,
      error,
      createDeviceUser,
      updateUser,
      switchUser,
      logout,
      refreshUser,
      ensureDoctorPatientProfile,
      getDoctorPatientId,
    }),
    [
      currentUser,
      isDeviceSetup,
      isCreatingUser,
      error,
      createDeviceUser,
      updateUser,
      switchUser,
      logout,
      refreshUser,
      ensureDoctorPatientProfile,
      getDoctorPatientId,
    ]
  );

  return (
    <UserContext.Provider value={value}>
      {children}
    </UserContext.Provider>
  );
};
