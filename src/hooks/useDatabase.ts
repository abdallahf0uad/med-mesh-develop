import React from 'react';
import { useDatabase as useDatabaseContext } from '../context/DatabaseContext';
import {
  PouchUserRepository,
  PouchPatientRepository,
  PouchMedicalRecordRepository,
} from '../database/repositories';

// Enhanced database hook with repository access
export const useDatabase = () => {
  const context = useDatabaseContext();

  if (!context) {
    throw new Error('useDatabase must be used within a DatabaseProvider');
  }

  // Create repositories only once when database is initialized
  // Use React's useCallback to memoize and prevent recreation on every render
  const repositories = React.useMemo(() => {
    return context.isInitialized ? {
      user: new PouchUserRepository(),
      patient: new PouchPatientRepository(),
      medicalRecord: new PouchMedicalRecordRepository(),
    } : null;
  }, [context.isInitialized]);

  return {
    ...context,
    // Add repository access
    repositories,
  };
};