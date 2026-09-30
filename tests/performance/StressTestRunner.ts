import { PerformanceTestSuite } from './PerformanceTestSuite';
import { TestDatabase } from '../helpers/TestDatabase';
import { MedicalDataGenerator } from '../mocks/MedicalDataGenerator';
import { PouchUserRepository } from '../../src/database/repositories/UserRepository';
import { PouchPatientRepository } from '../../src/database/repositories/PatientRepository';
import { PouchMedicalRecordRepository } from '../../src/database/repositories/MedicalRecordRepository';

interface StressTestConfig {
  name: string;
  description: string;
  run: () => Promise<any>;
  expectedDuration?: number;
  passCriteria?: (result: any) => boolean;
}

export class StressTestRunner {
  private testSuite: PerformanceTestSuite;
  private configs: StressTestConfig[] = [];

  constructor() {
    this.testSuite = new PerformanceTestSuite('medmesh_stress_db');
    this.initializeTestConfigs();
  }

  private initializeTestConfigs(): void {
    this.configs = [
      {
        name: 'High Volume User Creation',
        description: 'Creates 1000 users to test database performance under load',
        run: async () => {
          await this.testSuite.initialize();
          const results = await this.testSuite.testUserCreationPerformance([1000]);
          return results[0];
        },
        expectedDuration: 10000,
        passCriteria: (result) => result.averageTimeMs < 50 && result.itemsPerSecond > 20
      },
      {
        name: 'High Volume Patient Creation',
        description: 'Creates 500 patients with associated records',
        run: async () => {
          await this.testSuite.initialize();
          const results = await this.testSuite.testPatientCreationPerformance([500]);
          return results[0];
        },
        expectedDuration: 15000,
        passCriteria: (result) => result.averageTimeMs < 100 && result.itemsPerSecond > 10
      },
      {
        name: 'Massive Medical Record Creation',
        description: 'Creates 2000 medical records across multiple patients',
        run: async () => {
          await this.testSuite.initialize();
          const results = await this.testSuite.testMedicalRecordCreationPerformance([2000]);
          return results[0];
        },
        expectedDuration: 20000,
        passCriteria: (result) => result.averageTimeMs < 50 && result.itemsPerSecond > 40
      },
      {
        name: 'Concurrent Operations Stress Test',
        description: 'Performs 1000 concurrent database operations',
        run: async () => {
          await this.testSuite.initialize();
          const result = await this.testSuite.runStressTest({
            recordCount: 1000,
            concurrentOperations: 20,
            maxExecutionTime: 30000
          });
          return result;
        },
        expectedDuration: 30000,
        passCriteria: (result) => result.successRate > 95 && result.errors.length < 10
      },
      {
        name: 'Memory Stress Test',
        description: 'Runs 100 iterations of create/query operations to test memory management',
        run: async () => {
          await this.testSuite.initialize();
          const results = await this.testSuite.runMemoryStressTest(100);
          return results;
        },
        expectedDuration: 45000,
        passCriteria: (results) => {
          const avgMemory = results.reduce((sum, r) => sum + (r.memoryUsageMB || 0), 0) / results.length;
          return avgMemory < 50; // Average memory usage should be under 50MB
        }
      },
      {
        name: 'Query Performance Under Load',
        description: 'Tests query performance with 1000+ records in database',
        run: async () => {
          await this.testSuite.initialize();
          // First create a large dataset
          await this.testSuite.testMedicalRecordCreationPerformance([1000]);
          // Then test queries
          const results = await this.testSuite.testMedicalRecordQueryPerformance([500]);
          return results[0];
        },
        expectedDuration: 10000,
        passCriteria: (result) => result.averageTimeMs < 20 && result.itemsPerSecond > 50
      },
      {
        name: 'Bulk Operation Efficiency',
        description: 'Tests bulk operations with various batch sizes',
        run: async () => {
          await this.testSuite.initialize();
          const results = await this.testSuite.testBulkOperationPerformance([100, 500]);
          return results;
        },
        expectedDuration: 20000,
        passCriteria: (results) => results.every(r => r.averageTimeMs < 200)
      },
      {
        name: 'Database Size Stress Test',
        description: 'Creates large dataset to test database size management',
        run: async () => {
          await this.testSuite.initialize();
          // Create enough data to get significant database size
          await this.testSuite.testUserCreationPerformance([100]);
          await this.testSuite.testPatientCreationPerformance([200]);
          const results = await this.testSuite.testMedicalRecordCreationPerformance([3000]);

          const dbInfo = await this.testSuite['db'].getDatabaseInfo();
          return { ...results[0], databaseSize: dbInfo.data_size };
        },
        expectedDuration: 30000,
        passCriteria: (result) => result.databaseSize < 100 * 1024 * 1024 // Less than 100MB
      }
    ];
  }

  async runAllTests(): Promise<{
    results: Array<{
      config: StressTestConfig;
      result: any;
      passed: boolean;
      duration: number;
      error?: string;
    }>;
    summary: {
      totalTests: number;
      passedTests: number;
      failedTests: number;
      totalDuration: number;
      successRate: number;
    };
  }> {
    const startTime = Date.now();
    const results = [];

    console.log('Starting stress test suite...\n');

    for (const config of this.configs) {
      console.log(`Running: ${config.name}`);
      console.log(`Description: ${config.description}`);

      const testStartTime = Date.now();
      let result, passed, error;

      try {
        result = await config.run();
        passed = config.passCriteria ? config.passCriteria(result) : true;

        if (!passed) {
          console.warn(`⚠️  Test failed criteria: ${config.name}`);
        }
      } catch (err) {
        error = err.message || String(err);
        passed = false;
        console.error(`❌ Test failed with error: ${config.name}`, error);
      }

      const testDuration = Date.now() - testStartTime;

      results.push({
        config,
        result,
        passed,
        duration: testDuration,
        error
      });

      // Log test result
      const status = passed ? '✅' : '❌';
      const durationStr = `${(testDuration / 1000).toFixed(2)}s`;
      console.log(`${status} ${config.name} - ${durationStr}`);

      if (config.expectedDuration && testDuration > config.expectedDuration) {
        console.warn(`   ⚠️  Exceeded expected duration of ${(config.expectedDuration / 1000).toFixed(2)}s`);
      }

      console.log('');
    }

    const totalDuration = Date.now() - startTime;
    const passedTests = results.filter(r => r.passed).length;
    const failedTests = results.length - passedTests;
    const successRate = (passedTests / results.length) * 100;

    const summary = {
      totalTests: results.length,
      passedTests,
      failedTests,
      totalDuration,
      successRate
    };

    console.log('Stress Test Summary:');
    console.log(`Total Tests: ${summary.totalTests}`);
    console.log(`Passed: ${summary.passedTests}`);
    console.log(`Failed: ${summary.failedTests}`);
    console.log(`Success Rate: ${summary.successRate.toFixed(1)}%`);
    console.log(`Total Duration: ${(summary.totalDuration / 1000).toFixed(2)}s`);

    return { results, summary };
  }

  async runSpecificTest(testName: string): Promise<any> {
    const config = this.configs.find(c => c.name === testName);
    if (!config) {
      throw new Error(`Test not found: ${testName}`);
    }

    console.log(`Running specific stress test: ${testName}`);
    const startTime = Date.now();

    try {
      const result = await config.run();
      const duration = Date.now() - startTime;
      const passed = config.passCriteria ? config.passCriteria(result) : true;

      console.log(`Test completed in ${(duration / 1000).toFixed(2)}s`);
      console.log(`Result: ${passed ? 'PASSED' : 'FAILED'}`);

      return { result, passed, duration };
    } catch (error) {
      console.error(`Test failed: ${error.message}`);
      throw error;
    } finally {
      await this.testSuite.cleanup();
    }
  }

  async runQuickStressTest(): Promise<any> {
    console.log('Running quick stress test suite...\n');

    const quickTests = [
      'High Volume User Creation',
      'Query Performance Under Load',
      'Bulk Operation Efficiency'
    ];

    const results = [];
    const startTime = Date.now();

    for (const testName of quickTests) {
      try {
        const result = await this.runSpecificTest(testName);
        results.push({ testName, ...result });
      } catch (error) {
        results.push({ testName, error: error.message, passed: false });
      }
    }

    const totalDuration = Date.now() - startTime;
    const passedTests = results.filter(r => r.passed).length;

    console.log('\nQuick Stress Test Summary:');
    console.log(`Tests Run: ${results.length}`);
    console.log(`Passed: ${passedTests}`);
    console.log(`Duration: ${(totalDuration / 1000).toFixed(2)}s`);

    return { results, totalDuration, passedTests };
  }

  async generateStressTestReport(): Promise<{
    timestamp: Date;
    systemInfo: any;
    testResults: any;
    performanceMetrics: any;
    recommendations: string[];
  }> {
    const systemInfo = await this.getSystemInfo();

    // Run a subset of tests to generate metrics
    await this.testSuite.initialize();

    const performanceMetrics = {
      userCreation: await this.testSuite.testUserCreationPerformance([100]),
      patientCreation: await this.testSuite.testPatientCreationPerformance([50]),
      medicalRecordCreation: await this.testSuite.testMedicalRecordCreationPerformance([200]),
      queryPerformance: await this.testSuite.testMedicalRecordQueryPerformance([100])
    };

    const analysis = this.testSuite.analyzeResults();

    await this.testSuite.cleanup();

    return {
      timestamp: new Date(),
      systemInfo,
      testResults: performanceMetrics,
      performanceMetrics: analysis,
      recommendations: analysis.recommendations
    };
  }

  private async getSystemInfo(): Promise<any> {
    const info = {
      platform: typeof process !== 'undefined' ? process.platform : 'unknown',
      nodeVersion: typeof process !== 'undefined' ? process.version : 'unknown',
      memory: {
        total: 0,
        free: 0,
        used: 0
      },
      timestamp: new Date()
    };

    if (typeof process !== 'undefined' && process.memoryUsage) {
      const memUsage = process.memoryUsage();
      info.memory = {
        total: 0, // Not available in Node.js by default
        free: 0,  // Not available in Node.js by default
        used: memUsage.heapUsed,
        heapTotal: memUsage.heapTotal,
        external: memUsage.external
      };
    }

    return info;
  }

  async benchmarkDatabase(): Promise<{
    baseline: any;
    comparison: any;
    recommendations: string[];
  }> {
    console.log('Running database benchmark...\n');

    await this.testSuite.initialize();

    // Baseline tests
    const baseline = {
      smallDataset: await this.testSuite.testUserCreationPerformance([10]),
      mediumDataset: await this.testSuite.testUserCreationPerformance([100]),
      largeDataset: await this.testSuite.testUserCreationPerformance([500])
    };

    // Comparison tests with different operations
    const comparison = {
      queries: await this.testSuite.testPatientQueryPerformance([100]),
      bulkOps: await this.testSuite.testBulkOperationPerformance([100]),
      stressTest: await this.testSuite.runStressTest({ recordCount: 500 })
    };

    const analysis = this.testSuite.analyzeResults();

    await this.testSuite.cleanup();

    return {
      baseline,
      comparison,
      recommendations: analysis.recommendations
    };
  }

  cleanup(): Promise<void> {
    return this.testSuite.cleanup();
  }
}