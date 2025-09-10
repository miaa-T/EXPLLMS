import { Router } from 'express';
import path from 'path';

const router = Router();

async function generateTestTemplate(filePath, sourceCode) {
  try {
    // Prepare the prompt for test generation
    const messages = [{
      role: 'user',
      content: `Please analyze this source code and generate comprehensive unit tests for it using vitest.
The tests should:
1. Test all public functions and methods
2. Include edge cases and error conditions
3. Use mocks where appropriate
4. Follow testing best practices
5. Include meaningful assertions

Source file: ${filePath}
Source code:
\`\`\`
${sourceCode}
\`\`\`

Please respond only with the test code in the format:
\`\`\`
[test code here]
\`\`\``
    }];

    // Call Anthropic to generate tests
    const config = {
      apiKey: process.env.ANTHROPIC_API_KEY,
      provider: 'anthropic'
    };

    const response = await callAnthropic({ messages, config });
    
    // Extract test code from response
    const testCode = response.content.match(/\`\`\`([\s\S]*?)\`\`\`/)?.[1] || response.content;
    return testCode.trim();
  } catch (error) {
    console.error('Error generating tests:', error);
    throw new Error('Failed to generate tests: ' + error.message);
  }
}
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

    // Generate test code using AI
    const rawTestCode = await generateTestTemplate(filePath, fileContent);
    
    // Get test file name
    const baseName = filePath.replace(/\.[^/.]+$/, '');
    const testFilePath = filePath.endsWith('.ts') || filePath.endsWith('.tsx') 
      ? `${baseName}.test.tsx`
      : `${baseName}.test.js`;

    // Format the test code
    const testCode = rawTestCode.trim();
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
