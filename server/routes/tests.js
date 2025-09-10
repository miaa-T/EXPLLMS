import { Router } from 'express';
import Anthropic from '@anthropic-ai/sdk';
import path from 'path';

const router = Router();

router.post('/generate-tests', async (req, res) => {
  try {
    const { filePath, fileContent, apiKey, testingFramework = 'vitest' } = req.body;

    if (!filePath || !fileContent || !apiKey) {
      return res.status(400).json({
        error: 'Missing required parameters',
        required: ['filePath', 'fileContent', 'apiKey']
      });
    }

    console.log(`[Test Generator] Generating tests for ${filePath}`);

    const anthropic = new Anthropic({
      apiKey: apiKey
    });

    const prompt = `You are an expert test writer. Analyze the following code and generate comprehensive test cases using ${testingFramework}.
Include tests for:
- Main functionality
- Edge cases
- Error handling
- Input validation
- Common use cases

Code to test:
\`\`\`
${fileContent}
\`\`\`

Create a test file that:
1. Uses best practices for ${testingFramework}
2. Has clear test descriptions
3. Includes mocking where needed
4. Tests both success and failure cases
5. Has good test coverage

Respond with only the test code in a code block, no explanation needed.`;

    const message = await anthropic.messages.create({
      model: 'claude-2',
      max_tokens: 4000,
      temperature: 0.5,
      messages: [{
        role: 'user',
        content: prompt
      }]
    });

    // Extract code block from AI response
    const codeMatch = message.content.match(/```(?:javascript|typescript)?\n([\s\S]+?)\n```/);
    const testCode = codeMatch ? codeMatch[1] : message.content;

    // Get the source file name without extension
    const fileName = path.basename(filePath);
    const testFileName = fileName.replace(/\.\w+$/, '.test.$&');

    // Add imports based on file extension
    const isTypescript = filePath.endsWith('.ts') || filePath.endsWith('.tsx');
    const importPath = path.relative(
      path.dirname(testFileName),
      filePath.replace(/\.\w+$/, '')
    ).replace(/\\/g, '/');

    const imports = isTypescript
      ? `import { describe, it, expect, vi } from 'vitest';\nimport * as module from '${importPath}';\n\n`
      : `const { describe, it, expect, vi } = require('vitest');\nconst module = require('${importPath}');\n\n`;

    const finalTestCode = imports + testCode.trim();

    res.json({
      success: true,
      testCode: finalTestCode,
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
