import { TestDatabase } from '../helpers/TestDatabase';
import { MedicalDataGenerator } from '../mocks/MedicalDataGenerator';
import { PouchUserRepository } from '../../src/database/repositories/UserRepository';
import { PouchPatientRepository } from '../../src/database/repositories/PatientRepository';
import { PouchMedicalRecordRepository } from '../../src/database/repositories/MedicalRecordRepository';

interface PerformanceMetrics {
  operation: string;
  itemCount: number;
  totalTimeMs: number;
  averageTimeMs: number;
  itemsPerSecond: number;
  memoryUsageMB?: number;
  databaseSizeKB?: number;
}

interface StressTestResult {
  testType: string;
  targetItems: number;
  actualItems: number;
  totalTimeMs: number;
  successRate: number;
  errors: string[];
  metrics: PerformanceMetrics[];
}

export class PerformanceTestSuite {
  private db: TestDatabase;
  private userRepo: PouchUserRepository;
  private patientRepo: PouchPatientRepository;
  private medicalRecordRepo: PouchMedicalRecordRepository;
  private results: PerformanceMetrics[] = [];

  constructor(dbName: string = 'medmesh_performance_db') {
    this.db = new TestDatabase(dbName);
    this.userRepo = new PouchUserRepository(this.db.db);
    this.patientRepo = new PouchPatientRepository(this.db.db);
    this.medicalRecordRepo = new PouchMedicalRecordRepository(this.db.db);
  }

  async initialize(): Promise<void> {
    await this.db.reset();
    await this.db.createIndexes();
    this.results = [];
  }

  async cleanup(): Promise<void> {
    await this.db.destroy();
  }

  private async measurePerformance<T>(
    operation: string,
    itemCount: number,
    fn: () => Promise<T>
  ): Promise<{ result: T; metrics: PerformanceMetrics }> {
    const startTime = Date.now();
    const startMemory = this.getMemoryUsage();

    const result = await fn();

    const endTime = Date.now();
    const endMemory = this.getMemoryUsage();
    const dbInfo = await this.db.getDatabaseInfo();

    const totalTimeMs = endTime - startTime;
    const averageTimeMs = totalTimeMs / itemCount;
    const itemsPerSecond = (itemCount / totalTimeMs) * 1000;

    const metrics: PerformanceMetrics = {
      operation,
      itemCount,
      totalTimeMs,
      averageTimeMs,
      itemsPerSecond,
      memoryUsageMB: endMemory - startMemory,
      databaseSizeKB: Math.round(dbInfo.data_size / 1024)
    };

    this.results.push(metrics);
    return { result, metrics };
  }

  private getMemoryUsage(): number {
    if (typeof process !== 'undefined' && process.memoryUsage) {
      return Math.round(process.memoryUsage().heapUsed / 1024 / 1024 * 100) / 100;
    }
    return 0;
  }

  // Basic CRUD Performance Tests
  async testUserCreationPerformance(userCounts: number[] = [10, 50, 100, 500]): Promise<PerformanceMetrics[]> {
    const results: PerformanceMetrics[] = [];

    for (const count of userCounts) {
      const { metrics } = await this.measurePerformance(
        `Create ${count} Users`,
        count,
        async () => {
          const users = Array.from({ length: count }, (_, i) => ({
            name: `Performance User ${i}`,
            role: i % 3 === 0 ? 'doctor' as const : 'patient' as const,
            deviceId: `perf-device-${i % 10}`
          }));

          return Promise.all(users.map(userData => this.userRepo.createOrUpdateUser(userData)));
        }
      );

      results.push(metrics);
    }

    return results;
  }

  async testPatientCreationPerformance(patientCounts: number[] = [10, 50, 100, 500]): Promise<PerformanceMetrics[]> {
    // Create a doctor user first
    const doctor = await this.userRepo.createOrUpdateUser({
      name: 'Performance Doctor',
      role: 'doctor',
      deviceId: 'perf-doctor-device'
    });

    const results: PerformanceMetrics[] = [];

    for (const count of patientCounts) {
      const { metrics } = await this.measurePerformance(
        `Create ${count} Patients`,
        count,
        async () => {
          return Promise.all(
            Array.from({ length: count }, (_, i) =>
              this.patientRepo.createPatient(`Performance Patient ${i}`, doctor.id)
            )
          );
        }
      );

      results.push(metrics);
    }

    return results;
  }

  async testMedicalRecordCreationPerformance(recordCounts: number[] = [50, 100, 500, 1000]): Promise<PerformanceMetrics[]> {
    // Setup doctor and patients
    const doctor = await this.userRepo.createOrUpdateUser({
      name: 'Performance Doctor',
      role: 'doctor',
      deviceId: 'perf-doctor-device'
    });

    const patients = await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        this.patientRepo.createPatient(`Performance Patient ${i}`, doctor.id)
      )
    );

    const results: PerformanceMetrics[] = [];

    for (const count of recordCounts) {
      const { metrics } = await this.measurePerformance(
        `Create ${count} Medical Records`,
        count,
        async () => {
          return Promise.all(
            Array.from({ length: count }, (_, i) => {
              const patient = patients[i % patients.length];
              return this.medicalRecordRepo.createRecord({
                patientId: patient.id,
                contentHash: `perf-hash-${i}`,
                content: `Performance test record content ${i}`,
                authorType: 'doctor' as const,
                authorId: doctor.id,
                recordType: ['diagnosis', 'prescription', 'test', 'note'][i % 4] as any,
                sourceDeviceId: doctor.deviceId,
                isSynced: false
              });
            })
          );
        }
      );

      results.push(metrics);
    }

    return results;
  }

  // Query Performance Tests
  async testPatientQueryPerformance(recordCounts: number[] = [10, 50, 100, 500]): Promise<PerformanceMetrics[]> {
    // Setup test data
    const doctor = await this.userRepo.createOrUpdateUser({
      name: 'Query Test Doctor',
      role: 'doctor',
      deviceId: 'query-test-device'
    });

    const patients = await Promise.all(
      Array.from({ length: 100 }, (_, i) =>
        this.patientRepo.createPatient(`Query Test Patient ${i}`, doctor.id)
      )
    );

    const results: PerformanceMetrics[] = [];

    for (const count of recordCounts) {
      const { metrics } = await this.measurePerformance(
        `Query ${count} Patients`,
        count,
        async () => {
          // Perform various query operations
          const operations = [];

          for (let i = 0; i < count; i++) {
            // Get all patients
            operations.push(this.patientRepo.getAllPatients());

            // Search for patients
            if (i % 10 === 0) {
              operations.push(this.patientRepo.searchPatients(`Test ${i % 10}`));
            }

            // Get specific patient
            if (i < patients.length) {
              operations.push(this.patientRepo.getPatient(patients[i].id));
            }
          }

          return Promise.all(operations);
        }
      );

      results.push(metrics);
    }

    return results;
  }

  async testMedicalRecordQueryPerformance(recordCounts: number[] = [100, 500, 1000]): Promise<PerformanceMetrics[]> {
    // Setup test data
    const doctor = await this.userRepo.createOrUpdateUser({
      name: 'Record Query Doctor',
      role: 'doctor',
      deviceId: 'record-query-device'
    });

    const patients = await Promise.all(
      Array.from({ length: 20 }, (_, i) =>
        this.patientRepo.createPatient(`Record Query Patient ${i}`, doctor.id)
      )
    );

    // Create medical records
    const records = await Promise.all(
      Array.from({ length: 1000 }, (_, i) => {
        const patient = patients[i % patients.length];
        return this.medicalRecordRepo.createRecord({
          patientId: patient.id,
          contentHash: `record-query-hash-${i}`,
          content: `Record query test content ${i}`,
          authorType: 'doctor' as const,
          authorId: doctor.id,
          recordType: ['diagnosis', 'prescription', 'test', 'note'][i % 4] as any,
          sourceDeviceId: doctor.deviceId,
          isSynced: i % 2 === 0
        });
      })
    );

    const results: PerformanceMetrics[] = [];

    for (const count of recordCounts) {
      const { metrics } = await this.measurePerformance(
        `Query ${count} Medical Records`,
        count,
        async () => {
          const operations = [];

          for (let i = 0; i < count; i++) {
            const patient = patients[i % patients.length];

            // Get records by patient
            operations.push(this.medicalRecordRepo.getRecordsByPatient(patient.id));

            // Get unsynced records
            if (i % 10 === 0) {
              operations.push(this.medicalRecordRepo.getUnsyncedRecords());
            }

            // Get specific record
            if (i < records.length) {
              operations.push(this.medicalRecordRepo.getRecord(records[i].id));
            }
          }

          return Promise.all(operations);
        }
      );

      results.push(metrics);
    }

    return results;
  }

  // Bulk Operation Performance Tests
  async testBulkOperationPerformance(batchSizes: number[] = [10, 50, 100, 500]): Promise<PerformanceMetrics[]> {
    const doctor = await this.userRepo.createOrUpdateUser({
      name: 'Bulk Test Doctor',
      role: 'doctor',
      deviceId: 'bulk-test-device'
    });

    const results: PerformanceMetrics[] = [];

    for (const batchSize of batchSizes) {
      const { metrics } = await this.measurePerformance(
        `Bulk Operations (Batch Size: ${batchSize})`,
        batchSize,
        async () => {
          // Create patients in bulk
          const patients = await Promise.all(
            Array.from({ length: batchSize }, (_, i) =>
              this.patientRepo.createPatient(`Bulk Patient ${i}`, doctor.id)
            )
          );

          // Create medical records in bulk
          const records = await Promise.all(
            Array.from({ length: batchSize }, (_, i) => {
              const patient = patients[i % patients.length];
              return this.medicalRecordRepo.createRecord({
                patientId: patient.id,
                contentHash: `bulk-hash-${i}`,
                content: `Bulk test record ${i}`,
                authorType: 'doctor' as const,
                authorId: doctor.id,
                recordType: 'note' as const,
                sourceDeviceId: doctor.deviceId,
                isSynced: false
              });
            })
          );

          // Update records in bulk
          const updatedRecords = await Promise.all(
            records.map(record =>
              this.medicalRecordRepo.updateRecord(record.id, `Updated content ${record.id}`)
            )
          );

          return { patients, records, updatedRecords };
        }
      );

      results.push(metrics);
    }

    return results;
  }

  // Stress Tests
  async runStressTest(config: {
    recordCount?: number;
    concurrentOperations?: number;
    maxExecutionTime?: number;
  } = {}): Promise<StressTestResult> {
    const {
      recordCount = 1000,
      concurrentOperations = 10,
      maxExecutionTime = 30000
    } = config;

    const startTime = Date.now();
    const errors: string[] = [];
    let completedOperations = 0;

    // Setup
    const doctor = await this.userRepo.createOrUpdateUser({
      name: 'Stress Test Doctor',
      role: 'doctor',
      deviceId: 'stress-test-device'
    });

    const patients = await Promise.all(
      Array.from({ length: Math.min(100, recordCount / 10) }, (_, i) =>
        this.patientRepo.createPatient(`Stress Patient ${i}`, doctor.id)
      )
    );

    // Create concurrent operations
    const operations = Array.from({ length: Math.min(recordCount, concurrentOperations * 100) }, (_, i) =>
      async () => {
        try {
          const patient = patients[i % patients.length];
          await this.medicalRecordRepo.createRecord({
            patientId: patient.id,
            contentHash: `stress-hash-${i}`,
            content: `Stress test record ${i}`,
            authorType: 'doctor' as const,
            authorId: doctor.id,
            recordType: ['diagnosis', 'prescription', 'test', 'note'][i % 4] as any,
            sourceDeviceId: doctor.deviceId,
            isSynced: false
          });
          completedOperations++;
        } catch (error) {
          errors.push(`Operation ${i} failed: ${error}`);
        }
      }
    );

    // Execute operations concurrently
    const batches = [];
    for (let i = 0; i < operations.length; i += concurrentOperations) {
      batches.push(operations.slice(i, i + concurrentOperations));
    }

    for (const batch of batches) {
      if (Date.now() - startTime > maxExecutionTime) {
        errors.push('Stress test timeout reached');
        break;
      }

      await Promise.all(batch.map(op => op()));
    }

    const endTime = Date.now();
    const totalTimeMs = endTime - startTime;
    const successRate = (completedOperations / recordCount) * 100;

    return {
      testType: 'Concurrent Medical Record Creation',
      targetItems: recordCount,
      actualItems: completedOperations,
      totalTimeMs,
      successRate,
      errors,
      metrics: this.results
    };
  }

  async runMemoryStressTest(iterations: number = 100): Promise<PerformanceMetrics[]> {
    const doctor = await this.userRepo.createOrUpdateUser({
      name: 'Memory Stress Doctor',
      role: 'doctor',
      deviceId: 'memory-stress-device'
    });

    const results: PerformanceMetrics[] = [];

    for (let i = 0; i < iterations; i++) {
      const { metrics } = await this.measurePerformance(
        `Memory Stress Iteration ${i}`,
        10,
        async () => {
          // Create patients
          const patients = await Promise.all(
            Array.from({ length: 10 }, (_, j) =>
              this.patientRepo.createPatient(`Memory Patient ${i}-${j}`, doctor.id)
            )
          );

          // Create records
          const records = await Promise.all(
            patients.map(patient =>
              this.medicalRecordRepo.createRecord({
                patientId: patient.id,
                contentHash: `memory-hash-${i}-${patient.id}`,
                content: `Memory stress test content ${i} for ${patient.id}`,
                authorType: 'doctor' as const,
                authorId: doctor.id,
                recordType: 'note' as const,
                sourceDeviceId: doctor.deviceId,
                isSynced: false
              })
            )
          );

          // Query data
          await Promise.all(
            patients.map(patient =>
              this.medicalRecordRepo.getRecordsByPatient(patient.id)
            )
          );

          // Cleanup some data to prevent unlimited growth
          if (i % 10 === 9) {
            await Promise.all(
              records.slice(0, 5).map(record =>
                this.medicalRecordRepo.deleteRecord(record.id)
              )
            );
          }

          return { patients, records };
        }
      );

      results.push(metrics);

      // Check memory usage
      if (metrics.memoryUsageMB && metrics.memoryUsageMB > 100) {
        console.warn(`High memory usage detected: ${metrics.memoryUsageMB}MB`);
      }
    }

    return results;
  }

  // Performance Analysis
  analyzeResults(): {
    summary: any;
    recommendations: string[];
    bottlenecks: string[];
  } {
    if (this.results.length === 0) {
      return {
        summary: { totalTests: 0 },
        recommendations: [],
        bottlenecks: []
      };
    }

    // Analyze metrics
    const createOperations = this.results.filter(r => r.operation.includes('Create'));
    const queryOperations = this.results.filter(r => r.operation.includes('Query'));
    const bulkOperations = this.results.filter(r => r.operation.includes('Bulk'));

    const avgCreateTime = createOperations.reduce((sum, r) => sum + r.averageTimeMs, 0) / createOperations.length || 0;
    const avgQueryTime = queryOperations.reduce((sum, r) => sum + r.averageTimeMs, 0) / queryOperations.length || 0;
    const avgBulkTime = bulkOperations.reduce((sum, r) => sum + r.averageTimeMs, 0) / bulkOperations.length || 0;

    const maxItemsPerSecond = Math.max(...this.results.map(r => r.itemsPerSecond));
    const minItemsPerSecond = Math.min(...this.results.map(r => r.itemsPerSecond));

    // Generate recommendations
    const recommendations: string[] = [];
    const bottlenecks: string[] = [];

    if (avgCreateTime > 100) {
      recommendations.push('Consider optimizing create operations (avg: ' + avgCreateTime.toFixed(2) + 'ms per item)');
      bottlenecks.push('Slow create operations');
    }

    if (avgQueryTime > 50) {
      recommendations.push('Consider adding database indexes for better query performance');
      bottlenecks.push('Slow query operations');
    }

    if (minItemsPerSecond < 10) {
      recommendations.push('Consider implementing bulk operations for better throughput');
      bottlenecks.push('Low throughput operations');
    }

    const highMemoryUsage = this.results.filter(r => r.memoryUsageMB && r.memoryUsageMB > 50);
    if (highMemoryUsage.length > 0) {
      recommendations.push('Monitor memory usage during large operations');
      bottlenecks.push('High memory usage');
    }

    return {
      summary: {
        totalTests: this.results.length,
        avgCreateTime,
        avgQueryTime,
        avgBulkTime,
        maxItemsPerSecond,
        minItemsPerSecond,
        memoryIssues: highMemoryUsage.length
      },
      recommendations,
      bottlenecks
    };
  }

  getResults(): PerformanceMetrics[] {
    return [...this.results];
  }

  async generatePerformanceReport(): Promise<{
    timestamp: Date;
    testResults: PerformanceMetrics[];
    analysis: any;
    databaseInfo: any;
  }> {
    const dbInfo = await this.db.getDatabaseInfo();
    const analysis = this.analyzeResults();

    return {
      timestamp: new Date(),
      testResults: this.getResults(),
      analysis,
      databaseInfo
    };
  }
}