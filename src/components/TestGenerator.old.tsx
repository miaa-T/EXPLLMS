import React, { useState } from 'react';
import { toast } from 'react-toastify';

interface TestGeneratorProps {
  currentFile?: string;
  fileContent?: string;
  onTestGenerated?: (testCode: string, testFilePath: string) => void;
  className?: string;
}

export const TestGenerator: React.FC<TestGeneratorProps> = ({
  currentFile,
  fileContent,
  onTestGenerated
}) => {
  const [isGenerating, setIsGenerating] = useState(false);
  const generateTests = async () => {
    if (!currentFile || !fileContent) {
      toast.error('No file is currently open for testing');
      return;
    }

    setIsGenerating(true);
    try {
      // First create the empty test file
      const fileName = currentFile.split('/').pop();
      if (!fileName) {
        throw new Error('Could not determine file name');
      }
      
      // Determine test file name based on source file name
      const testFileName = fileName.replace(/\.(js|ts|tsx|jsx)$/, (match, ext) => {
        const isTypeScript = ext === 'ts' || ext === 'tsx';
        return `.test.${isTypeScript ? 'ts' : 'js'}`;
      });
      
      // Create empty test file first
      onTestGenerated?.('// Test file will be generated here...', testFileName);
      
      // Then call the API to generate test content
      const response = await fetch('http://localhost:5001/api/tests/generate-tests', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          filePath: currentFile,
          fileContent,
          testingFramework: 'vitest'
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to generate tests');
      }

      if (!data.testCode || !data.testFilePath) {
        throw new Error('Invalid test generation response');
      }

      toast.success('Tests generated successfully!');
      onTestGenerated?.(data.testCode, data.testFilePath);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to generate tests';
      toast.error(errorMessage);
      console.error('Test generation error:', error);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="p-4 bg-gray-800 rounded-lg">
      <h3 className="text-lg font-semibold mb-4 text-white">Test Generator</h3>
      
      <div className="flex flex-col gap-2">
        <button
          className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50"
          onClick={generateTests}
          disabled={isGenerating || !currentFile}
        >
          {isGenerating ? 'Generating Tests...' : 'Generate Tests'}
        </button>
      </div>

      {!currentFile && (
        <p className="mt-2 text-yellow-400">
          Open a file to generate tests for it
        </p>
      )}
    </div>
  );
};
