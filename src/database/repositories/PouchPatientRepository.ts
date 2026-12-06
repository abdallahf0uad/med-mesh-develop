import { StorageService } from '../services/StorageService';
import {
  PatientDocument,
  PageOptions,
  PagedResult,
} from '../types/pouchdb';
import { Patient } from '../types';
import {
  buildPatientSearchName,
  normalizeSearchText,
} from '../../utils/patientSearch';
import { toIsoDateString } from '../../utils/dates';

export class PouchPatientRepository {
  private storage: StorageService;

  constructor() {
    this.storage = StorageService.getInstance();
  }

  
  async getPatientRecordCount(patientId: string): Promise<number> {
    try {
      const storage = this.storage;
      
      const records = await storage.findDocuments(
        { 
          type: 'medical_record',
          patientId: patientId 
        }
      );

      return records.length;
    } catch (error) {
      console.error('Failed to get patient record count:', error);
      throw new Error('Failed to get patient record count');
    }
  }

  async addPatientIdentifier(patientId: string, identifier: { type: string; value: string }): Promise<PatientDocument> {
    try {
      const storage = this.storage;
      const patient = await storage.getDocument<PatientDocument>(patientId);
      
      if (!patient) {
        throw new Error('Patient not found');
      }

      // Check if identifier already exists
      const identifierExists = patient.patientIdentifiers.some(
        existing => existing.type === identifier.type && existing.value === identifier.value
      );

      if (identifierExists) {
        throw new Error('Patient identifier already exists');
      }

      const updatedPatient = {
        ...patient,
        patientIdentifiers: [...patient.patientIdentifiers, identifier],
        updatedAt: new Date(),
      };

      return await storage.updateDocument<PatientDocument>(patientId, updatedPatient as unknown as PatientDocument);
    } catch (error) {
      console.error('Failed to add patient identifier:', error);
      if (error instanceof Error && error.message.includes('already exists')) {
        throw error;
      }
      throw new Error('Failed to add patient identifier');
    }
  }

  async removePatientIdentifier(patientId: string, identifierType: string, identifierValue: string): Promise<PatientDocument> {
    try {
      const storage = this.storage;
      const patient = await storage.getDocument<PatientDocument>(patientId);
      
      if (!patient) {
        throw new Error('Patient not found');
      }

      const updatedIdentifiers = patient.patientIdentifiers.filter(
        identifier => !(identifier.type === identifierType && identifier.value === identifierValue)
      );

      if (updatedIdentifiers.length === patient.patientIdentifiers.length) {
        throw new Error('Patient identifier not found');
      }

      const updatedPatient = {
        ...patient,
        patientIdentifiers: updatedIdentifiers,
        updatedAt: new Date(),
      };

      return await storage.updateDocument(patientId, updatedPatient);
    } catch (error) {
      console.error('Failed to remove patient identifier:', error);
      if (error instanceof Error && error.message.includes('not found')) {
        throw error;
      }
      throw new Error('Failed to remove patient identifier');
    }
  }

  // Standard interface methods with different signatures - overload the PouchDB methods
  async createPatient(firstName: string, lastName: string, createdBy: string, middleName?: string): Promise<Patient>;
  async createPatient(patientData: Omit<PatientDocument, '_id' | '_rev' | 'type' | 'createdAt' | 'updatedAt' | 'contentHash' | 'recordCount'>): Promise<PatientDocument>;
  async createPatient(firstNameOrData: string | any, lastName?: string, createdBy?: string, middleName?: string): Promise<Patient | PatientDocument> {
    // Check if this is the standard interface call
    if (typeof firstNameOrData === 'string' && lastName && createdBy) {
      const patientDoc = await this.createPatientPouch({
        firstName: firstNameOrData,
        lastName,
        middleName,
        createdBy,
        patientIdentifiers: [],
      });

      // Convert PatientDocument to Patient interface
      return {
        id: patientDoc._id,
        firstName: patientDoc.firstName,
        middleName: patientDoc.middleName,
        lastName: patientDoc.lastName,
        dateOfBirth: patientDoc.dateOfBirth,
        createdAt: patientDoc.createdAt,
        createdBy: patientDoc.createdBy,
      };
    } else {
      // PouchDB interface call
      return await this.createPatientPouch(firstNameOrData);
    }
  }

  private async createPatientPouch(patientData: Omit<PatientDocument, '_id' | '_rev' | 'type' | 'createdAt' | 'updatedAt' | 'contentHash' | 'recordCount'>): Promise<PatientDocument> {
    try {
      const storage = this.storage;

      // Store a date-only ISO string: a raw Date serialises with a UTC
      // offset and can shift the calendar day when read back on a device.
      const normalisedPatientData = patientData.dateOfBirth
        ? {
            ...patientData,
            dateOfBirth: toIsoDateString(patientData.dateOfBirth) as any,
          }
        : patientData;

      return await storage.createDocument({
        type: 'patient',
        recordCount: 0,
        ...normalisedPatientData,
        searchName: buildPatientSearchName(normalisedPatientData),
      });
    } catch (error) {
      console.error('Failed to create patient:', error);
      throw new Error('Failed to create patient');
    }
  }

  async getPatient(id: string): Promise<Patient | null>;
  async getPatient(id: string): Promise<PatientDocument | null>;
  async getPatient(id: string): Promise<Patient | PatientDocument | null> {
    const patientDoc = await this.getPatientPouch(id);
    if (!patientDoc) return null;

    // Return PatientDocument interface - callers can cast as needed
    return patientDoc;
  }

  private async getPatientPouch(id: string): Promise<PatientDocument | null> {
    try {
      const storage = this.storage;
      return await storage.getDocument<PatientDocument>(id);
    } catch (error) {
      console.error('Failed to get patient:', error);
      throw new Error('Failed to get patient');
    }
  }

  async getAllPatients(): Promise<Patient[]>;
  async getAllPatients(): Promise<PatientDocument[]>;
  async getAllPatients(): Promise<Patient[] | PatientDocument[]> {
    const patientDocs = await this.getAllPatientsPouch();
    // Return PatientDocument interface - callers can cast as needed
    return patientDocs;
  }

  private async getAllPatientsPouch(): Promise<PatientDocument[]> {
    try {
      const storage = this.storage;
      const patients = await storage.findDocuments<PatientDocument>(
        { type: 'patient' }
      );
      // Sort in memory instead of using PouchDB sort to avoid index issues
      return patients.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } catch (error) {
      console.error('Failed to get all patients:', error);
      throw new Error('Failed to get all patients');
    }
  }

  async updatePatient(id: string, updates: Partial<Patient>): Promise<Patient | null>;
  async updatePatient(id: string, updates: Partial<PatientDocument>): Promise<PatientDocument>;
  async updatePatient(id: string, updates: Partial<Patient> | Partial<PatientDocument>): Promise<Patient | PatientDocument | null> {
    const updatedDoc = await this.updatePatientPouch(id, updates);
    if (!updatedDoc) return null;

    return updatedDoc;
  }

  private async updatePatientPouch(id: string, updates: Partial<PatientDocument>): Promise<PatientDocument> {
    try {
      const storage = this.storage;

      // Create new version instead of updating existing one
      const existingPatient = await storage.getDocument<PatientDocument>(id);
      if (!existingPatient) {
        throw new Error('Patient not found');
      }

      const updatedPatient = {
        ...existingPatient,
        ...updates,
        updatedAt: new Date(),
      };

      // Keep the search key in sync when the name changes.
      if (
        updates.firstName !== undefined ||
        updates.middleName !== undefined ||
        updates.lastName !== undefined
      ) {
        updatedPatient.searchName = buildPatientSearchName(updatedPatient);
      }

      const result = await storage.updateDocument(id, updatedPatient);
      return result;
    } catch (error) {
      console.error('Failed to update patient:', error);
      throw new Error('Failed to update patient');
    }
  }

  async deletePatient(id: string): Promise<boolean> {
    try {
      const storage = this.storage;

      // Check if patient has any medical records
      const records = await storage.findDocuments(
        {
          type: 'medical_record',
          patientId: id
        }
      );

      if (records.length > 0) {
        throw new Error('Cannot delete patient with existing medical records');
      }

      return await storage.deleteDocument(id);
    } catch (error) {
      console.error('Failed to delete patient:', error);
      if (error instanceof Error && error.message.includes('Cannot delete patient')) {
        throw error;
      }
      throw new Error('Failed to delete patient');
    }
  }

  async searchPatients(query: string): Promise<Patient[]>;
  async searchPatients(query: string): Promise<PatientDocument[]>;
  async searchPatients(query: string): Promise<Patient[] | PatientDocument[]> {
    const patientDocs = await this.searchPatientsPouch(query);
    return patientDocs;
  }

  private async searchPatientsPouch(query: string): Promise<PatientDocument[]> {
    try {
      const storage = this.storage;

      // Search by name or patient identifiers
      const searchRegex = new RegExp(query, 'i');

      const patients = await storage.findDocuments<PatientDocument>(
        { type: 'patient' }
      );

      return patients.filter(patient => {
        const fullName = `${patient.firstName} ${patient.middleName ? patient.middleName + ' ' : ''}${patient.lastName}`;
        return searchRegex.test(fullName) ||
          searchRegex.test(patient.firstName) ||
          searchRegex.test(patient.lastName) ||
          (patient.middleName && searchRegex.test(patient.middleName)) ||
          patient.patientIdentifiers.some(identifier =>
            searchRegex.test(identifier.value)
          );
      });
    } catch (error) {
      console.error('Failed to search patients:', error);
      throw new Error('Failed to search patients');
    }
  }

  /**
   * Returns one page of patients ordered by document id. Only the requested
   * page is read; the screen keeps the pages it already showed.
   */
  async getPatientsPage(options: PageOptions = {}): Promise<PagedResult<PatientDocument>> {
    try {
      const page = await this.storage.getAllDocsPage<PatientDocument>({
        prefix: 'patient_',
        limit: options.limit ?? 20,
        startAfterId: options.cursor ?? null,
      });

      return {
        items: page.docs,
        nextCursor: page.lastId,
        hasMore: page.hasMore && !!page.lastId,
      };
    } catch (error) {
      console.error('Failed to get patients page:', error);
      throw new Error('Failed to get patients page');
    }
  }

  /**
   * Index-backed name search. `searchName` is a normalised full name, so the
   * `$gte`/`$lt` range is a prefix match served by `patient-search-index`.
   */
  async searchPatientsPage(
    query: string,
    options: PageOptions = {}
  ): Promise<PagedResult<PatientDocument>> {
    const normalized = normalizeSearchText(query);
    if (!normalized) {
      return this.getPatientsPage(options);
    }

    try {
      const page = await this.storage.findDocumentsPage<PatientDocument>(
        {
          type: 'patient',
          searchName: {
            $gte: normalized,
            $lt: `${normalized}\ufff0`,
          },
        },
        {
          limit: options.limit ?? 20,
          bookmark: options.cursor ?? null,
          // PouchDB-find cannot combine a range selector with `sort` on a
          // non-leading index field. The index already returns searchName
          // order, which is what we want here.
          useIndex: ['patients', 'patient-search-index'],
        }
      );

      return {
        items: page.docs,
        nextCursor: page.bookmark,
        hasMore: page.hasMore && !!page.bookmark,
      };
    } catch (error) {
      console.error('Failed to search patients page:', error);
      throw new Error('Failed to search patients page');
    }
  }

  async getPatientCount(): Promise<number> {
    try {
      const storage = this.storage;

      // Get all patient documents - this will be subject to PouchDB's default limit
      // but we're using it specifically for counting purposes
      const patients = await storage.findDocuments<PatientDocument>(
        { type: 'patient' },
        {
          fields: ['_id'], // Only fetch IDs for efficiency
          limit: 10000 // Set a high limit to get as many as possible
        }
      );

      return patients.length;
    } catch (error) {
      console.error('Failed to get patient count:', error);
      throw new Error('Failed to get patient count');
    }
  }
}