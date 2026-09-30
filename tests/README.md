# MedMesh PouchDB Testing Framework

This comprehensive testing framework provides robust validation of the MedMesh PouchDB database functionality, including unit tests, integration tests, performance benchmarks, and stress testing capabilities.

## Overview

The testing framework is designed to ensure the reliability, performance, and data integrity of the MedMesh PouchDB database system. It includes:

- **Mock Data Generation**: Realistic medical data for testing
- **Unit Tests**: Individual component testing
- **Integration Tests**: Cross-component functionality testing
- **Performance Tests**: Benchmarking and performance analysis
- **Stress Tests**: High-load and reliability testing
- **Data Validation**: Comprehensive data integrity checks
- **Test Reporting**: Detailed HTML and JSON reports

## Directory Structure

```
tests/
├── config/
│   └── test-config.json          # Test configuration settings
├── helpers/
│   ├── TestDatabase.ts           # Test database utilities
│   ├── TestReporter.ts           # Test reporting functionality
│   └── TestValidator.ts          # Data validation tools
├── mocks/
│   └── MedicalDataGenerator.ts   # Realistic mock data generation
├── unit/
│   ├── UserRepository.test.ts    # User repository tests
│   ├── PatientRepository.test.ts # Patient repository tests
│   └── MedicalRecordRepository.test.ts # Medical record tests
├── integration/
│   └── SyncIntegration.test.ts   # Sync functionality integration tests
├── performance/
│   ├── PerformanceTestSuite.ts   # Performance benchmarking
│   └── StressTestRunner.ts       # Stress testing framework
├── test-runner.js                # Main test runner script
└── README.md                     # This documentation
```

## Quick Start

### Prerequisites

- Node.js (v14 or higher)
- npm or yarn

### Installation

The test framework uses the same dependencies as the main MedMesh project. Ensure all dependencies are installed:

```bash
npm install
```

### Running Tests

#### Run All Tests
```bash
npm run test
# or
node tests/test-runner.js
```

#### Run Specific Test Suites
```bash
# Unit tests only
node tests/test-runner.js unit

# Integration tests only
node tests/test-runner.js integration

# Performance tests only
node tests/test-runner.js performance

# Stress tests only
node tests/test-runner.js stress

# Sync functionality tests only
node tests/test-runner.js sync

# Data validation tests only
node tests/test-runner.js validation
```

#### Generate Demo Data
```bash
node tests/test-runner.js generate-data
```

## Test Configuration

The test configuration is stored in `tests/config/test-config.json`:

```json
{
  "database": {
    "testDbName": "medmesh_test_db",
    "resetBetweenTests": true,
    "cleanupAfterTest": true
  },
  "mockData": {
    "users": {
      "count": 10,
      "roleDistribution": {
        "patient": 0.7,
        "doctor": 0.3
      }
    },
    "patients": {
      "count": 50,
      "recordsPerPatient": {
        "min": 5,
        "max": 25
      }
    },
    "medicalRecords": {
      "recordTypes": ["diagnosis", "prescription", "test", "note"],
      "typeDistribution": {
        "diagnosis": 0.25,
        "prescription": 0.30,
        "test": 0.25,
        "note": 0.20
      }
    }
  },
  "performance": {
    "stressTest": {
      "recordCount": 1000,
      "concurrentOperations": 10,
      "maxExecutionTime": 30000
    },
    "bulkOperations": {
      "batchSizes": [10, 50, 100, 500]
    }
  },
  "reporting": {
    "outputDir": "./test-results",
    "formats": ["json", "html"],
    "includeCoverage": true
  }
}
```

## Test Categories

### 1. Unit Tests

Unit tests focus on individual repository components:

- **UserRepository**: User CRUD operations, role validation, device user management
- **PatientRepository**: Patient CRUD operations, search functionality, data validation
- **MedicalRecordRepository**: Record CRUD operations, patient relationships, sync status

Key features:
- Isolated testing of individual methods
- Mock data generation for realistic test scenarios
- Performance benchmarks for CRUD operations
- Error handling and edge case validation

### 2. Integration Tests

Integration tests verify cross-component functionality:

- **User-Patient Relationships**: Validating user-patient associations
- **Patient-Medical Record Relationships**: Ensuring referential integrity
- **Sync Functionality**: Testing data synchronization between devices
- **Conflict Resolution**: Handling data conflicts during sync
- **Data Recovery**: Testing recovery from partial sync failures

Key scenarios:
- Bidirectional data synchronization
- Conflict detection and resolution
- Incremental sync performance
- Network interruption handling
- Large dataset synchronization

### 3. Performance Tests

Performance tests measure and analyze system performance:

- **CRUD Performance**: Create, read, update, delete operation benchmarks
- **Query Performance**: Search and filter operation speed
- **Bulk Operations**: Batch processing efficiency
- **Memory Usage**: Resource consumption analysis
- **Database Size**: Storage efficiency evaluation

Metrics collected:
- Operation execution time
- Items processed per second
- Memory usage during operations
- Database size growth
- Concurrent operation performance

### 4. Stress Tests

Stress tests evaluate system behavior under extreme conditions:

- **High Volume Operations**: Large dataset processing
- **Concurrent Access**: Multiple simultaneous operations
- **Memory Stress**: Extended operation sessions
- **Resource Exhaustion**: Behavior under resource constraints
- **Data Integrity**: Maintaining consistency under stress

Stress test scenarios:
- 1000+ concurrent database operations
- Large dataset creation (10,000+ records)
- Memory leak detection
- Database recovery from failures
- Performance degradation analysis

### 5. Data Validation

Comprehensive data integrity validation:

- **Entity Validation**: Ensuring data quality and consistency
- **Relationship Validation**: Verifying referential integrity
- **Business Rule Validation**: Checking medical data constraints
- **Cross-Entity Consistency**: Validating data relationships
- **Performance Impact**: Validation overhead measurement

## Mock Data Generation

The `MedicalDataGenerator` class creates realistic medical test data:

### Features

- **Realistic Medical Data**: Actual medical conditions, medications, and procedures
- **Data Relationships**: Proper patient-user and record-patient relationships
- **Variety and Diversity**: Wide range of medical scenarios
- **Performance Data**: Scalable data generation for stress testing

### Generated Data Types

- **Users**: Doctors and patients with realistic names and roles
- **Patients**: Complete patient profiles with demographics
- **Medical Records**: Various record types (diagnosis, prescription, test, note)
- **Sync Operations**: Realistic sync scenarios for testing

### Usage Example

```typescript
import { MedicalDataGenerator } from './tests/mocks/MedicalDataGenerator';

// Generate comprehensive test dataset
const testData = MedicalDataGenerator.generateTestData({
  userCount: 20,
  patientCount: 100,
  recordsPerPatient: { min: 5, max: 25 }
});

console.log(`Generated ${testData.statistics.totalPatients} patients`);
console.log(`Generated ${testData.statistics.totalRecords} medical records`);
```

## Test Reporting

The framework generates comprehensive test reports:

### Report Types

1. **Console Output**: Real-time test progress and results
2. **JSON Reports**: Machine-readable test data
3. **HTML Reports**: Interactive, human-readable reports with charts

### Report Contents

- **Test Summary**: Overall test results and statistics
- **Suite Details**: Individual test suite performance
- **Performance Metrics**: Detailed performance analysis
- **Issues and Warnings**: Validation problems and recommendations
- **System Information**: Test environment details

### Report Location

Reports are saved to the `test-results/` directory by default:
- `medmesh-test-report-[timestamp].json`
- `medmesh-test-report-[timestamp].html`

## Test Database

The `TestDatabase` class provides isolated testing environments:

### Features

- **Database Isolation**: Separate test databases for each test run
- **Cleanup Management**: Automatic database cleanup between tests
- **Performance Measurement**: Built-in timing and metrics collection
- **Data Validation**: Integrity checking capabilities
- **Concurrent Support**: Multiple database instances for parallel testing

### Usage Example

```typescript
import { TestDatabase } from './tests/helpers/TestDatabase';

const testDb = new TestDatabase('my_test_db');
await testDb.reset();
await testDb.createIndexes();

// Perform database operations...
const validation = await testDb.validateDataIntegrity();

await testDb.destroy();
```

## Custom Tests

### Adding New Unit Tests

1. Create test file in `tests/unit/` directory
2. Import necessary test utilities
3. Use TestDatabase for isolated testing
4. Add assertions and validations

Example:
```typescript
import { TestDatabase } from '../helpers/TestDatabase';
import { MedicalDataGenerator } from '../mocks/MedicalDataGenerator';

describe('Custom Repository', () => {
  let testDb: TestDatabase;

  beforeEach(async () => {
    testDb = new TestDatabase();
    await testDb.reset();
  });

  afterEach(async () => {
    await testDb.destroy();
  });

  it('should perform custom operation', async () => {
    // Test implementation
  });
});
```

### Adding Performance Tests

```typescript
import { PerformanceTestSuite } from '../performance/PerformanceTestSuite';

const perfSuite = new PerformanceTestSuite();
await perfSuite.initialize();

const results = await perfSuite.testCustomOperation([10, 50, 100]);
await perfSuite.cleanup();
```

### Adding Validation Rules

```typescript
import { TestValidator } from '../helpers/TestValidator';

const validator = new TestValidator();
validator.addCustomRule({
  name: 'Custom Validation Rule',
  description: 'Validates specific business logic',
  validate: (data) => {
    // Validation logic
    return { isValid: true, issues: [], warnings: [], statistics: {} };
  }
});
```

## Continuous Integration

### CI/CD Integration

The test framework is designed for CI/CD integration:

```bash
# Run tests in CI environment
node tests/test-runner.js

# Generate reports for artifacts
node tests/test-runner.js --report-format junit --output ./test-results/
```

### GitHub Actions Example

```yaml
name: Database Tests

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      - uses: actions/setup-node@v2
        with:
          node-version: '16'
      - run: npm install
      - run: node tests/test-runner.js
      - uses: actions/upload-artifact@v2
        with:
          name: test-reports
          path: test-results/
```

## Troubleshooting

### Common Issues

1. **Database Connection Errors**
   - Ensure PouchDB dependencies are installed
   - Check database file permissions
   - Verify database cleanup between tests

2. **Performance Test Failures**
   - Increase timeout values in test configuration
   - Check system resources availability
   - Monitor memory usage during tests

3. **Mock Data Issues**
   - Verify data generation parameters
   - Check for realistic medical data constraints
   - Ensure proper data relationships

4. **Report Generation Problems**
   - Verify output directory permissions
   - Check disk space availability
   - Ensure report format dependencies

### Debug Mode

Enable debug logging:
```bash
DEBUG=medmesh:* node tests/test-runner.js
```

### Test Isolation

Tests are isolated by design:
- Each test suite uses a separate database
- Database cleanup occurs between tests
- Mock data is generated per test
- No shared state between tests

## Contributing

### Adding Tests

1. Follow existing test patterns and conventions
2. Use the provided test utilities and helpers
3. Include both positive and negative test cases
4. Add performance benchmarks for new features
5. Update documentation for new test scenarios

### Code Style

- Use TypeScript for type safety
- Follow the existing code style
- Include comprehensive test descriptions
- Add meaningful assertions
- Handle errors appropriately

## Performance Benchmarks

### Expected Performance

Based on testing results, the following performance targets are expected:

| Operation | Small Dataset | Medium Dataset | Large Dataset |
|-----------|---------------|----------------|---------------|
| User Creation | < 10ms | < 25ms | < 50ms |
| Patient Creation | < 15ms | < 35ms | < 75ms |
| Medical Record Creation | < 20ms | < 50ms | < 100ms |
| Patient Search | < 25ms | < 60ms | < 125ms |
| Record Query | < 30ms | < 75ms | < 150ms |

### Stress Test Targets

- **Concurrent Operations**: Handle 20+ simultaneous operations
- **Memory Usage**: < 100MB for 1000+ records
- **Database Size**: < 50MB for 10,000 records
- **Success Rate**: > 99% under normal load
- **Recovery Time**: < 5 seconds for failure recovery

## Support

For questions, issues, or contributions:

1. Check existing documentation and test examples
2. Review test output logs for detailed error information
3. Use debug mode for detailed troubleshooting
4. Refer to the main project documentation
5. Create GitHub issues for bugs or feature requests

## License

This testing framework is part of the MedMesh project and follows the same licensing terms.