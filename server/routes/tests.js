import { Router } from 'express';
import path from 'path';

const router = Router();

function generateTestTemplate(fileName, sourceCode, isTypescript) {
  const moduleName = fileName.replace(/\.\w+$/, '');
  const imports = isTypescript
    ? `import { describe, it, expect, vi } from 'vitest';\nimport { ${moduleName} } from './${moduleName}';\n\n`
    : `const { describe, it, expect, vi } = require('vitest');\nconst { ${moduleName} } = require('./${moduleName}');\n\n`;

  return `${imports}
describe('${moduleName}', () => {
  it('should be defined', () => {
    expect(${moduleName}).toBeDefined();
  });

  // Basic functionality test
  it('should work correctly', () => {
    // Add your test implementation here
  });

  // Error handling test
  it('should handle errors appropriately', () => {
    // Add error handling tests here
  });

  // Edge cases test
  it('should handle edge cases', () => {
    // Add edge case tests here
  });
});`;
}

router.post('/generate-tests', async (req, res) => {
  try {
    const { filePath, fileContent, testingFramework = 'vitest' } = req.body;

    if (!filePath || !fileContent) {
      return res.status(400).json({
        error: 'Missing required parameters',
        required: ['filePath', 'fileContent']
      });
    }

    console.log(`[Test Generator] Generating tests for ${filePath}`);

    // Generate test code
    const fileName = path.basename(filePath);
    const isTypescript = filePath.endsWith('.ts') || filePath.endsWith('.tsx');
    const testCode = generateTestTemplate(fileName, fileContent, isTypescript);
    const testFileName = fileName.replace(/\.(\w+)$/, '.test.$1');

    res.json({
      success: true,
      testCode,
      testFilePath: testFileName,
      message: 'Tests generated successfully'
    });

  } catch (error) {
    console.error('[Test Generator] Error:', error);
    res.status(500).json({
      error: 'Failed to generate tests',
      details: error.message
    });
  }
});

export default router;
