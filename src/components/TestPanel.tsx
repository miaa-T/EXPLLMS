import React from 'react';
import { TestGenerator } from './TestGenerator';
import { TestTube } from 'lucide-react';

interface TestPanelProps {
  currentFile?: string;
  fileContent?: string;
  onTestGenerated?: (testCode: string, testFilePath: string) => void;
}

export const TestPanel: React.FC<TestPanelProps> = ({
  currentFile,
  fileContent,
  onTestGenerated
}) => {
  return (
    <div className="bg-gray-800 text-white p-4">
      <div className="flex items-center gap-2 mb-4">
        <TestTube className="w-5 h-5" />
        <h2 className="text-lg font-semibold">Test Panel</h2>
      </div>
      
      <TestGenerator
        currentFile={currentFile}
        fileContent={fileContent}
        onTestGenerated={onTestGenerated}
      />
    </div>
  );
};
