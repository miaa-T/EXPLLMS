import { Router } from 'express';
import { exec } from 'child_process';
import { promisify } from 'util';
import path from 'path';

const execAsync = promisify(exec);
const router = Router();

router.post('/run', async (req, res) => {
  try {
    const { testFile } = req.body;

    if (!testFile) {
      return res.status(400).json({
        error: 'Missing required parameter: testFile'
      });
    }

    const testPath = path.resolve(process.cwd(), testFile);
    console.log(`Running tests in: ${testPath}`);

    try {
      const { stdout, stderr } = await execAsync(`npx vitest run ${testPath} --reporter=json`);
      
      // Parse the JSON output from Vitest
      const results = JSON.parse(stdout);
      
      res.json({
        success: true,
        results,
        output: stderr ? stderr : undefined
      });
    } catch (error) {
      // If the test execution fails, we still want to return the output
      res.json({
        success: false,
        error: error.message,
        output: error.stdout || error.stderr
      });
    }
  } catch (error) {
    console.error('Error running tests:', error);
    res.status(500).json({
      error: 'Failed to run tests',
      details: error.message
    });
  }
});

export default router;
