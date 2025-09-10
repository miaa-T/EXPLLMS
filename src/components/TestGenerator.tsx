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
      // Create test file name
      const isTypeScript = currentFile.endsWith('.ts') || currentFile.endsWith('.tsx');
      const baseName = currentFile.replace(/\.[^/.]+$/, '');
      const testFileName = isTypeScript 
        ? `${baseName}.test.tsx`
        : `${baseName}.test.js`;

      // Create empty test file
      const initialTestContent = isTypeScript 
        ? `import { describe, it, expect, vi } from 'vitest';\n\n// Generated tests will appear here\n`
        : `const { describe, it, expect, vi } = require('vitest');\n\n// Generated tests will appear here\n`;

      // Create empty test file
      await fetch('http://localhost:5001/api/files', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          filePath: testFileName,
          content: initialTestContent
        }),
      });

      // Notify about file creation
      toast.info('Test file created, generating tests...');
      onTestGenerated?.(initialTestContent, testFileName);

      // Call the test generation function
      const promptResponse = await fetch('http://localhost:5001/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messages: [{
            role: 'user',
            content: `Provide unit tests for the following file ${currentFile}:\n\n${fileContent}`
          }]
        }),
      });

      const data = await promptResponse.json();
      if (!promptResponse.ok) {
        throw new Error(data.error || 'Failed to generate tests');
      }

      if (!data.content) {
        throw new Error('Invalid test generation response');
      }

      // Update the test file with generated content
      await fetch('http://localhost:5001/api/files', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          filePath: testFileName,
          content: data.content
        }),
      });

      toast.success('Tests generated successfully!');
      onTestGenerated?.(data.content, testFileName);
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
