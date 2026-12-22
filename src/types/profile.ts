/**
 * Shared types for the doctor and patient flows.
 */

export type AppRole = 'doctor' | 'patient';

/** Fields collected by the add-patient / patient-registration form. */
export interface PatientProfileFormData {
  firstName: string;
  middleName: string;
  lastName: string;
  dateOfBirth: string;
  gender: string;
  phoneNumber: string;
  email: string;
  address: string;
  medicalHistory: string;
}

/** Fields collected by the profile screens. */
export interface UserProfileFormData {
  firstName: string;
  middleName: string;
  lastName: string;
  dateOfBirth: string;
  gender: string;
  phoneNumber: string;
  email: string;
  address: string;
  licenseNumber: string;
  specialty: string;
  yearsOfExperience: string;
  hospitalClinic: string;
  medicalLicense: string;
  certifications: string;
  bio: string;
}

/** Minimal record shape used by the shared record-detail screen. */
export interface SharedRecordView {
  id: string;
  title: string;
  content: string;
  createdAt: string | Date;
  synced: boolean;
}
