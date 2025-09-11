import React, { useState } from 'react';
import { 
  CheckCircle, 
  XCircle, 
  Clock, 
  AlertTriangle, 
  ChevronDown, 
  ChevronRight,
  Play,
  FileText,
  Terminal,
  BarChart3,
  Eye,
  EyeOff
} from 'lucide-react';

interface TestResult {
  name: string;
  status: 'passed' | 'failed' | 'skipped';
  duration: number;
  error?: string;
  fileName: string;
  line?: number;
  column?: number;
}

interface TestSuite {
  name: string;
  fileName: string;
  results: TestResult[];
  duration: number;
  passed: number;
  failed: number;
  skipped: number;
}

interface TestResultsPanelProps {
  results: TestResult[];
  totalDuration: number;
  isRunning: boolean;
  onRunTests?: () => void;
  rawOutput?: string;
  className?: string;
}

export const TestResultsPanel: React.FC<TestResultsPanelProps> = ({
  results,
  totalDuration,
  isRunning,
  onRunTests,
  rawOutput = '',
  className = ''
}) => {
  const [expandedSuites, setExpandedSuites] = useState<Set<string>>(new Set());
  const [expandedTests, setExpandedTests] = useState<Set<string>>(new Set());
  const [showRawOutput, setShowRawOutput] = useState(false);
  const [viewMode, setViewMode] = useState<'summary' | 'detailed' | 'raw'>('summary');

  // Group results by test suite (file)
  const testSuites: TestSuite[] = React.useMemo(() => {
    const suiteMap = new Map<string, TestResult[]>();
    
    results.forEach(result => {
      const fileName = result.fileName || 'Unknown';
      if (!suiteMap.has(fileName)) {
        suiteMap.set(fileName, []);
      }
      suiteMap.get(fileName)!.push(result);
    });

    return Array.from(suiteMap.entries()).map(([fileName, suiteResults]) => {
      const passed = suiteResults.filter(r => r.status === 'passed').length;
      const failed = suiteResults.filter(r => r.status === 'failed').length;
      const skipped = suiteResults.filter(r => r.status === 'skipped').length;
      const duration = suiteResults.reduce((sum, r) => sum + r.duration, 0);

      return {
        name: fileName.replace(/\.test\.(js|ts|jsx|tsx)$/, ''),
        fileName,
        results: suiteResults,
        duration,
        passed,
        failed,
        skipped
      };
    });
  }, [results]);

  // Calculate overall stats
  const totalTests = results.length;
  const totalPassed = results.filter(r => r.status === 'passed').length;
  const totalFailed = results.filter(r => r.status === 'failed').length;
  const totalSkipped = results.filter(r => r.status === 'skipped').length;
  const passRate = totalTests > 0 ? Math.round((totalPassed / totalTests) * 100) : 0;

  // Toggle suite expansion
  const toggleSuite = (fileName: string) => {
    const newExpanded = new Set(expandedSuites);
    if (newExpanded.has(fileName)) {
      newExpanded.delete(fileName);
    } else {
      newExpanded.add(fileName);
    }
    setExpandedSuites(newExpanded);
  };

  // Toggle test expansion
  const toggleTest = (testId: string) => {
    const newExpanded = new Set(expandedTests);
    if (newExpanded.has(testId)) {
      newExpanded.delete(testId);
    } else {
      newExpanded.add(testId);
    }
    setExpandedTests(newExpanded);
  };

  // Get status icon
  const getStatusIcon = (status: TestResult['status'], size: number = 16) => {
    switch (status) {
      case 'passed':
        return <CheckCircle size={size} className="text-green-600" />;
      case 'failed':
        return <XCircle size={size} className="text-red-600" />;
      case 'skipped':
        return <AlertTriangle size={size} className="text-yellow-600" />;
    }
  };

  // Format duration
  const formatDuration = (ms: number) => {
    if (ms < 1000) return `${ms}ms`;
    return `${(ms / 1000).toFixed(2)}s`;
  };

  // Render summary view
  const renderSummaryView = () => (
    <div className="space-y-4">
      {/* Overall Stats */}
      <div className="grid grid-cols-4 gap-4">
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-center">
          <div className="text-2xl font-bold text-blue-600">{totalTests}</div>
          <div className="text-sm text-blue-800">Total Tests</div>
        </div>
        
        <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-center">
          <div className="text-2xl font-bold text-green-600">{totalPassed}</div>
          <div className="text-sm text-green-800">Passed</div>
        </div>
        
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-center">
          <div className="text-2xl font-bold text-red-600">{totalFailed}</div>
          <div className="text-sm text-red-800">Failed</div>
        </div>
        
        <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 text-center">
          <div className="text-2xl font-bold text-gray-600">{formatDuration(totalDuration)}</div>
          <div className="text-sm text-gray-800">Duration</div>
        </div>
      </div>

      {/* Pass Rate Bar */}
      <div className="bg-white border border-gray-200 rounded-lg p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="font-medium">Pass Rate</span>
          <span className={`font-bold ${passRate >= 80 ? 'text-green-600' : passRate >= 60 ? 'text-yellow-600' : 'text-red-600'}`}>
            {passRate}%
          </span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-3">
          <div 
            className={`h-3 rounded-full transition-all duration-500 ${
              passRate >= 80 ? 'bg-green-500' : passRate >= 60 ? 'bg-yellow-500' : 'bg-red-500'
            }`}
            style={{ width: `${passRate}%` }}
          />
        </div>
      </div>

      {/* Test Suites Summary */}
      <div className="space-y-2">
        {testSuites.map(suite => (
          <div key={suite.fileName} className="bg-white border border-gray-200 rounded-lg">
            <div 
              className="flex items-center justify-between p-4 cursor-pointer hover:bg-gray-50"
              onClick={() => toggleSuite(suite.fileName)}
            >
              <div className="flex items-center space-x-3">
                <button className="text-gray-400">
                  {expandedSuites.has(suite.fileName) ? 
                    <ChevronDown size={16} /> : 
                    <ChevronRight size={16} />
                  }
                </button>
                <FileText size={16} className="text-gray-600" />
                <div>
                  <div className="font-medium">{suite.name}</div>
                  <div className="text-sm text-gray-500">{suite.fileName}</div>
                </div>
              </div>
              
              <div className="flex items-center space-x-4 text-sm">
                <div className="flex items-center space-x-2">
                  <CheckCircle size={14} className="text-green-600" />
                  <span>{suite.passed}</span>
                </div>
                {suite.failed > 0 && (
                  <div className="flex items-center space-x-2">
                    <XCircle size={14} className="text-red-600" />
                    <span>{suite.failed}</span>
                  </div>
                )}
                {suite.skipped > 0 && (
                  <div className="flex items-center space-x-2">
                    <AlertTriangle size={14} className="text-yellow-600" />
                    <span>{suite.skipped}</span>
                  </div>
                )}
                <span className="text-gray-500">{formatDuration(suite.duration)}</span>
              </div>
            </div>

            {/* Expanded Suite Details */}
            {expandedSuites.has(suite.fileName) && (
              <div className="border-t border-gray-200 p-4 bg-gray-50">
                <div className="space-y-2">
                  {suite.results.map((test, index) => {
                    const testId = `${suite.fileName}-${index}`;
                    const isExpanded = expandedTests.has(testId);
                    
                    return (
                      <div key={testId} className="bg-white border border-gray-200 rounded">
                        <div 
                          className="flex items-center justify-between p-3 cursor-pointer hover:bg-gray-50"
                          onClick={() => toggleTest(testId)}
                        >
                          <div className="flex items-center space-x-3">
                            {getStatusIcon(test.status, 16)}
                            <span className="font-medium text-sm">{test.name}</span>
                          </div>
                          
                          <div className="flex items-center space-x-2 text-sm text-gray-500">
                            <span>{formatDuration(test.duration)}</span>
                            {test.error && (
                              <button className="text-gray-400">
                                {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Test Error Details */}
                        {test.error && isExpanded && (
                          <div className="border-t border-gray-200 p-3 bg-red-50">
                            <div className="text-sm font-medium text-red-800 mb-2">Error Details:</div>
                            <pre className="text-xs text-red-700 bg-red-100 p-2 rounded overflow-x-auto whitespace-pre-wrap">
                              {test.error}
                            </pre>
                            {test.line && (
                              <div className="text-xs text-red-600 mt-2">
                                Line {test.line}{test.column ? `, Column ${test.column}` : ''}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );

  // Render detailed view
  const renderDetailedView = () => (
    <div className="space-y-3">
      {results.map((test, index) => {
        const testId = `detailed-${index}`;
        const isExpanded = expandedTests.has(testId);
        
        return (
          <div key={testId} className="bg-white border border-gray-200 rounded-lg">
            <div 
              className="flex items-center justify-between p-4 cursor-pointer hover:bg-gray-50"
              onClick={() => toggleTest(testId)}
            >
              <div className="flex items-center space-x-3">
                {getStatusIcon(test.status, 18)}
                <div>
                  <div className="font-medium">{test.name}</div>
                  <div className="text-sm text-gray-500">{test.fileName}</div>
                </div>
              </div>
              
              <div className="flex items-center space-x-3 text-sm">
                <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                  test.status === 'passed' ? 'bg-green-100 text-green-800' :
                  test.status === 'failed' ? 'bg-red-100 text-red-800' :
                  'bg-yellow-100 text-yellow-800'
                }`}>
                  {test.status.toUpperCase()}
                </span>
                <span className="text-gray-500">{formatDuration(test.duration)}</span>
                {test.error && (
                  <button className="text-gray-400">
                    {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                  </button>
                )}
              </div>
            </div>

            {/* Expanded Error Details */}
            {test.error && isExpanded && (
              <div className="border-t border-gray-200 p-4 bg-red-50">
                <div className="text-sm font-medium text-red-800 mb-3">Error Details:</div>
                <div className="bg-red-100 border border-red-200 rounded p-3">
                  <pre className="text-sm text-red-700 whitespace-pre-wrap overflow-x-auto">
                    {test.error}
                  </pre>
                </div>
                {test.line && (
                  <div className="text-sm text-red-600 mt-2 flex items-center">
                    <FileText size={14} className="mr-1" />
                    {test.fileName} - Line {test.line}{test.column ? `, Column ${test.column}` : ''}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

  // Render raw output view
  const renderRawView = () => (
    <div className="bg-gray-900 text-green-400 font-mono text-sm p-4 rounded-lg">
      <div className="text-green-300 font-bold mb-2">Console Output:</div>
      <pre className="whitespace-pre-wrap overflow-x-auto">
        {rawOutput || 'No console output available'}
      </pre>
    </div>
  );

  return (
    <div className={`bg-gray-50 ${className}`}>
      {/* Header */}
      <div className="bg-white border-b border-gray-200 p-4">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-2">
            <Play size={20} className="text-blue-600" />
            <h3 className="text-lg font-semibold text-gray-900">Test Results</h3>
          </div>
          
          {onRunTests && (
            <button
              onClick={onRunTests}
              disabled={isRunning}
              className="flex items-center px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white rounded-lg transition-colors"
            >
              {isRunning ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent mr-2" />
                  Running...
                </>
              ) : (
                <>
                  <Play size={16} className="mr-2" />
                  Run Tests
                </>
              )}
            </button>
          )}
        </div>

        {/* View Mode Toggle */}
        <div className="flex items-center space-x-1 bg-gray-100 rounded-lg p-1">
          <button
            onClick={() => setViewMode('summary')}
            className={`px-3 py-1 rounded text-sm font-medium transition-colors ${
              viewMode === 'summary' 
                ? 'bg-white text-gray-900 shadow-sm' 
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <BarChart3 size={14} className="inline mr-1" />
            Summary
          </button>
          
          <button
            onClick={() => setViewMode('detailed')}
            className={`px-3 py-1 rounded text-sm font-medium transition-colors ${
              viewMode === 'detailed' 
                ? 'bg-white text-gray-900 shadow-sm' 
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <Eye size={14} className="inline mr-1" />
            Detailed
          </button>
          
          <button
            onClick={() => setViewMode('raw')}
            className={`px-3 py-1 rounded text-sm font-medium transition-colors ${
              viewMode === 'raw' 
                ? 'bg-white text-gray-900 shadow-sm' 
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <Terminal size={14} className="inline mr-1" />
            Raw
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="p-4 overflow-y-auto max-h-96">
        {isRunning ? (
          <div className="flex items-center justify-center py-12">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-600 border-t-transparent mx-auto mb-4" />
              <div className="text-lg font-medium text-gray-900">Running Tests...</div>
              <div className="text-sm text-gray-500">Please wait while tests execute</div>
            </div>
          </div>
        ) : results.length === 0 ? (
          <div className="text-center py-12">
            <Play size={48} className="mx-auto mb-4 text-gray-400 opacity-50" />
            <div className="text-lg font-medium text-gray-600 mb-2">No Test Results</div>
            <div className="text-sm text-gray-500">Run tests to see results here</div>
          </div>
        ) : (
          <>
            {viewMode === 'summary' && renderSummaryView()}
            {viewMode === 'detailed' && renderDetailedView()}
            {viewMode === 'raw' && renderRawView()}
          </>
        )}
      </div>

      {/* Footer Stats */}
      {!isRunning && results.length > 0 && (
        <div className="bg-white border-t border-gray-200 p-4">
          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center space-x-4">
              <span className="text-gray-600">
                {totalTests} test{totalTests !== 1 ? 's' : ''} in {testSuites.length} suite{testSuites.length !== 1 ? 's' : ''}
              </span>
              <span className={`font-medium ${
                passRate >= 80 ? 'text-green-600' : 
                passRate >= 60 ? 'text-yellow-600' : 
                'text-red-600'
              }`}>
                {passRate}% pass rate
              </span>
            </div>
            
            <div className="text-gray-500">
              Total: {formatDuration(totalDuration)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};