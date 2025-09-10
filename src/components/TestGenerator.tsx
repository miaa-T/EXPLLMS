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
  const [apiKey, setApiKey] = useState('');
  const [showApiKeyInput, setShowApiKeyInput] = useState(false);

  const generateTests = async () => {
    if (!currentFile || !fileContent) {
      toast.error('No file is currently open for testing');
      return;
    }

    if (!apiKey) {
      setShowApiKeyInput(true);
      return;
    }

    setIsGenerating(true);
    try {
      const response = await fetch('http://localhost:5001/api/tests/generate-tests', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          filePath: currentFile,
          fileContent,
          apiKey,
          testingFramework: 'vitest'
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to generate tests');
      }

      toast.success('Tests generated successfully!');
      onTestGenerated?.(data.testCode, data.filePath);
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
      
      {showApiKeyInput ? (
        <div className="mb-4">
          <input
            type="password"
            placeholder="Enter Anthropic API Key"
            className="w-full p-2 rounded bg-gray-700 text-white border border-gray-600"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
          />
          <button
            className="mt-2 px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
            onClick={() => setShowApiKeyInput(false)}
          >
            Save Key
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <button
            className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50"
            onClick={generateTests}
            disabled={isGenerating || !currentFile}
          >
            {isGenerating ? 'Generating Tests...' : 'Generate Tests'}
          </button>
          <button
            className="px-4 py-2 bg-gray-600 text-white rounded hover:bg-gray-700"
            onClick={() => setShowApiKeyInput(true)}
          >
            Change API Key
          </button>
        </div>
      )}

      {!currentFile && (
        <p className="mt-2 text-yellow-400">
          Open a file to generate tests for it
        </p>
      )}
    </div>
  );
};
