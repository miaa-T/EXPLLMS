export interface TestResult {
  name: string;
  description?: string;
  status: 'passed' | 'failed' | 'skipped';
  duration: number;
  error?: string;
  fileName: string;
  line?: number;
  column?: number;
}

export interface TestSuite {
  name: string;
  fileName: string;
  results: TestResult[];
}

export interface TestConfiguration {
  testDir: string;
  testFilePattern: string;
  testFile?: string;
  exclude?: string[];
  maxTestRetries?: number;
  testTimeout?: number;
  parallel?: boolean;
}
