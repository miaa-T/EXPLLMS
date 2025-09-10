/**
 * Processes the AI-generated test code and formats it for the specific file
 * @param {string} aiResponse - Raw test code from AI
 * @param {string} sourceFilePath - Path of the source file being tested
 * @returns {string} Formatted test code
 */
export function generateTestCases(aiResponse, sourceFilePath) {
  // Extract code block from AI response if needed
  const codeMatch = aiResponse.match(/```(?:javascript|typescript)?\n([\s\S]+?)\n```/);
  const testCode = codeMatch ? codeMatch[1] : aiResponse;

  // Get the source file name without extension
  const fileName = sourceFilePath.split('/').pop().split('\\').pop();
  const moduleName = fileName.replace(/\.\w+$/, '');

  // Add imports based on file extension
  const isTypescript = sourceFilePath.endsWith('.ts') || sourceFilePath.endsWith('.tsx');
  const importPath = `../${sourceFilePath.replace(/^.*?src\//, '')}`.replace(/\.\w+$/, '');

  const imports = isTypescript
    ? `import { describe, it, expect, vi } from 'vitest';\nimport * as ${moduleName} from '${importPath}';\n\n`
    : `const { describe, it, expect, vi } = require('vitest');\nconst ${moduleName} = require('${importPath}');\n\n`;

  return imports + testCode.trim();
}
