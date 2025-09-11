import React, { useState } from 'react';
import { TestTube, Play, FileText, Loader } from 'lucide-react';
import { toast } from 'react-toastify';

interface TestPanelProps {
  currentFile?: string;
  fileContent?: string;
  onTestGenerated?: (testCode: string, testFilePath: string) => void;
  onTriggerTesterAgent?: (taskDescription: string, sourceFilePath?: string, sourceContent?: string) => void;
}

export const TestPanel: React.FC<TestPanelProps> = ({
  currentFile,
  fileContent,
  onTestGenerated,
  onTriggerTesterAgent
}) => {
  const [isGenerating, setIsGenerating] = useState(false);

  const generateTests = async () => {
    if (!currentFile || !fileContent) {
      toast.error('No file is currently open for testing');
      return;
    }

    setIsGenerating(true);
    try {
      // Get test file name
      const sourceFileName = currentFile.split('/').pop() || '';
      const testFileName = sourceFileName.replace(/\.(js|jsx|ts|tsx)$/, '.test.$1');
      
      if (!testFileName.includes('.test.')) {
        throw new Error('Could not determine test file name');
      }

      // Step 1: Create empty test file first
      const emptyTestContent = `// Generating comprehensive unit tests for ${sourceFileName}...\n// Please wait while the Tester Agent creates the tests.\n`;
      onTestGenerated?.(emptyTestContent, testFileName);
      
      // Step 2: Trigger the Tester Agent with proper context
      const taskDescription = `Generate 8-9 comprehensive unit tests for ${sourceFileName}. 

Requirements:
- Create multiple test cases for each function/method
- Include edge cases (null, undefined, empty values)
- Test error handling and exception scenarios
- Add integration and performance tests
- Use describe/it blocks for organization
- Test both positive and negative scenarios

Source file: ${currentFile}
Ensure you generate AT LEAST 8-9 distinct test cases with meaningful assertions.`;
      onTriggerTesterAgent?.(taskDescription, currentFile, fileContent);
      
      toast.success(`Test file created! Tester Agent is generating comprehensive tests...`);
      
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to generate tests';
      toast.error(errorMessage);
      console.error('Test generation error:', error);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="bg-gray-800 text-white p-4 border-b border-gray-700">
      <div className="flex items-center gap-2 mb-4">
        <TestTube className="w-5 h-5" />
        <h2 className="text-lg font-semibold">Test Panel</h2>
      </div>
      
      <div className="space-y-3">
        <div className="flex items-center justify-between p-3 bg-gray-700 rounded-lg">
          <div className="flex items-center space-x-2">
            <FileText size={16} className="text-blue-400" />
            <span className="text-sm">
              {currentFile ? currentFile.split('/').pop() : 'No file selected'}
            </span>
          </div>
          {currentFile && (
            <span className="text-xs text-gray-400">
              {fileContent?.split('\n').length || 0} lines
            </span>
          )}
        </div>

        <button
          onClick={generateTests}
          disabled={isGenerating || !currentFile || !fileContent}
          className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-green-600 hover:bg-green-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white rounded-lg font-medium transition-colors"
        >
          {isGenerating ? (
            <>
              <Loader size={16} className="animate-spin" />
              Generating Tests...
            </>
          ) : (
            <>
              <Play size={16} />
              Generate Tests
            </>
          )}
        </button>

        {!currentFile && (
          <p className="text-sm text-yellow-400 text-center">
            Open a file to generate tests for it
          </p>
        )}

        <div className="text-xs text-gray-400 space-y-1">
          <p>• Creates test file with same name + .test extension</p>
          <p>• Generates comprehensive unit tests</p>
          <p>• Uses vitest testing framework</p>
        </div>
      </div>
    </div>
  );
};