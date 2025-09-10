import { TestMetricsCollector } from './testMetrics';
import { TestConfiguration, TestResult } from '../types/test';
import { logStore } from './logStore';

export class TestRunner {
  private metricsCollector: TestMetricsCollector;
  private config: TestConfiguration;

  constructor(config: TestConfiguration) {
    this.metricsCollector = new TestMetricsCollector();
    this.config = config;
  }

  async runTests(): Promise<TestResult[]> {
    this.metricsCollector.startTestRun();
    logStore.clearLogs();

    try {
      // Call the test runner API
      const response = await fetch('http://localhost:5001/api/runner/run', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          testFile: this.config.testFile
        })
      });

      if (!response.ok) {
        throw new Error('Failed to run tests: ' + response.statusText);
      }

      const { success, results, error, output } = await response.json();

      if (!success) {
        throw new Error(error || 'Test execution failed');
      }

      // Log any test output
      if (output) {
        console.log('Test output:', output);
      }

      // Process and collect metrics
      const testResults = this.parseTestResults(results);
      testResults.forEach((result: TestResult) => this.metricsCollector.addTestResult(result));
      
      return testResults;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.error(`Error running tests: ${errorMessage}`);
      throw error;
    }
  }

  private parseTestResults(results: any): TestResult[] {
    // Handle the test results from the server response
    if (!results || !Array.isArray(results)) {
      return [];
    }

    return results.map((result: any) => ({
      name: result.name || 'Unknown Test',
      status: result.status || 'failed',
      duration: result.duration || 0,
      error: result.error,
      fileName: result.fileName || this.config.testFile || 'unknown',
      line: result.line,
      column: result.column
    }));
  }

  getLogs() {
    return logStore.getLogs().map(log => log.message);
  }

  getMetricsReport() {
    return {
      total: this.metricsCollector.getTotalTests(),
      passed: this.metricsCollector.getPassedTests(),
      failed: this.metricsCollector.getFailedTests()
    };
  }
}
