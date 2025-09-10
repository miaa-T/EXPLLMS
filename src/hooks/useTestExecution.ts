import { useState, useCallback, useEffect } from 'react';
import { TestResult, TestConfiguration } from '../types/test';
import { TestRunner } from '../utils/testRunner';
import { logStore, LogEntry } from '../utils/logStore';

interface UseTestExecutionReturn {
  runTests: (config: TestConfiguration) => Promise<void>;
  results: TestResult[];
  metrics: {
    passRate: number;
    codeCoverage: {
      lines: number;
      branches: number;
      functions: number;
    };
    redundancyScore: number;
    executionTime: number;
  } | null;
  isRunning: boolean;
  logs: LogEntry[];
  error: string | null;
}

export function useTestExecution(): UseTestExecutionReturn {
  const [results, setResults] = useState<TestResult[]>([]);
  const [metrics, setMetrics] = useState<UseTestExecutionReturn['metrics']>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Subscribe to log updates
  useEffect(() => {
    const unsubscribe = logStore.subscribe(setLogs);
    return unsubscribe;
  }, []);

  const runTests = useCallback(async (config: TestConfiguration) => {
    setIsRunning(true);
    setError(null);
    
    try {
      const runner = new TestRunner(config);
      const testResults = await runner.runTests();
      const report = runner.getMetricsReport();
      
      setResults(testResults);
      setMetrics(report.metrics);
      
      // Add metrics to logs
      console.log('Test Execution Summary:');
      console.log(`Pass Rate: ${report.metrics.passRate.toFixed(2)}%`);
      console.log(`Total Tests: ${testResults.length}`);
      console.log(`Execution Time: ${report.metrics.executionTime}ms`);
      
      if (report.recommendations.length > 0) {
        console.log('\nRecommendations:');
        report.recommendations.forEach(rec => console.log(rec));
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      setError(errorMessage);
      console.error('Test execution failed:', errorMessage);
    } finally {
      setIsRunning(false);
    }
  }, []);

  return {
    runTests,
    results,
    metrics,
    isRunning,
    logs,
    error
  };
}
