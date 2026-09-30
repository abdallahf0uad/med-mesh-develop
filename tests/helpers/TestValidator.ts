import { User, Patient, MedicalRecord, SyncOperation } from '../../src/database/types';
import { TestDatabase } from './TestDatabase';

interface ValidationResult {
  isValid: boolean;
  issues: string[];
  warnings: string[];
  statistics: any;
}

interface DataIntegrityRule {
  name: string;
  description: string;
  validate: (data: any) => ValidationResult;
}

export class TestValidator {
  private rules: DataIntegrityRule[] = [];

  constructor() {
    this.initializeRules();
  }

  private initializeRules(): void {
    this.rules = [
      // User validation rules
      {
        name: 'User ID Uniqueness',
        description: 'All users must have unique IDs',
        validate: (data: { users: User[] }) => {
          const ids = data.users.map(u => u.id);
          const uniqueIds = new Set(ids);
          const duplicateIds = ids.filter((id, index) => ids.indexOf(id) !== index);

          return {
            isValid: duplicateIds.length === 0,
            issues: duplicateIds.map(id => `Duplicate user ID: ${id}`),
            warnings: [],
            statistics: { totalUsers: data.users.length, uniqueUserIds: uniqueIds.size }
          };
        }
      },

      {
        name: 'User Role Validation',
        description: 'All users must have valid roles (patient or doctor)',
        validate: (data: { users: User[] }) => {
          const validRoles = ['patient', 'doctor'];
          const invalidRoles = data.users
            .filter(u => !validRoles.includes(u.role))
            .map(u => `User ${u.id} has invalid role: ${u.role}`);

          return {
            isValid: invalidRoles.length === 0,
            issues: invalidRoles,
            warnings: [],
            statistics: {
              totalUsers: data.users.length,
              patients: data.users.filter(u => u.role === 'patient').length,
              doctors: data.users.filter(u => u.role === 'doctor').length
            }
          };
        }
      },

      {
        name: 'User Required Fields',
        description: 'All users must have required fields populated',
        validate: (data: { users: User[] }) => {
          const issues: string[] = [];

          data.users.forEach(user => {
            if (!user.name || user.name.trim() === '') {
              issues.push(`User ${user.id} has empty name`);
            }
            if (!user.deviceId || user.deviceId.trim() === '') {
              issues.push(`User ${user.id} has empty device ID`);
            }
            if (!user.createdAt) {
              issues.push(`User ${user.id} has no creation date`);
            }
          });

          return {
            isValid: issues.length === 0,
            issues,
            warnings: [],
            statistics: { usersWithMissingFields: issues.length }
          };
        }
      },

      // Patient validation rules
      {
        name: 'Patient ID Uniqueness',
        description: 'All patients must have unique IDs',
        validate: (data: { patients: Patient[] }) => {
          const ids = data.patients.map(p => p.id);
          const uniqueIds = new Set(ids);
          const duplicateIds = ids.filter((id, index) => ids.indexOf(id) !== index);

          return {
            isValid: duplicateIds.length === 0,
            issues: duplicateIds.map(id => `Duplicate patient ID: ${id}`),
            warnings: [],
            statistics: { totalPatients: data.patients.length, uniquePatientIds: uniqueIds.size }
          };
        }
      },

      {
        name: 'Patient Created By Validation',
        description: 'All patients must have a valid created by user ID',
        validate: (data: { patients: Patient[]; users: User[] }) => {
          const userIds = new Set(data.users.map(u => u.id));
          const invalidCreatedBy = data.patients
            .filter(p => !p.createdBy || !userIds.has(p.createdBy))
            .map(p => `Patient ${p.id} has invalid created by: ${p.createdBy}`);

          return {
            isValid: invalidCreatedBy.length === 0,
            issues: invalidCreatedBy,
            warnings: [],
            statistics: {
              totalPatients: data.patients.length,
              patientsWithValidCreator: data.patients.filter(p => p.createdBy && userIds.has(p.createdBy)).length
            }
          };
        }
      },

      {
        name: 'Patient Date of Birth Validation',
        description: 'Patient date of birth should be in the past',
        validate: (data: { patients: Patient[] }) => {
          const now = new Date();
          const invalidDates = data.patients
            .filter(p => p.dateOfBirth && p.dateOfBirth >= now)
            .map(p => `Patient ${p.id} has future date of birth: ${p.dateOfBirth}`);

          return {
            isValid: invalidDates.length === 0,
            issues: invalidDates,
            warnings: [],
            statistics: {
              totalPatients: data.patients.length,
              patientsWithBirthDate: data.patients.filter(p => p.dateOfBirth).length,
              patientsWithValidBirthDate: data.patients.filter(p => p.dateOfBirth && p.dateOfBirth < now).length
            }
          };
        }
      },

      // Medical Record validation rules
      {
        name: 'Medical Record ID Uniqueness',
        description: 'All medical records must have unique IDs',
        validate: (data: { medicalRecords: MedicalRecord[] }) => {
          const ids = data.medicalRecords.map(r => r.id);
          const uniqueIds = new Set(ids);
          const duplicateIds = ids.filter((id, index) => ids.indexOf(id) !== index);

          return {
            isValid: duplicateIds.length === 0,
            issues: duplicateIds.map(id => `Duplicate medical record ID: ${id}`),
            warnings: [],
            statistics: { totalRecords: data.medicalRecords.length, uniqueRecordIds: uniqueIds.size }
          };
        }
      },

      {
        name: 'Medical Record Patient Reference',
        description: 'All medical records must reference valid patients',
        validate: (data: { medicalRecords: MedicalRecord[]; patients: Patient[] }) => {
          const patientIds = new Set(data.patients.map(p => p.id));
          const orphanedRecords = data.medicalRecords
            .filter(r => !patientIds.has(r.patientId))
            .map(r => `Medical record ${r.id} references non-existent patient: ${r.patientId}`);

          return {
            isValid: orphanedRecords.length === 0,
            issues: orphanedRecords,
            warnings: [],
            statistics: {
              totalRecords: data.medicalRecords.length,
              orphanedRecords: orphanedRecords.length,
              validRecords: data.medicalRecords.length - orphanedRecords.length
            }
          };
        }
      },

      {
        name: 'Medical Record Author Reference',
        description: 'All medical records must reference valid authors',
        validate: (data: { medicalRecords: MedicalRecord[]; users: User[] }) => {
          const userIds = new Set(data.users.map(u => u.id));
          const invalidAuthors = data.medicalRecords
            .filter(r => !userIds.has(r.authorId))
            .map(r => `Medical record ${r.id} references non-existent author: ${r.authorId}`);

          return {
            isValid: invalidAuthors.length === 0,
            issues: invalidAuthors,
            warnings: [],
            statistics: {
              totalRecords: data.medicalRecords.length,
              recordsWithValidAuthor: data.medicalRecords.filter(r => userIds.has(r.authorId)).length
            }
          };
        }
      },

      {
        name: 'Medical Record Type Validation',
        description: 'All medical records must have valid record types',
        validate: (data: { medicalRecords: MedicalRecord[] }) => {
          const validTypes = ['diagnosis', 'prescription', 'test', 'note'];
          const invalidTypes = data.medicalRecords
            .filter(r => !validTypes.includes(r.recordType))
            .map(r => `Medical record ${r.id} has invalid type: ${r.recordType}`);

          return {
            isValid: invalidTypes.length === 0,
            issues: invalidTypes,
            warnings: [],
            statistics: {
              totalRecords: data.medicalRecords.length,
              recordsByType: validTypes.reduce((acc, type) => {
                acc[type] = data.medicalRecords.filter(r => r.recordType === type).length;
                return acc;
              }, {} as Record<string, number>)
            }
          };
        }
      },

      {
        name: 'Medical Record Content Validation',
        description: 'All medical records must have non-empty content',
        validate: (data: { medicalRecords: MedicalRecord[] }) => {
          const emptyContent = data.medicalRecords
            .filter(r => !r.content || r.content.trim() === '')
            .map(r => `Medical record ${r.id} has empty content`);

          return {
            isValid: emptyContent.length === 0,
            issues: emptyContent,
            warnings: [],
            statistics: {
              totalRecords: data.medicalRecords.length,
              recordsWithContent: data.medicalRecords.filter(r => r.content && r.content.trim() !== '').length
            }
          };
        }
      },

      {
        name: 'Content Hash Consistency',
        description: 'Content hashes should be consistent for identical content',
        validate: (data: { medicalRecords: MedicalRecord[] }) => {
          const contentToHashes = new Map<string, Set<string>>();

          data.medicalRecords.forEach(record => {
            if (record.content) {
              if (!contentToHashes.has(record.content)) {
                contentToHashes.set(record.content, new Set());
              }
              contentToHashes.get(record.content)!.add(record.contentHash);
            }
          });

          const inconsistentHashes: string[] = [];
          contentToHashes.forEach((hashes, content) => {
            if (hashes.size > 1) {
              inconsistentHashes.push(`Content "${content.substring(0, 50)}..." has ${hashes.size} different hashes`);
            }
          });

          return {
            isValid: inconsistentHashes.length === 0,
            issues: inconsistentHashes,
            warnings: [],
            statistics: {
              totalRecords: data.medicalRecords.length,
              uniqueContents: contentToHashes.size,
              inconsistentHashes: inconsistentHashes.length
            }
          };
        }
      },

      // Sync Operation validation rules
      {
        name: 'Sync Operation Patient References',
        description: 'Sync operations must reference valid patients',
        validate: (data: { syncOperations?: SyncOperation[]; patients: Patient[] }) => {
          if (!data.syncOperations || data.syncOperations.length === 0) {
            return { isValid: true, issues: [], warnings: [], statistics: { syncOperations: 0 } };
          }

          const patientIds = new Set(data.patients.map(p => p.id));
          const invalidReferences: string[] = [];

          data.syncOperations.forEach(op => {
            if (!patientIds.has(op.fromPatientId)) {
              invalidReferences.push(`Sync operation ${op.id} references non-existent from-patient: ${op.fromPatientId}`);
            }
            if (op.toPatientId && !patientIds.has(op.toPatientId)) {
              invalidReferences.push(`Sync operation ${op.id} references non-existent to-patient: ${op.toPatientId}`);
            }
          });

          return {
            isValid: invalidReferences.length === 0,
            issues: invalidReferences,
            warnings: [],
            statistics: {
              totalSyncOperations: data.syncOperations.length,
              invalidReferences: invalidReferences.length
            }
          };
        }
      },

      {
        name: 'Data Consistency Check',
        description: 'Cross-entity data consistency validation',
        validate: (data: { users: User[]; patients: Patient[]; medicalRecords: MedicalRecord[] }) => {
          const warnings: string[] = [];
          const userIds = new Set(data.users.map(u => u.id));
          const patientIds = new Set(data.patients.map(p => p.id));

          // Check for patients without medical records
          const patientsWithoutRecords = data.patients.filter(p =>
            !data.medicalRecords.some(r => r.patientId === p.id)
          );

          if (patientsWithoutRecords.length > 0) {
            warnings.push(`${patientsWithoutRecords.length} patients have no medical records`);
          }

          // Check for users without associated data
          const activeUsers = new Set<string>();
          data.patients.forEach(p => activeUsers.add(p.createdBy));
          data.medicalRecords.forEach(r => activeUsers.add(r.authorId));

          const unusedUsers = data.users.filter(u => !activeUsers.has(u.id));
          if (unusedUsers.length > 0) {
            warnings.push(`${unusedUsers.length} users have no associated patients or records`);
          }

          return {
            isValid: true, // These are warnings, not errors
            issues: [],
            warnings,
            statistics: {
              totalUsers: data.users.length,
              totalPatients: data.patients.length,
              totalRecords: data.medicalRecords.length,
              patientsWithoutRecords: patientsWithoutRecords.length,
              unusedUsers: unusedUsers.length,
              averageRecordsPerPatient: data.patients.length > 0 ? data.medicalRecords.length / data.patients.length : 0
            }
          };
        }
      }
    ];
  }

  async validateDataset(data: {
    users: User[];
    patients: Patient[];
    medicalRecords: MedicalRecord[];
    syncOperations?: SyncOperation[];
  }): Promise<{
    isValid: boolean;
    results: Array<{ rule: string; result: ValidationResult }>;
    summary: {
      totalRules: number;
      passedRules: number;
      failedRules: number;
      totalIssues: number;
      totalWarnings: number;
    };
  }> {
    const results = this.rules.map(rule => ({
      rule: rule.name,
      result: rule.validate(data)
    }));

    const summary = {
      totalRules: results.length,
      passedRules: results.filter(r => r.result.isValid).length,
      failedRules: results.filter(r => !r.result.isValid).length,
      totalIssues: results.reduce((sum, r) => sum + r.result.issues.length, 0),
      totalWarnings: results.reduce((sum, r) => sum + r.result.warnings.length, 0)
    };

    return {
      isValid: summary.failedRules === 0 && summary.totalIssues === 0,
      results,
      summary
    };
  }

  async validateDatabase(db: TestDatabase): Promise<ValidationResult> {
    try {
      // Get all data from database
      const users = await db.getDocumentByType('user');
      const patients = await db.getDocumentByType('patient');
      const medicalRecords = await db.getDocumentByType('medical_record');
      const syncOperations = await db.getDocumentByType('sync_operation');

      const validation = await this.validateDataset({
        users,
        patients,
        medicalRecords,
        syncOperations
      });

      const allIssues = validation.results.flatMap(r => r.result.issues);
      const allWarnings = validation.results.flatMap(r => r.result.warnings);

      return {
        isValid: validation.isValid,
        issues: allIssues,
        warnings: allWarnings,
        statistics: {
          ...validation.summary,
          databaseStats: {
            users: users.length,
            patients: patients.length,
            medicalRecords: medicalRecords.length,
            syncOperations: syncOperations.length
          }
        }
      };
    } catch (error) {
      return {
        isValid: false,
        issues: [`Database validation failed: ${error}`],
        warnings: [],
        statistics: { error: true }
      };
    }
  }

  async validateSyncOperation(
    operation: SyncOperation,
    context: {
      patients: Patient[];
      medicalRecords: MedicalRecord[];
      users: User[];
    }
  ): Promise<ValidationResult> {
    const issues: string[] = [];
    const warnings: string[] = [];
    const patientIds = new Set(context.patients.map(p => p.id));
    const recordIds = new Set(context.medicalRecords.map(r => r.id));
    const userIds = new Set(context.users.map(u => u.id));

    // Validate patient references
    if (!patientIds.has(operation.fromPatientId)) {
      issues.push(`From-patient ${operation.fromPatientId} does not exist`);
    }

    if (operation.toPatientId && !patientIds.has(operation.toPatientId)) {
      issues.push(`To-patient ${operation.toPatientId} does not exist`);
    }

    // Validate record references
    const invalidRecordIds = operation.recordIds.filter(id => !recordIds.has(id));
    if (invalidRecordIds.length > 0) {
      issues.push(`Invalid record IDs: ${invalidRecordIds.join(', ')}`);
    }

    // Validate performer
    if (!userIds.has(operation.performedBy)) {
      issues.push(`Performer ${operation.performedBy} does not exist`);
    }

    // Validate operation type
    if (!['merge', 'split'].includes(operation.operationType)) {
      issues.push(`Invalid operation type: ${operation.operationType}`);
    }

    // Warnings
    if (operation.recordIds.length === 0) {
      warnings.push('Sync operation has no records');
    }

    if (operation.operationType === 'split' && operation.toPatientId) {
      warnings.push('Split operation should not have to-patient ID');
    }

    if (operation.operationType === 'merge' && !operation.toPatientId) {
      warnings.push('Merge operation should have to-patient ID');
    }

    return {
      isValid: issues.length === 0,
      issues,
      warnings,
      statistics: {
        operationType: operation.operationType,
        recordCount: operation.recordIds.length,
        hasReason: !!operation.reason
      }
    };
  }

  generateValidationReport(validationResult: any): string {
    const html = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Data Validation Report</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 20px; }
        .summary { background: #f8f9fa; padding: 20px; border-radius: 8px; margin-bottom: 20px; }
        .issues { background: #f8d7da; padding: 20px; border-radius: 8px; margin-bottom: 20px; }
        .warnings { background: #fff3cd; padding: 20px; border-radius: 8px; margin-bottom: 20px; }
        .success { background: #d4edda; padding: 20px; border-radius: 8px; margin-bottom: 20px; }
        .rule-result { margin: 10px 0; padding: 10px; border-left: 4px solid #007bff; background: #f8f9fa; }
        .passed { border-left-color: #28a745; }
        .failed { border-left-color: #dc3545; }
        ul { margin: 10px 0; padding-left: 20px; }
        li { margin: 5px 0; }
    </style>
</head>
<body>
    <h1>Data Validation Report</h1>

    <div class="${validationResult.isValid ? 'success' : 'issues'}">
        <h2>Overall Result: ${validationResult.isValid ? 'PASSED' : 'FAILED'}</h2>
        <p>Total Rules: ${validationResult.summary.totalRules}</p>
        <p>Passed: ${validationResult.summary.passedRules}</p>
        <p>Failed: ${validationResult.summary.failedRules}</p>
        <p>Issues: ${validationResult.summary.totalIssues}</p>
        <p>Warnings: ${validationResult.summary.totalWarnings}</p>
    </div>

    <h3>Rule Results</h3>
    ${validationResult.results.map((result: any) => `
        <div class="rule-result ${result.result.isValid ? 'passed' : 'failed'}">
            <h4>${result.rule} - ${result.result.isValid ? 'PASSED' : 'FAILED'}</h4>
            ${result.result.issues.length > 0 ? `
                <h5>Issues:</h5>
                <ul>${result.result.issues.map((issue: string) => `<li>${issue}</li>`).join('')}</ul>
            ` : ''}
            ${result.result.warnings.length > 0 ? `
                <h5>Warnings:</h5>
                <ul>${result.result.warnings.map((warning: string) => `<li>${warning}</li>`).join('')}</ul>
            ` : ''}
        </div>
    `).join('')}
</body>
</html>`;

    return html;
  }

  addCustomRule(rule: DataIntegrityRule): void {
    this.rules.push(rule);
  }

  removeRule(ruleName: string): void {
    this.rules = this.rules.filter(rule => rule.name !== ruleName);
  }

  getRules(): DataIntegrityRule[] {
    return [...this.rules];
  }
}