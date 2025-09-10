import { TestResult } from '../types/test';

export interface TestMetrics {
  passRate: number;
  codeCoverage: {
    lines: number;
    branches: number;
    functions: number;
  };
  redundancyScore: number;
  executionTime: number;
  totalTests: number;
  passedTests: number;
  failedTests: number;
}

export interface TestReport {
  metrics: TestMetrics;
  testResults: TestResult[];
  summary: string;
  recommendations: string[];
}



export class TestMetricsCollector {
  private startTime: number = 0;
  private testResults: TestResult[] = [];
  
  startTestRun() {
    this.startTime = Date.now();
    this.testResults = [];
  }

  addTestResult(result: TestResult) {
    this.testResults.push(result);
  }

  calculatePassRate(): number {
    const totalTests = this.testResults.length;
    if (totalTests === 0) return 0;
    
    const passedTests = this.testResults.filter(test => test.status === 'passed').length;
    return (passedTests / totalTests) * 100;
  }

  calculateRedundancyScore(): number {
    // Analyze test names and descriptions for similarity
    const testNames = this.testResults.map(test => test.name);
    let redundantCount = 0;
    
    testNames.forEach((name, i) => {
      for (let j = i + 1; j < testNames.length; j++) {
        const similarity = this.calculateSimilarity(name, testNames[j]);
        if (similarity > 0.7) { // Lower threshold to catch more similar tests
          redundantCount++;
          console.log(`Potential redundant tests found:\n  1. ${name}\n  2. ${testNames[j]}\n  Similarity: ${(similarity * 100).toFixed(1)}%`);
        }
      }
    });
    
    return redundantCount;
  }

  private calculateSimilarity(str1: string, str2: string): number {
    // Convert both strings to lowercase and remove common test prefixes/suffixes
    const clean1 = this.cleanTestName(str1);
    const clean2 = this.cleanTestName(str2);
    
    // For very short strings, use exact matching
    if (clean1.length < 5 || clean2.length < 5) {
      return clean1 === clean2 ? 1 : 0;
    }
    
    // For longer strings, use Levenshtein distance and word similarity
    const words1 = clean1.split(' ');
    const words2 = clean2.split(' ');
    
    // Calculate word overlap
    const commonWords = words1.filter(w => words2.includes(w)).length;
    const wordSimilarity = (2.0 * commonWords) / (words1.length + words2.length);
    
    // Calculate Levenshtein similarity
    const distance = this.levenshteinDistance(clean1, clean2);
    const maxLength = Math.max(clean1.length, clean2.length);
    const levenSimilarity = maxLength > 0 ? 1 - distance / maxLength : 1;
    
    // Return weighted average
    return (wordSimilarity * 0.6) + (levenSimilarity * 0.4);
  }

  private cleanTestName(testName: string): string {
    return testName
      .toLowerCase()
      .replace(/^(test|should|it|check|verify)\s+/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  private levenshteinDistance(str1: string, str2: string): number {
    const dp = Array(str1.length + 1).fill(null).map(() => 
      Array(str2.length + 1).fill(null)
    );

    for (let i = 0; i <= str1.length; i++) dp[i][0] = i;
    for (let j = 0; j <= str2.length; j++) dp[0][j] = j;

    for (let i = 1; i <= str1.length; i++) {
      for (let j = 1; j <= str2.length; j++) {
        dp[i][j] = Math.min(
          dp[i-1][j] + 1,
          dp[i][j-1] + 1,
          dp[i-1][j-1] + (str1[i-1] === str2[j-1] ? 0 : 1)
        );
      }
    }

    return dp[str1.length][str2.length];
  }

  getTotalTests(): number {
    return this.testResults.length;
  }

  getPassedTests(): number {
    return this.testResults.filter(t => t.status === 'passed').length;
  }

  getFailedTests(): number {
    return this.testResults.filter(t => t.status === 'failed').length;
  }

  generateReport(): TestReport {
    const executionTime = Date.now() - this.startTime;
    const passRate = this.calculatePassRate();
    const redundancyScore = this.calculateRedundancyScore();

    const recommendations: string[] = [];
    
    if (passRate < 80) {
      recommendations.push('❌ Pass rate is below 80%. Consider reviewing failed tests and fixing issues.');
    }
    
    if (redundancyScore > 0) {
      recommendations.push(`🔄 Found ${redundancyScore} potentially redundant tests. Consider consolidating similar test cases.`);
    }
    
    // Check for slow individual tests
    const slowTests = this.testResults.filter(test => test.duration > 1000);
    if (slowTests.length > 0) {
      const totalSlowTime = slowTests.reduce((sum, test) => sum + test.duration, 0);
      recommendations.push(`⏱️ Found ${slowTests.length} slow tests (>1s) taking ${(totalSlowTime / 1000).toFixed(1)}s total. Consider optimizing these tests for better performance.`);
    }
    
    // Overall execution time check
    if (executionTime > 5000) {
      recommendations.push('⏱️ Test execution time is high. Consider optimizing slow tests or running them in parallel.');
    } else if (this.testResults.some(test => test.duration > 1000)) {
      recommendations.push('⏱️ Test execution time is high. Consider optimizing slow tests.');
    }

    return {
      metrics: {
        passRate,
        codeCoverage: {
          lines: 0, // To be implemented with actual coverage data
          branches: 0,
          functions: 0
        },
        redundancyScore,
        executionTime,
        totalTests: this.testResults.length,
        passedTests: this.testResults.filter(t => t.status === 'passed').length,
        failedTests: this.testResults.filter(t => t.status === 'failed').length
      },
      testResults: this.testResults,
      summary: `Test Run Summary:
- Pass Rate: ${passRate.toFixed(2)}%
- Execution Time: ${executionTime}ms
- Redundancy Score: ${redundancyScore}
- Slow Tests: ${slowTests.length}`,
      recommendations
    };
  }
}
