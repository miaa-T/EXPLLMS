// Utility to parse test results from various formats and normalize them

export interface ParsedTestResult {
  name: string;
  status: 'passed' | 'failed' | 'skipped';
  duration: number;
  error?: string;
  fileName: string;
  line?: number;
  column?: number;
}

export interface TestExecutionSummary {
  results: ParsedTestResult[];
  totalDuration: number;
  summary: {
    total: number;
    passed: number;
    failed: number;
    skipped: number;
    passRate: number;
  };
}

/**
 * Parse test results from console output or structured data
 */
export function parseTestResults(output: string): TestExecutionSummary {
  const results: ParsedTestResult[] = [];
  let totalDuration = 0;

  try {
    // Try to parse as JSON first (Vitest JSON output)
    if (output.trim().startsWith('{') || output.includes('"testResults"')) {
      const jsonMatch = output.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const data = JSON.parse(jsonMatch[0]);
        return parseVitestJsonOutput(data);
      }
    }

    // Parse console output format
    const lines = output.split('\n');
    let currentSuite = 'Unknown';
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      
      // Detect test suite
      if (line.includes('describe') || line.includes('Test Suite:')) {
        const suiteMatch = line.match(/(?:describe|Test Suite:)\s*['"`]([^'"`]+)['"`]/);
        if (suiteMatch) {
          currentSuite = suiteMatch[1];
        }
      }
      
      // Parse individual test results
      const testPatterns = [
        // Vitest format: ✓ test name (123ms)
        /^[✓✗×⚠]\s+(.+?)\s+\((\d+)ms\)/,
        // Jest format: PASS/FAIL test name
        /^(PASS|FAIL|SKIP)\s+(.+?)(?:\s+\((\d+)ms\))?/,
        // Generic format: [PASS/FAIL] test name
        /^\[(PASS|FAIL|SKIP)\]\s+(.+?)(?:\s+\((\d+)ms\))?/,
      ];
      
      for (const pattern of testPatterns) {
        const match = line.match(pattern);
        if (match) {
          const [, nameOrStatus, durationOrName, maybeDuration] = match;
          
          let status: ParsedTestResult['status'];
          let name: string;
          let duration: number;
          
          if (line.startsWith('✓')) {
            status = 'passed';
            name = nameOrStatus;
            duration = parseInt(durationOrName) || 0;
          } else if (line.startsWith('✗') || line.startsWith('×')) {
            status = 'failed';
            name = nameOrStatus;
            duration = parseInt(durationOrName) || 0;
          } else if (line.startsWith('⚠')) {
            status = 'skipped';
            name = nameOrStatus;
            duration = parseInt(durationOrName) || 0;
          } else {
            // Status-first format
            status = nameOrStatus.toLowerCase() === 'pass' ? 'passed' :
                     nameOrStatus.toLowerCase() === 'fail' ? 'failed' : 'skipped';
            name = durationOrName;
            duration = parseInt(maybeDuration || '0') || 0;
          }
          
          // Look for error details in following lines
          let error: string | undefined;
          if (status === 'failed') {
            const errorLines: string[] = [];
            for (let j = i + 1; j < Math.min(i + 10, lines.length); j++) {
              const errorLine = lines[j].trim();
              if (!errorLine || errorLine.match(/^[✓✗×⚠]/) || errorLine.includes('Test Suite:')) {
                break;
              }
              errorLines.push(errorLine);
            }
            if (errorLines.length > 0) {
              error = errorLines.join('\n');
            }
          }
          
          results.push({
            name: name.trim(),
            status,
            duration,
            error,
            fileName: `${currentSuite}.test.js`,
          });
          
          totalDuration += duration;
          break;
        }
      }
    }
    
    // If no structured results found, try to extract summary info
    if (results.length === 0) {
      const summaryMatch = output.match(/(\d+)\s+(?:tests?|specs?)\s+passed.*?(\d+)\s+failed/i);
      if (summaryMatch) {
        const passed = parseInt(summaryMatch[1]);
        const failed = parseInt(summaryMatch[2]);
        
        // Create placeholder results
        for (let i = 0; i < passed; i++) {
          results.push({
            name: `Test ${i + 1}`,
            status: 'passed',
            duration: 100,
            fileName: 'test.js'
          });
        }
        
        for (let i = 0; i < failed; i++) {
          results.push({
            name: `Failed Test ${i + 1}`,
            status: 'failed',
            duration: 150,
            error: 'Test failed - see console for details',
            fileName: 'test.js'
          });
        }
      }
    }
    
  } catch (error) {
    console.error('Error parsing test results:', error);
  }

  // Calculate summary
  const total = results.length;
  const passed = results.filter(r => r.status === 'passed').length;
  const failed = results.filter(r => r.status === 'failed').length;
  const skipped = results.filter(r => r.status === 'skipped').length;
  const passRate = total > 0 ? Math.round((passed / total) * 100) : 0;

  return {
    results,
    totalDuration,
    summary: {
      total,
      passed,
      failed,
      skipped,
      passRate
    }
  };
}

/**
 * Parse Vitest JSON output format
 */
function parseVitestJsonOutput(data: any): TestExecutionSummary {
  const results: ParsedTestResult[] = [];
  let totalDuration = 0;

  try {
    // Handle Vitest JSON format
    if (data.testResults && Array.isArray(data.testResults)) {
      for (const suite of data.testResults) {
        const fileName = suite.name || 'unknown.test.js';
        
        if (suite.assertionResults && Array.isArray(suite.assertionResults)) {
          for (const test of suite.assertionResults) {
            const duration = test.duration || 0;
            totalDuration += duration;
            
            results.push({
              name: test.title || test.name || 'Unnamed Test',
              status: test.status === 'passed' ? 'passed' : 
                     test.status === 'failed' ? 'failed' : 'skipped',
              duration,
              error: test.failureMessages?.join('\n') || test.error,
              fileName: fileName.split('/').pop() || fileName,
              line: test.location?.line,
              column: test.location?.column,
            });
          }
        }
      }
    }
    
    // Handle other JSON formats
    else if (data.tests && Array.isArray(data.tests)) {
      for (const test of data.tests) {
        const duration = test.duration || test.time || 0;
        totalDuration += duration;
        
        results.push({
          name: test.name || test.title || 'Unnamed Test',
          status: test.status || (test.passed ? 'passed' : 'failed'),
          duration,
          error: test.error || test.message,
          fileName: test.file || test.fileName || 'unknown.test.js',
          line: test.line,
          column: test.column,
        });
      }
    }
  } catch (error) {
    console.error('Error parsing JSON test results:', error);
  }

  // Calculate summary
  const total = results.length;
  const passed = results.filter(r => r.status === 'passed').length;
  const failed = results.filter(r => r.status === 'failed').length;
  const skipped = results.filter(r => r.status === 'skipped').length;
  const passRate = total > 0 ? Math.round((passed / total) * 100) : 0;

  return {
    results,
    totalDuration,
    summary: {
      total,
      passed,
      failed,
      skipped,
      passRate
    }
  };
}

/**
 * Extract test execution time from output
 */
export function extractExecutionTime(output: string): number {
  const timePatterns = [
    /Time:\s*(\d+(?:\.\d+)?)\s*m?s/i,
    /Ran.*?in\s*(\d+(?:\.\d+)?)\s*m?s/i,
    /Tests completed in\s*(\d+(?:\.\d+)?)\s*m?s/i,
    /Total time:\s*(\d+(?:\.\d+)?)\s*m?s/i,
  ];

  for (const pattern of timePatterns) {
    const match = output.match(pattern);
    if (match) {
      const time = parseFloat(match[1]);
      // Convert seconds to milliseconds if needed
      return output.toLowerCase().includes('s') && !output.toLowerCase().includes('ms') ? 
             time * 1000 : time;
    }
  }

  return 0;
}