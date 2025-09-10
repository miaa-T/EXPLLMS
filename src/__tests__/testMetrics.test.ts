import { describe, it, expect, beforeEach } from 'vitest';
import { TestMetricsCollector } from '../utils/testMetrics';

describe('TestMetricsCollector', () => {
  let collector: TestMetricsCollector;

  beforeEach(() => {
    collector = new TestMetricsCollector();
    collector.startTestRun();
  });

  it('should calculate pass rate correctly', () => {
    // Add some test results
    collector.addTestResult({
      name: 'Test 1',
      status: 'passed',
      duration: 100,
      fileName: 'test1.ts'
    });

    collector.addTestResult({
      name: 'Test 2',
      status: 'failed',
      duration: 150,
      fileName: 'test1.ts'
    });

    collector.addTestResult({
      name: 'Test 3',
      status: 'passed',
      duration: 50,
      fileName: 'test1.ts'
    });

    const report = collector.generateReport();
    expect(report.metrics.passRate).toBe(66.66666666666666);
  });

  it('should detect redundant tests', () => {
    collector.addTestResult({
      name: 'should handle user login',
      status: 'passed',
      duration: 100,
      fileName: 'auth.test.ts'
    });

    collector.addTestResult({
      name: 'should handle user login process',
      status: 'passed',
      duration: 120,
      fileName: 'auth.test.ts'
    });

    collector.addTestResult({
      name: 'completely different test',
      status: 'passed',
      duration: 50,
      fileName: 'auth.test.ts'
    });

    const report = collector.generateReport();
    expect(report.metrics.redundancyScore).toBeGreaterThan(0);
  });

  it('should handle long test execution times', () => {
    collector.addTestResult({
      name: 'slow test',
      status: 'passed',
      duration: 5000, // 5 seconds
      fileName: 'slow.test.ts'
    });

    const report = collector.generateReport();
    expect(report.recommendations).toContain('⏱️ Test execution time is high. Consider optimizing slow tests.');
  });

  it('should generate meaningful recommendations', () => {
    // Add failing tests
    for (let i = 0; i < 5; i++) {
      collector.addTestResult({
        name: `failing test ${i}`,
        status: 'failed',
        duration: 100,
        fileName: 'failing.test.ts'
      });
    }

    // Add passing tests
    for (let i = 0; i < 2; i++) {
      collector.addTestResult({
        name: `passing test ${i}`,
        status: 'passed',
        duration: 100,
        fileName: 'passing.test.ts'
      });
    }

    const report = collector.generateReport();
    expect(report.metrics.passRate).toBeLessThan(80);
    expect(report.recommendations).toContain('❌ Pass rate is below 80%. Consider reviewing failed tests and fixing issues.');
  });
});
