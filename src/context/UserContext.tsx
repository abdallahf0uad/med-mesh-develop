import React, { createContext, useContext, useState, useEffect } from 'react';
import { useDatabase } from './DatabaseContext';
import { User } from '../database/types';
import { UserDocument } from '../database/types/pouchdb';

// Web-compatible UserRole type
type UserRole = 'patient' | 'doctor';

// Convert UserDocument to User interface for backward compatibility
function convertUserDocumentToUser(userDoc: UserDocument | null): User | null {
  if (!userDoc) return null;

  return {
    id: userDoc._id,
    name: userDoc.name,
    role: userDoc.role,
    deviceId: userDoc.deviceId,
    createdAt: userDoc.createdAt,
  };
}

// Convert User to UserDocument for creating/updating
function convertUserToUserDocument(user: Partial<User> & { name: string; role: UserRole; deviceId: string }): Omit<UserDocument, '_id' | '_rev' | 'type' | 'createdAt' | 'updatedAt' | 'createdBy'> {
  return {
    name: user.name,
    role: user.role,
    deviceId: user.deviceId,
    isActive: true,
  };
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
      setCurrentUser(convertUserDocumentToUser(deviceOwner));
    }
  }, [isInitialized, deviceOwner]);

  const createDeviceUser = async (name: string, role: UserRole): Promise<User> => {
    try {
      console.log('Creating device user:', { name, role });
      setIsCreatingUser(true);
      setError(null);

      // Generate a unique device ID
      const deviceId = `device_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

      const userData = {
        name,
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
  };

  const updateUser = async (updates: Partial<User>): Promise<User | null> => {
    if (!currentUser) {
      throw new Error('No current user');
    }

    try {
      setError(null);
      
      // Create update data (excluding fields that shouldn't be updated)
      const updateData: any = {};
      if (updates.name !== undefined) updateData.name = updates.name;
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
  };

  const switchUser = async (userId: string): Promise<boolean> => {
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
  };

  const logout = () => {
    setCurrentUser(null);
    setError(null);
  };

  const refreshUser = async () => {
    try {
      await refreshDbUser();
    } catch (err) {
      console.error('Failed to refresh user:', err);
    }
  };

  // Doctor self-recording methods
  const ensureDoctorPatientProfile = async (): Promise<string | null> => {
    if (!currentUser || currentUser.role !== 'doctor') {
      return null;
    }

    try {
      // Check if doctor already has a patient profile
      const patients = await repositories.patient.getAllPatients();
      const doctorPatient = patients.find(p => p.createdBy === currentUser.id && p.name === currentUser.name);

      if (doctorPatient) {
        console.log('Doctor patient profile already exists:', doctorPatient._id);
        return doctorPatient._id;
      }

      // Create a new patient profile for the doctor
      console.log('Creating patient profile for doctor:', currentUser.name);
      const newPatient = await repositories.patient.createPatient(currentUser.name, currentUser.id);
      console.log('Doctor patient profile created:', newPatient._id);
      
      return newPatient._id;
    } catch (err) {
      console.error('Failed to ensure doctor patient profile:', err);
      throw new Error('Failed to create doctor patient profile');
    }
  };

  const getDoctorPatientId = (): string | null => {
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
  };

  const value: UserContextProps = {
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
  };

  return (
    <UserContext.Provider value={value}>
      {children}
    </UserContext.Provider>
  );
};