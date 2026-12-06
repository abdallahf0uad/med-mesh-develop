import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { StorageService } from '../database/services/StorageService';
import { PouchUserRepository, PouchPatientRepository, PouchMedicalRecordRepository } from '../database/repositories';
import { User } from '../database/types';

interface DatabaseContextProps {
  isInitialized: boolean;
  isInitializing: boolean;
  error: string | null;
  currentUser: User | null;
  deviceOwner: User | null;
  isDeviceSetup: boolean;
  initializeDatabase: () => Promise<void>;
  setCurrentUser: (user: User | null) => void;
  refreshCurrentUser: () => Promise<void>;
  repositories: {
    user: PouchUserRepository;
    patient: PouchPatientRepository;
    medicalRecord: PouchMedicalRecordRepository;
  };
}

const DatabaseContext = createContext<DatabaseContextProps | undefined>(undefined);

export const useDatabase = () => {
  const context = useContext(DatabaseContext);
  if (!context) {
    throw new Error('useDatabase must be used within a DatabaseProvider');
  }
  return context;
};

export const DatabaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isInitialized, setIsInitialized] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [deviceOwner, setDeviceOwner] = useState<User | null>(null);
  const [isDeviceSetup, setIsDeviceSetup] = useState(false);
  const [userRepository, setUserRepository] = useState<PouchUserRepository | null>(null);
  const [patientRepository, setPatientRepository] = useState<PouchPatientRepository | null>(null);
  const [medicalRecordRepository, setMedicalRecordRepository] = useState<PouchMedicalRecordRepository | null>(null);

  const initializeDatabase = useCallback(async () => {
    try {
      setIsInitializing(true);
      setError(null);

      // Initialize database connection with platform-appropriate storage
      const storageService = StorageService.getInstance();
      await storageService.initialize();

      console.log(`Database initialized successfully using ${storageService.getPlatform()} storage`);

      // Create repositories after database is initialized
      const userRepo = new PouchUserRepository();
      const patientRepo = new PouchPatientRepository();
      const medicalRecordRepo = new PouchMedicalRecordRepository();
      setUserRepository(userRepo);
      setPatientRepository(patientRepo);
      setMedicalRecordRepository(medicalRecordRepo);

      // Check if device is already setup
      const owner = await userRepo.getDeviceUser();
      setDeviceOwner(owner);
      setIsDeviceSetup(owner !== null);
      setCurrentUser(owner);

      setIsInitialized(true);
      console.log('Database context initialized successfully');
    } catch (err) {
      console.error('Database initialization failed:', err);
      setError(err instanceof Error ? err.message : 'Database initialization failed');
    } finally {
      setIsInitializing(false);
    }
  }, []);

  const refreshCurrentUser = useCallback(async () => {
    if (!userRepository) return;

    try {
      const owner = await userRepository.getDeviceUser();
      setDeviceOwner(owner);
      setIsDeviceSetup(owner !== null);
      setCurrentUser(owner);
    } catch (err) {
      console.error('Failed to refresh current user:', err);
    }
  }, [userRepository]);

  useEffect(() => {
    initializeDatabase();
  }, [initializeDatabase]);

  // Created once per repository instance so consumers never see a new object
  // on unrelated renders.
  const repositories = useMemo(
    () => ({
      user: userRepository ?? new PouchUserRepository(),
      patient: patientRepository ?? new PouchPatientRepository(),
      medicalRecord: medicalRecordRepository ?? new PouchMedicalRecordRepository(),
    }),
    [userRepository, patientRepository, medicalRecordRepository]
  );

  const value = useMemo<DatabaseContextProps>(
    () => ({
      isInitialized,
      isInitializing,
      error,
      currentUser,
      deviceOwner,
      isDeviceSetup,
      initializeDatabase,
      setCurrentUser,
      refreshCurrentUser,
      repositories,
    }),
    [
      isInitialized,
      isInitializing,
      error,
      currentUser,
      deviceOwner,
      isDeviceSetup,
      initializeDatabase,
      refreshCurrentUser,
      repositories,
    ]
  );

  return (
    <DatabaseContext.Provider value={value}>
      {children}
    </DatabaseContext.Provider>
  );
};
