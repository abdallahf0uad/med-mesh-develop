/**
 * Storage Performance Test Suite
 *
 * This test suite provides comprehensive performance testing for different
 * storage backend options to validate the unification strategy.
 */

import { PouchDatabaseService } from '../../database/services/PouchDatabaseService';
import { BaseDocument, MedicalRecordDocument, PatientDocument } from '../../database/types/pouchdb';

interface BenchmarkResult {
  testName: string;
  duration: number; // milliseconds
  memoryBefore: number; // MB
  memoryAfter: number; // MB
  storageBefore: number; // MB
  storageAfter: number; // MB
  operationsPerSecond: number;
  success: boolean;
  error?: string;
}

interface PerformanceMetrics {
  cpuUsage: number; // percentage
  heapUsed: number; // MB
  heapTotal: number; // MB
  external: number; // MB
  rss: number; // MB
}

export class StoragePerformanceTest {
  private dbService: PouchDatabaseService;
  private testResults: BenchmarkResult[] = [];
  private testData: any[] = [];

  constructor() {
    this.dbService = PouchDatabaseService.getInstance();
  }

  /**
   * Initialize the test suite
   */
  async initialize(): Promise<void> {
    await this.dbService.initialize();
    await this.generateTestData();
  }

  /**
   * Generate realistic test data for performance testing
   */
  private async generateTestData(): Promise<void> {
    const patientNames = [
      'John Smith', 'Maria Garcia', 'Robert Johnson', 'Jennifer Williams',
      'Michael Brown', 'Sarah Davis', 'David Miller', 'Lisa Wilson',
      'James Moore', 'Mary Taylor', 'William Anderson', 'Patricia Thomas'
    ];

    const recordTypes = ['diagnosis', 'prescription', 'test', 'note'] as const;
    const conditions = [
      'Hypertension', 'Diabetes Type 2', 'Asthma', 'Arthritis',
      'Migraine', 'Allergies', 'Anxiety', 'Depression'
    ];

    // Generate 1000 patients with varying numbers of records
    for (let i = 0; i < 1000; i++) {
      const patientName = patientNames[i % patientNames.length] + ` ${i}`;
      const recordCount = Math.floor(Math.random() * 20) + 1; // 1-20 records per patient

      const patient: Partial<PatientDocument> = {
        type: 'patient',
        name: patientName,
        dateOfBirth: new Date(1950 + Math.floor(Math.random() * 50), Math.floor(Math.random() * 12), Math.floor(Math.random() * 28) + 1),
        patientIdentifiers: [
          { type: 'email', value: `patient${i}@example.com` },
          { type: 'medical_id', value: `MED-${10000 + i}` }
        ],
        recordCount,
        createdBy: `device_test_${i % 10}`,
        metadata: {
          notes: `Test patient ${i} for performance testing`,
          tags: ['test', 'performance']
        }
      };

      this.testData.push({
        type: 'patient',
        data: patient,
        records: this.generateMedicalRecords(recordCount, patientName)
      });
    }

    console.log(`Generated test data: ${this.testData.length} patients with records`);
  }

  /**
   * Generate medical records for a patient
   */
  private generateMedicalRecords(count: number, patientName: string): Partial<MedicalRecordDocument>[] {
    const records: Partial<MedicalRecordDocument>[] = [];
    const recordTypes = ['diagnosis', 'prescription', 'test', 'note'] as const;
    const conditions = ['Hypertension', 'Diabetes', 'Asthma', 'Arthritis', 'Migraine'];

    for (let i = 0; i < count; i++) {
      const recordType = recordTypes[Math.floor(Math.random() * recordTypes.length)];

      records.push({
        type: 'medical_record',
        patientId: `patient_test_${Math.random()}`,
        patientName,
        content: {
          type: recordType,
          title: `${recordType.charAt(0).toUpperCase() + recordType.slice(1)} for ${conditions[Math.floor(Math.random() * conditions.length)]}`,
          description: `Detailed medical record description with sample content and clinical notes for ${recordType}. This includes patient symptoms, diagnosis details, treatment recommendations, and follow-up instructions.`,
          data: recordType === 'test' ? {
            testName: 'Blood Test',
            results: {
              glucose: Math.floor(Math.random() * 50) + 80,
              cholesterol: Math.floor(Math.random() * 100) + 150,
              bloodPressure: `${Math.floor(Math.random() * 40) + 110}/${Math.floor(Math.random() * 20) + 70}`
            }
          } : undefined,
          attachments: Math.random() > 0.8 ? [{
            name: `attachment_${i}.pdf`,
            type: 'application/pdf',
            size: Math.floor(Math.random() * 1000000) + 100000,
            hash: `hash_${Math.random().toString(36).substring(2)}`
          }] : undefined
        },
        author: {
          type: 'doctor',
          id: `doctor_test_${Math.floor(Math.random() * 5)}`,
          name: `Dr. ${['Smith', 'Johnson', 'Williams', 'Brown', 'Jones'][Math.floor(Math.random() * 5)]}`
        },
        isEncrypted: Math.random() > 0.7,
        isCompressed: true,
        sourceDeviceId: `device_test_${Math.floor(Math.random() * 10)}`,
        createdBy: `device_test_${Math.floor(Math.random() * 10)}`
      });
    }

    return records;
  }

  /**
   * Get current performance metrics
   */
  private async getPerformanceMetrics(): Promise<PerformanceMetrics> {
    // Node.js environment metrics
    if (typeof process !== 'undefined' && process.memoryUsage) {
      const memUsage = process.memoryUsage();
      return {
        cpuUsage: 0, // Would need additional monitoring for CPU
        heapUsed: Math.round(memUsage.heapUsed / 1024 / 1024 * 100) / 100,
        heapTotal: Math.round(memUsage.heapTotal / 1024 / 1024 * 100) / 100,
        external: Math.round(memUsage.external / 1024 / 1024 * 100) / 100,
        rss: Math.round(memUsage.rss / 1024 / 1024 * 100) / 100
      };
    }

    // Browser environment metrics
    if (typeof performance !== 'undefined' && (performance as any).memory) {
      const memory = (performance as any).memory;
      return {
        cpuUsage: 0,
        heapUsed: Math.round(memory.usedJSHeapSize / 1024 / 1024 * 100) / 100,
        heapTotal: Math.round(memory.totalJSHeapSize / 1024 / 1024 * 100) / 100,
        external: 0,
        rss: 0
      };
    }

    // Fallback
    return {
      cpuUsage: 0,
      heapUsed: 0,
      heapTotal: 0,
      external: 0,
      rss: 0
    };
  }

  /**
   * Get storage size estimate
   */
  private async getStorageSize(): Promise<number> {
    try {
      const info = await this.dbService.getInfo();
      return Math.round(info.disk_size / 1024 / 1024 * 100) / 100; // MB
    } catch (error) {
      console.warn('Could not get storage size:', error);
      return 0;
    }
  }

  /**
   * Run a single benchmark test
   */
  private async runBenchmark(
    testName: string,
    operation: () => Promise<void>,
    operationCount: number = 1
  ): Promise<BenchmarkResult> {
    const metricsBefore = await this.getPerformanceMetrics();
    const storageBefore = await this.getStorageSize();

    const startTime = performance.now();
    let success = true;
    let error: string | undefined;

    try {
      await operation();
    } catch (err) {
      success = false;
      error = err instanceof Error ? err.message : String(err);
    }

    const endTime = performance.now();
    const duration = endTime - startTime;
    const metricsAfter = await this.getPerformanceMetrics();
    const storageAfter = await this.getStorageSize();

    const result: BenchmarkResult = {
      testName,
      duration,
      memoryBefore: metricsBefore.heapUsed,
      memoryAfter: metricsAfter.heapUsed,
      storageBefore,
      storageAfter,
      operationsPerSecond: operationCount / (duration / 1000),
      success,
      error
    };

    this.testResults.push(result);
    return result;
  }

  /**
   * Test 1: Create 1000 patients
   */
  async testCreatePatients(): Promise<BenchmarkResult> {
    return this.runBenchmark('Create 1000 Patients', async () => {
      for (let i = 0; i < Math.min(1000, this.testData.length); i++) {
        await this.dbService.createDocument(this.testData[i].data);
      }
    }, 1000);
  }

  /**
   * Test 2: Create medical records
   */
  async testCreateMedicalRecords(): Promise<BenchmarkResult> {
    return this.runBenchmark('Create Medical Records', async () => {
      for (const patient of this.testData.slice(0, 100)) { // Test with first 100 patients
        for (const record of patient.records) {
          await this.dbService.createDocument(record);
        }
      }
    }, this.testData.slice(0, 100).reduce((sum, p) => sum + p.records.length, 0));
  }

  /**
   * Test 3: Query patients by name
   */
  async testQueryPatients(): Promise<BenchmarkResult> {
    return this.runBenchmark('Query Patients by Name', async () => {
      const searchTerms = ['Smith', 'John', 'Maria', 'test'];

      for (const term of searchTerms) {
        await this.dbService.findDocuments<PatientDocument>({
          type: 'patient',
          name: { $regex: term, $options: 'i' }
        });
      }
    }, 4);
  }

  /**
   * Test 4: Query medical records by patient
   */
  async testQueryMedicalRecords(): Promise<BenchmarkResult> {
    return this.runBenchmark('Query Medical Records by Patient', async () => {
      // Get some patient IDs to query
      const patients = await this.dbService.findDocuments<PatientDocument>({
        type: 'patient'
      }, { limit: 50 });

      for (const patient of patients) {
        await this.dbService.findDocuments<MedicalRecordDocument>({
          type: 'medical_record',
          patientId: patient._id
        });
      }
    }, 50);
  }

  /**
   * Test 5: Complex queries with filters
   */
  async testComplexQueries(): Promise<BenchmarkResult> {
    return this.runBenchmark('Complex Queries with Filters', async () => {
      const queries = [
        // Find records created in last 30 days
        {
          type: 'medical_record',
          createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) }
        },
        // Find patients with record count > 5
        {
          type: 'patient',
          recordCount: { $gt: 5 }
        },
        // Find encrypted records
        {
          type: 'medical_record',
          isEncrypted: true
        },
        // Find records by specific author
        {
          type: 'medical_record',
          'author.id': { $regex: 'doctor_test_' }
        }
      ];

      for (const query of queries) {
        await this.dbService.findDocuments(query);
      }
    }, 4);
  }

  /**
   * Test 6: Bulk operations
   */
  async testBulkOperations(): Promise<BenchmarkResult> {
    return this.runBenchmark('Bulk Operations', async () => {
      const documents = this.testData.slice(0, 100).map(p => p.data);

      // Simulate bulk operations (would need implementation)
      for (const doc of documents) {
        await this.dbService.createDocument(doc);
      }
    }, 100);
  }

  /**
   * Test 7: Sync preparation - identify unsynced records
   */
  async testSyncPreparation(): Promise<BenchmarkResult> {
    return this.runBenchmark('Sync Preparation - Find Unsynced', async () => {
      const unsyncedDocs = await this.dbService.getUnsyncedDocuments();

      // Simulate sync data preparation
      const syncData = unsyncedDocs.map(doc => ({
        id: doc._id,
        type: doc.type,
        contentHash: doc.contentHash,
        updatedAt: doc.updatedAt
      }));

      return syncData;
    });
  }

  /**
   * Test 8: Database compaction
   */
  async testDatabaseCompaction(): Promise<BenchmarkResult> {
    return this.runBenchmark('Database Compaction', async () => {
      await this.dbService.compact();
    });
  }

  /**
   * Test 9: Memory stress test
   */
  async testMemoryStress(): Promise<BenchmarkResult> {
    return this.runBenchmark('Memory Stress Test', async () => {
      // Create many records in memory
      const promises: Promise<any>[] = [];

      for (let i = 0; i < 500; i++) {
        const largeRecord = {
          type: 'medical_record',
          patientId: `stress_test_${i}`,
          patientName: `Stress Test Patient ${i}`,
          content: {
            type: 'note',
            title: `Large Note ${i}`,
            description: 'A'.repeat(10000), // 10KB of text
            data: {
              largeArray: new Array(1000).fill(0).map((_, idx) => ({ id: idx, value: `item_${idx}` }))
            }
          },
          author: {
            type: 'doctor',
            id: 'stress_doctor',
            name: 'Dr. Stress Test'
          },
          isEncrypted: false,
          isCompressed: false,
          sourceDeviceId: 'stress_device',
          createdBy: 'stress_device'
        };

        promises.push(this.dbService.createDocument(largeRecord));
      }

      await Promise.all(promises);
    }, 500);
  }

  /**
   * Run all performance tests
   */
  async runAllTests(): Promise<BenchmarkResult[]> {
    console.log('Starting Storage Performance Tests...\n');

    // Clear any existing data
    await this.dbService.clear();
    this.testResults = [];

    const tests = [
      () => this.testCreatePatients(),
      () => this.testCreateMedicalRecords(),
      () => this.testQueryPatients(),
      () => this.testQueryMedicalRecords(),
      () => this.testComplexQueries(),
      () => this.testBulkOperations(),
      () => this.testSyncPreparation(),
      () => this.testDatabaseCompaction(),
      () => this.testMemoryStress()
    ];

    for (const test of tests) {
      try {
        const result = await test();
        this.printResult(result);
      } catch (error) {
        console.error('Test failed:', error);
      }
    }

    this.printSummary();
    return this.testResults;
  }

  /**
   * Print individual test result
   */
  private printResult(result: BenchmarkResult): void {
    const status = result.success ? '✅ PASS' : '❌ FAIL';
    const memoryDelta = result.memoryAfter - result.memoryBefore;
    const storageDelta = result.storageAfter - result.storageBefore;

    console.log(`${status} ${result.testName}`);
    console.log(`  Duration: ${result.duration.toFixed(2)}ms`);
    console.log(`  Operations/sec: ${result.operationsPerSecond.toFixed(2)}`);
    console.log(`  Memory: ${result.memoryBefore.toFixed(2)}MB → ${result.memoryAfter.toFixed(2)}MB (${memoryDelta >= 0 ? '+' : ''}${memoryDelta.toFixed(2)}MB)`);
    console.log(`  Storage: ${result.storageBefore.toFixed(2)}MB → ${result.storageAfter.toFixed(2)}MB (${storageDelta >= 0 ? '+' : ''}${storageDelta.toFixed(2)}MB)`);

    if (result.error) {
      console.log(`  Error: ${result.error}`);
    }
    console.log('');
  }

  /**
   * Print test summary
   */
  private printSummary(): void {
    const passed = this.testResults.filter(r => r.success).length;
    const failed = this.testResults.length - passed;
    const totalDuration = this.testResults.reduce((sum, r) => sum + r.duration, 0);
    const avgOpsPerSec = this.testResults.reduce((sum, r) => sum + r.operationsPerSecond, 0) / this.testResults.length;

    console.log('=== Performance Test Summary ===');
    console.log(`Total Tests: ${this.testResults.length}`);
    console.log(`Passed: ${passed} ✅`);
    console.log(`Failed: ${failed} ${failed > 0 ? '❌' : '✅'}`);
    console.log(`Total Duration: ${totalDuration.toFixed(2)}ms`);
    console.log(`Average Operations/sec: ${avgOpsPerSec.toFixed(2)}`);

    if (failed > 0) {
      console.log('\nFailed Tests:');
      this.testResults.filter(r => !r.success).forEach(r => {
        console.log(`  - ${r.testName}: ${r.error}`);
      });
    }

    // Performance recommendations
    console.log('\n=== Performance Analysis ===');
    this.analyzePerformance();
  }

  /**
   * Analyze performance results and provide recommendations
   */
  private analyzePerformance(): void {
    const slowTests = this.testResults.filter(r => r.duration > 1000);
    const memoryHeavyTests = this.testResults.filter(r =>
      (r.memoryAfter - r.memoryBefore) > 50
    );

    if (slowTests.length > 0) {
      console.log('Slow Operations (>1s):');
      slowTests.forEach(test => {
        console.log(`  - ${test.testName}: ${test.duration.toFixed(2)}ms`);
      });
      console.log('  Consider: Optimizing queries, adding indexes, or implementing pagination');
    }

    if (memoryHeavyTests.length > 0) {
      console.log('Memory Heavy Operations (>50MB):');
      memoryHeavyTests.forEach(test => {
        const delta = test.memoryAfter - test.memoryBefore;
        console.log(`  - ${test.testName}: +${delta.toFixed(2)}MB`);
      });
      console.log('  Consider: Implementing memory cleanup, data streaming, or chunking');
    }

    // Overall recommendations
    const avgDuration = this.testResults.reduce((sum, r) => sum + r.duration, 0) / this.testResults.length;

    if (avgDuration < 100) {
      console.log('✅ Overall performance is EXCELLENT');
    } else if (avgDuration < 500) {
      console.log('✅ Overall performance is GOOD');
    } else if (avgDuration < 1000) {
      console.log('⚠️  Overall performance is ACCEPTABLE - consider optimization');
    } else {
      console.log('❌ Overall performance needs IMPROVEMENT');
    }
  }

  /**
   * Export results to JSON for further analysis
   */
  exportResults(): string {
    const exportData = {
      timestamp: new Date().toISOString(),
      environment: {
        userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'Node.js',
        platform: typeof process !== 'undefined' ? process.platform : 'Browser'
      },
      results: this.testResults,
      summary: {
        totalTests: this.testResults.length,
        passed: this.testResults.filter(r => r.success).length,
        failed: this.testResults.filter(r => !r.success).length,
        totalDuration: this.testResults.reduce((sum, r) => sum + r.duration, 0),
        averageOpsPerSec: this.testResults.reduce((sum, r) => sum + r.operationsPerSecond, 0) / this.testResults.length,
        memoryUsage: {
          initial: this.testResults[0]?.memoryBefore || 0,
          final: this.testResults[this.testResults.length - 1]?.memoryAfter || 0,
          peak: Math.max(...this.testResults.map(r => r.memoryAfter))
        },
        storageUsage: {
          initial: this.testResults[0]?.storageBefore || 0,
          final: this.testResults[this.testResults.length - 1]?.storageAfter || 0
        }
      }
    };

    return JSON.stringify(exportData, null, 2);
  }

  /**
   * Cleanup test data
   */
  async cleanup(): Promise<void> {
    await this.dbService.clear();
    this.testResults = [];
    this.testData = [];
  }
}

// Export for use in test files
export default StoragePerformanceTest;