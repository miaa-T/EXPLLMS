import React from 'react';
import { useTestExecution } from '../hooks/useTestExecution';

interface TestExecutionPanelProps {
  onClose?: () => void;
}

const TestExecutionPanel: React.FC<TestExecutionPanelProps> = ({ onClose }) => {
  const {
    runTests,
    results,
    metrics,
    isRunning,
    logs,
    error
  } = useTestExecution();

  const handleRunTests = async () => {
    await runTests({
      testDir: 'src/__tests__',
      testFilePattern: '**/*.test.ts',
      parallel: true
    });
  };

  return (
    <div className="p-4 bg-gray-50 rounded-lg">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-xl font-semibold">Test Execution Panel</h2>
        {onClose && (
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700"
          >
            ✕
          </button>
        )}
      </div>

      <div className="mb-4">
        <button
          onClick={handleRunTests}
          disabled={isRunning}
          className={`px-4 py-2 rounded-md ${
            isRunning
              ? 'bg-gray-300'
              : 'bg-blue-500 hover:bg-blue-600 text-white'
          }`}
        >
          {isRunning ? 'Running Tests...' : 'Run Tests'}
        </button>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-100 text-red-700 rounded-md">
          {error}
        </div>
      )}

      {metrics && (
        <div className="mb-4 grid grid-cols-2 gap-4">
          <div className="p-3 bg-white rounded-md shadow-sm">
            <h3 className="font-medium mb-2">Pass Rate</h3>
            <div className="text-2xl font-bold text-blue-600">
              {metrics.passRate.toFixed(1)}%
            </div>
          </div>

          <div className="p-3 bg-white rounded-md shadow-sm">
            <h3 className="font-medium mb-2">Code Coverage</h3>
            <div>
              <div>Lines: {metrics.codeCoverage.lines}%</div>
              <div>Branches: {metrics.codeCoverage.branches}%</div>
              <div>Functions: {metrics.codeCoverage.functions}%</div>
            </div>
          </div>

          <div className="p-3 bg-white rounded-md shadow-sm">
            <h3 className="font-medium mb-2">Execution Time</h3>
            <div className="text-2xl font-bold text-green-600">
              {metrics.executionTime}ms
            </div>
          </div>

          <div className="p-3 bg-white rounded-md shadow-sm">
            <h3 className="font-medium mb-2">Redundancy Score</h3>
            <div className="text-2xl font-bold text-yellow-600">
              {metrics.redundancyScore}
            </div>
          </div>
        </div>
      )}

      <div className="mb-4">
        <h3 className="font-medium mb-2">Test Results</h3>
        <div className="bg-white rounded-md shadow-sm">
          {results?.map((result, index) => (
            <div
              key={`${result.fileName}-${result.name}-${index}`}
              className={`p-3 border-b last:border-b-0 ${
                result.status === 'passed'
                  ? 'text-green-700'
                  : result.status === 'failed'
                  ? 'text-red-700'
                  : 'text-yellow-700'
              }`}
            >
              <div className="flex items-center">
                <span className="mr-2">
                  {result.status === 'passed' ? '✓' : result.status === 'failed' ? '×' : '⚠'}
                </span>
                <div>
                  <div className="font-medium">{result.name}</div>
                  <div className="text-sm opacity-75">
                    {result.fileName} ({result.duration}ms)
                  </div>
                </div>
              </div>
              {result.error && (
                <pre className="mt-2 p-2 bg-red-50 text-red-700 rounded text-sm whitespace-pre-wrap">
                  {result.error}
                </pre>
              )}
            </div>
          ))}
        </div>
      </div>

      <div>
        <h3 className="font-medium mb-2">Console Output</h3>
        <div className="bg-gray-900 text-gray-100 rounded-md p-3 max-h-60 overflow-y-auto font-mono text-sm">
          {logs.map((log, index) => (
            <div
              key={`${log.timestamp}-${index}`}
              className={`${
                log.level === 'error'
                  ? 'text-red-400'
                  : log.level === 'warn'
                  ? 'text-yellow-400'
                  : 'text-gray-300'
              }`}
            >
              {new Date(log.timestamp).toLocaleTimeString()}: {log.message}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default TestExecutionPanel;
