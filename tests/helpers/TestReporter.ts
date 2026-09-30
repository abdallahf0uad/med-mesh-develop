import * as fs from 'fs';
import * as path from 'path';
import { PerformanceMetrics } from '../performance/PerformanceTestSuite';

interface TestResult {
  testName: string;
  suite: string;
  status: 'passed' | 'failed' | 'skipped';
  duration: number;
  error?: string;
  details?: any;
}

interface TestSuiteResult {
  suiteName: string;
  tests: TestResult[];
  totalTests: number;
  passedTests: number;
  failedTests: number;
  skippedTests: number;
  duration: number;
  timestamp: Date;
}

interface TestReport {
  timestamp: Date;
  summary: {
    totalSuites: number;
    totalTests: number;
    passedTests: number;
    failedTests: number;
    skippedTests: number;
    totalDuration: number;
    successRate: number;
  };
  suites: TestSuiteResult[];
  performanceMetrics?: PerformanceMetrics[];
  systemInfo?: any;
  recommendations?: string[];
}

export class TestReporter {
  private report: TestReport;
  private outputDir: string;

  constructor(outputDir: string = './test-results') {
    this.outputDir = outputDir;
    this.report = this.initializeReport();
    this.ensureOutputDirectory();
  }

  private initializeReport(): TestReport {
    return {
      timestamp: new Date(),
      summary: {
        totalSuites: 0,
        totalTests: 0,
        passedTests: 0,
        failedTests: 0,
        skippedTests: 0,
        totalDuration: 0,
        successRate: 0
      },
      suites: []
    };
  }

  private ensureOutputDirectory(): void {
    if (!fs.existsSync(this.outputDir)) {
      fs.mkdirSync(this.outputDir, { recursive: true });
    }
  }

  startSuite(suiteName: string): void {
    const suite: TestSuiteResult = {
      suiteName,
      tests: [],
      totalTests: 0,
      passedTests: 0,
      failedTests: 0,
      skippedTests: 0,
      duration: 0,
      timestamp: new Date()
    };

    this.report.suites.push(suite);
  }

  addTestResult(testResult: Omit<TestResult, 'suite'>): void {
    const currentSuite = this.report.suites[this.report.suites.length - 1];
    if (!currentSuite) {
      throw new Error('No test suite started. Call startSuite() first.');
    }

    const test: TestResult = {
      ...testResult,
      suite: currentSuite.suiteName
    };

    currentSuite.tests.push(test);
    this.updateSuiteSummary(currentSuite);
    this.updateReportSummary();
  }

  private updateSuiteSummary(suite: TestSuiteResult): void {
    suite.totalTests = suite.tests.length;
    suite.passedTests = suite.tests.filter(t => t.status === 'passed').length;
    suite.failedTests = suite.tests.filter(t => t.status === 'failed').length;
    suite.skippedTests = suite.tests.filter(t => t.status === 'skipped').length;
    suite.duration = suite.tests.reduce((total, test) => total + test.duration, 0);
  }

  private updateReportSummary(): void {
    const allTests = this.report.suites.flatMap(suite => suite.tests);

    this.report.summary = {
      totalSuites: this.report.suites.length,
      totalTests: allTests.length,
      passedTests: allTests.filter(t => t.status === 'passed').length,
      failedTests: allTests.filter(t => t.status === 'failed').length,
      skippedTests: allTests.filter(t => t.status === 'skipped').length,
      totalDuration: this.report.suites.reduce((total, suite) => total + suite.duration, 0),
      successRate: 0
    };

    if (this.report.summary.totalTests > 0) {
      this.report.summary.successRate = (this.report.summary.passedTests / this.report.summary.totalTests) * 100;
    }
  }

  setPerformanceMetrics(metrics: PerformanceMetrics[]): void {
    this.report.performanceMetrics = metrics;
  }

  setSystemInfo(systemInfo: any): void {
    this.report.systemInfo = systemInfo;
  }

  setRecommendations(recommendations: string[]): void {
    this.report.recommendations = recommendations;
  }

  generateConsoleReport(): void {
    console.log('\n' + '='.repeat(80));
    console.log('MEDMESH POUCHDB TEST REPORT');
    console.log('='.repeat(80));
    console.log(`Generated: ${this.report.timestamp.toISOString()}`);
    console.log(`Total Duration: ${(this.report.summary.totalDuration / 1000).toFixed(2)}s`);
    console.log('');

    // Summary
    console.log('SUMMARY:');
    console.log(`Total Suites: ${this.report.summary.totalSuites}`);
    console.log(`Total Tests: ${this.report.summary.totalTests}`);
    console.log(`Passed: ${this.report.summary.passedTests} ✅`);
    console.log(`Failed: ${this.report.summary.failedTests} ❌`);
    console.log(`Skipped: ${this.report.summary.skippedTests} ⏭️`);
    console.log(`Success Rate: ${this.report.summary.successRate.toFixed(1)}%`);
    console.log('');

    // Suite details
    for (const suite of this.report.suites) {
      console.log(`SUITE: ${suite.suiteName}`);
      console.log(`- Duration: ${(suite.duration / 1000).toFixed(2)}s`);
      console.log(`- Tests: ${suite.totalTests} (${suite.passedTests} passed, ${suite.failedTests} failed)`);

      // Show failed tests
      const failedTests = suite.tests.filter(t => t.status === 'failed');
      if (failedTests.length > 0) {
        console.log('  Failed Tests:');
        for (const test of failedTests) {
          console.log(`    ❌ ${test.testName} (${(test.duration / 1000).toFixed(2)}s)`);
          if (test.error) {
            console.log(`       Error: ${test.error}`);
          }
        }
      }

      console.log('');
    }

    // Performance metrics
    if (this.report.performanceMetrics && this.report.performanceMetrics.length > 0) {
      console.log('PERFORMANCE METRICS:');
      for (const metric of this.report.performanceMetrics) {
        console.log(`- ${metric.operation}:`);
        console.log(`  Items: ${metric.itemCount}, Avg Time: ${metric.averageTimeMs.toFixed(2)}ms, Rate: ${metric.itemsPerSecond.toFixed(1)} items/s`);
        if (metric.memoryUsageMB) {
          console.log(`  Memory Usage: ${metric.memoryUsageMB.toFixed(2)}MB`);
        }
      }
      console.log('');
    }

    // Recommendations
    if (this.report.recommendations && this.report.recommendations.length > 0) {
      console.log('RECOMMENDATIONS:');
      for (const recommendation of this.report.recommendations) {
        console.log(`- ${recommendation}`);
      }
      console.log('');
    }

    console.log('='.repeat(80));
  }

  generateJsonReport(): string {
    return JSON.stringify(this.report, null, 2);
  }

  generateHtmlReport(): string {
    const html = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>MedMesh PouchDB Test Report</title>
    <style>
        body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            margin: 0;
            padding: 20px;
            background-color: #f5f5f5;
        }
        .container {
            max-width: 1200px;
            margin: 0 auto;
            background-color: white;
            padding: 30px;
            border-radius: 8px;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
        }
        .header {
            text-align: center;
            margin-bottom: 30px;
            border-bottom: 2px solid #e0e0e0;
            padding-bottom: 20px;
        }
        .header h1 {
            color: #2c3e50;
            margin: 0;
        }
        .timestamp {
            color: #7f8c8d;
            margin-top: 10px;
        }
        .summary {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 20px;
            margin-bottom: 30px;
        }
        .summary-card {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 20px;
            border-radius: 8px;
            text-align: center;
        }
        .summary-card h3 {
            margin: 0 0 10px 0;
            font-size: 2em;
        }
        .summary-card p {
            margin: 0;
            opacity: 0.9;
        }
        .passed { background: linear-gradient(135deg, #11998e 0%, #38ef7d 100%); }
        .failed { background: linear-gradient(135deg, #eb3349 0%, #f45c43 100%); }
        .skipped { background: linear-gradient(135deg, #ffd89b 0%, #19547b 100%); }
        .duration { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); }

        .section {
            margin-bottom: 30px;
        }
        .section h2 {
            color: #2c3e50;
            border-bottom: 1px solid #e0e0e0;
            padding-bottom: 10px;
        }
        .suite {
            background-color: #f8f9fa;
            border: 1px solid #e9ecef;
            border-radius: 6px;
            margin-bottom: 20px;
            overflow: hidden;
        }
        .suite-header {
            background-color: #e9ecef;
            padding: 15px;
            font-weight: bold;
            color: #495057;
        }
        .suite-body {
            padding: 15px;
        }
        .test {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 8px 0;
            border-bottom: 1px solid #e9ecef;
        }
        .test:last-child {
            border-bottom: none;
        }
        .test-name {
            flex: 1;
        }
        .test-status {
            padding: 4px 12px;
            border-radius: 4px;
            font-size: 0.8em;
            font-weight: bold;
        }
        .status-passed { background-color: #d4edda; color: #155724; }
        .status-failed { background-color: #f8d7da; color: #721c24; }
        .status-skipped { background-color: #fff3cd; color: #856404; }
        .error-message {
            margin-top: 5px;
            color: #dc3545;
            font-size: 0.9em;
            font-family: monospace;
            background-color: #f8d7da;
            padding: 10px;
            border-radius: 4px;
        }
        .performance-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 15px;
        }
        .performance-table th,
        .performance-table td {
            padding: 12px;
            text-align: left;
            border-bottom: 1px solid #e0e0e0;
        }
        .performance-table th {
            background-color: #f8f9fa;
            font-weight: bold;
            color: #495057;
        }
        .recommendations {
            background-color: #d1ecf1;
            border: 1px solid #bee5eb;
            border-radius: 6px;
            padding: 20px;
        }
        .recommendations ul {
            margin: 0;
            padding-left: 20px;
        }
        .recommendations li {
            margin-bottom: 8px;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>MedMesh PouchDB Test Report</h1>
            <div class="timestamp">Generated: ${this.report.timestamp.toISOString()}</div>
        </div>

        <div class="summary">
            <div class="summary-card">
                <h3>${this.report.summary.totalTests}</h3>
                <p>Total Tests</p>
            </div>
            <div class="summary-card passed">
                <h3>${this.report.summary.passedTests}</h3>
                <p>Passed</p>
            </div>
            <div class="summary-card failed">
                <h3>${this.report.summary.failedTests}</h3>
                <p>Failed</p>
            </div>
            <div class="summary-card skipped">
                <h3>${this.report.summary.skippedTests}</h3>
                <p>Skipped</p>
            </div>
            <div class="summary-card duration">
                <h3>${(this.report.summary.totalDuration / 1000).toFixed(2)}s</h3>
                <p>Total Duration</p>
            </div>
        </div>

        <div class="section">
            <h2>Success Rate: ${this.report.summary.successRate.toFixed(1)}%</h2>
        </div>

        <div class="section">
            <h2>Test Suites</h2>
            ${this.report.suites.map(suite => `
                <div class="suite">
                    <div class="suite-header">
                        ${suite.suiteName} (${suite.passedTests}/${suite.totalTests} passed) - ${(suite.duration / 1000).toFixed(2)}s
                    </div>
                    <div class="suite-body">
                        ${suite.tests.map(test => `
                            <div class="test">
                                <div class="test-name">${test.testName}</div>
                                <div>
                                    <span class="test-status status-${test.status}">${test.status.toUpperCase()}</span>
                                    <span style="margin-left: 10px; color: #6c757d;">${(test.duration / 1000).toFixed(2)}s</span>
                                </div>
                            </div>
                            ${test.error ? `<div class="error-message">${test.error}</div>` : ''}
                        `).join('')}
                    </div>
                </div>
            `).join('')}
        </div>

        ${this.report.performanceMetrics && this.report.performanceMetrics.length > 0 ? `
        <div class="section">
            <h2>Performance Metrics</h2>
            <table class="performance-table">
                <thead>
                    <tr>
                        <th>Operation</th>
                        <th>Items</th>
                        <th>Total Time (ms)</th>
                        <th>Avg Time (ms)</th>
                        <th>Items/Second</th>
                        <th>Memory (MB)</th>
                    </tr>
                </thead>
                <tbody>
                    ${this.report.performanceMetrics.map(metric => `
                        <tr>
                            <td>${metric.operation}</td>
                            <td>${metric.itemCount}</td>
                            <td>${metric.totalTimeMs.toFixed(2)}</td>
                            <td>${metric.averageTimeMs.toFixed(2)}</td>
                            <td>${metric.itemsPerSecond.toFixed(1)}</td>
                            <td>${metric.memoryUsageMB ? metric.memoryUsageMB.toFixed(2) : 'N/A'}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
        ` : ''}

        ${this.report.recommendations && this.report.recommendations.length > 0 ? `
        <div class="section">
            <h2>Recommendations</h2>
            <div class="recommendations">
                <ul>
                    ${this.report.recommendations.map(rec => `<li>${rec}</li>`).join('')}
                </ul>
            </div>
        </div>
        ` : ''}
    </div>
</body>
</html>`;

    return html;
  }

  async saveReports(): Promise<{ jsonPath: string; htmlPath: string }> {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const baseFileName = `medmesh-test-report-${timestamp}`;

    const jsonPath = path.join(this.outputDir, `${baseFileName}.json`);
    const htmlPath = path.join(this.outputDir, `${baseFileName}.html`);

    // Save JSON report
    fs.writeFileSync(jsonPath, this.generateJsonReport(), 'utf-8');

    // Save HTML report
    fs.writeFileSync(htmlPath, this.generateHtmlReport(), 'utf-8');

    console.log(`Test reports saved:`);
    console.log(`  JSON: ${jsonPath}`);
    console.log(`  HTML: ${htmlPath}`);

    return { jsonPath, htmlPath };
  }

  generateCoverageReport(coverageData: any): string {
    // Generate a coverage report based on test coverage data
    const coverage = {
      lines: {
        total: coverageData.lines?.total || 0,
        covered: coverageData.lines?.covered || 0,
        percentage: coverageData.lines?.percentage || 0
      },
      functions: {
        total: coverageData.functions?.total || 0,
        covered: coverageData.functions?.covered || 0,
        percentage: coverageData.functions?.percentage || 0
      },
      branches: {
        total: coverageData.branches?.total || 0,
        covered: coverageData.branches?.covered || 0,
        percentage: coverageData.branches?.percentage || 0
      },
      statements: {
        total: coverageData.statements?.total || 0,
        covered: coverageData.statements?.covered || 0,
        percentage: coverageData.statements?.percentage || 0
      }
    };

    const html = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>MedMesh Test Coverage Report</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 20px; }
        .coverage-summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 20px; margin: 20px 0; }
        .coverage-item { background: #f5f5f5; padding: 20px; border-radius: 8px; text-align: center; }
        .coverage-percentage { font-size: 2em; font-weight: bold; margin: 10px 0; }
        .high { color: #28a745; }
        .medium { color: #ffc107; }
        .low { color: #dc3545; }
    </style>
</head>
<body>
    <h1>Test Coverage Report</h1>
    <div class="coverage-summary">
        <div class="coverage-item">
            <h3>Lines</h3>
            <div class="coverage-percentage ${coverage.lines.percentage >= 80 ? 'high' : coverage.lines.percentage >= 60 ? 'medium' : 'low'}">
                ${coverage.lines.percentage.toFixed(1)}%
            </div>
            <div>${coverage.lines.covered} / ${coverage.lines.total}</div>
        </div>
        <div class="coverage-item">
            <h3>Functions</h3>
            <div class="coverage-percentage ${coverage.functions.percentage >= 80 ? 'high' : coverage.functions.percentage >= 60 ? 'medium' : 'low'}">
                ${coverage.functions.percentage.toFixed(1)}%
            </div>
            <div>${coverage.functions.covered} / ${coverage.functions.total}</div>
        </div>
        <div class="coverage-item">
            <h3>Branches</h3>
            <div class="coverage-percentage ${coverage.branches.percentage >= 80 ? 'high' : coverage.branches.percentage >= 60 ? 'medium' : 'low'}">
                ${coverage.branches.percentage.toFixed(1)}%
            </div>
            <div>${coverage.branches.covered} / ${coverage.branches.total}</div>
        </div>
        <div class="coverage-item">
            <h3>Statements</h3>
            <div class="coverage-percentage ${coverage.statements.percentage >= 80 ? 'high' : coverage.statements.percentage >= 60 ? 'medium' : 'low'}">
                ${coverage.statements.percentage.toFixed(1)}%
            </div>
            <div>${coverage.statements.covered} / ${coverage.statements.total}</div>
        </div>
    </div>
</body>
</html>`;

    return html;
  }

  generateBenchmarkReport(benchmarkData: any): string {
    const html = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>MedMesh Performance Benchmark Report</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 20px; }
        .benchmark-chart { margin: 20px 0; }
        .benchmark-item { background: #f8f9fa; padding: 15px; margin: 10px 0; border-radius: 5px; }
        .benchmark-value { font-size: 1.5em; font-weight: bold; color: #007bff; }
    </style>
</head>
<body>
    <h1>Performance Benchmark Report</h1>
    <div class="benchmark-chart">
        ${Object.entries(benchmarkData).map(([key, value]: [string, any]) => `
            <div class="benchmark-item">
                <h3>${key}</h3>
                <div class="benchmark-value">${typeof value === 'object' ? JSON.stringify(value, null, 2) : value}</div>
            </div>
        `).join('')}
    </div>
</body>
</html>`;

    return html;
  }

  getReport(): TestReport {
    return { ...this.report };
  }

  reset(): void {
    this.report = this.initializeReport();
  }
}