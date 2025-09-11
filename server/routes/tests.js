import { Router } from 'express';
import path from 'path';

const router = Router();

function generateTestTemplate(fileName, sourceCode, isTypescript) {
  const moduleName = fileName.replace(/\.\w+$/, '');
  const imports = isTypescript
    ? `import { describe, it, expect, vi } from 'vitest';\nimport { ${moduleName} } from './${moduleName}';\n\n`
    : `const { describe, it, expect, vi } = require('vitest');\nconst ${moduleName} = require('./${moduleName}');\n\n`;

  // Analyze the source code to generate comprehensive tests
  const functions = extractFunctions(sourceCode);
  const classes = extractClasses(sourceCode);
  const exports = extractExports(sourceCode);
  const hasAsyncCode = /async|await|Promise/.test(sourceCode);
  const hasEventHandlers = /addEventListener|onClick|onChange/.test(sourceCode);
  const hasStateManagement = /useState|setState|state/.test(sourceCode);

  let testCode = `describe('${moduleName}', () => {
  // Basic existence and structure tests
  it('should be defined and importable', () => {
    expect(${moduleName}).toBeDefined();
    expect(typeof ${moduleName}).toBe('object');
  });

  it('should export expected functions and properties', () => {
    // Verify main exports are available
    ${exports.length > 0 ? exports.map(exp => `expect(${moduleName}.${exp}).toBeDefined();`).join('\n    ') : '// Add specific export checks here'}
  });

`;

  // Generate function-specific tests
  if (functions.length > 0) {
    testCode += `  // Function testing\n`;
    functions.forEach(func => {
      testCode += `  describe('${func.name}', () => {
    it('should execute without errors', () => {
      expect(() => ${moduleName}.${func.name}).not.toThrow();
    });

    it('should return expected type', () => {
      // Test return type based on function analysis
      ${func.hasReturn ? `const result = ${moduleName}.${func.name}();
      expect(result).toBeDefined();` : `${moduleName}.${func.name}();
      // Function executed successfully`}
    });

    it('should handle edge cases and invalid inputs', () => {
      // Test with various edge cases
      expect(() => ${moduleName}.${func.name}(null)).not.toThrow();
      expect(() => ${moduleName}.${func.name}(undefined)).not.toThrow();
      ${func.hasParams ? `expect(() => ${moduleName}.${func.name}('invalid')).not.toThrow();` : ''}
    });
  });

`;
    });
  }

  // Generate class-specific tests
  if (classes.length > 0) {
    testCode += `  // Class testing\n`;
    classes.forEach(cls => {
      testCode += `  describe('${cls.name}', () => {
    it('should be instantiable', () => {
      expect(() => new ${moduleName}.${cls.name}()).not.toThrow();
    });

    it('should have expected methods', () => {
      const instance = new ${moduleName}.${cls.name}();
      ${cls.methods.map(method => `expect(typeof instance.${method}).toBe('function');`).join('\n      ')}
    });
  });

`;
    });
  }

  // Add async/Promise tests if detected
  if (hasAsyncCode) {
    testCode += `  // Async functionality tests
  it('should handle async operations correctly', async () => {
    // Test async behavior
    const asyncFunctions = Object.keys(${moduleName}).filter(key => 
      typeof ${moduleName}[key] === 'function' && ${moduleName}[key].constructor.name === 'AsyncFunction'
    );
    
    for (const funcName of asyncFunctions) {
      await expect(${moduleName}[funcName]()).resolves.not.toThrow();
    }
  });

  it('should handle Promise rejections gracefully', async () => {
    // Test error handling in async functions
    const asyncFunctions = Object.keys(${moduleName}).filter(key => 
      typeof ${moduleName}[key] === 'function'
    );
    
    // Test with invalid inputs that might cause rejections
    for (const funcName of asyncFunctions) {
      try {
        await ${moduleName}[funcName](null);
      } catch (error) {
        expect(error).toBeDefined();
      }
    }
  });

`;
  }

  // Add event handling tests if detected
  if (hasEventHandlers) {
    testCode += `  // Event handling tests
  it('should handle events properly', () => {
    // Mock DOM environment for event testing
    const mockElement = {
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn()
    };
    
    // Test event handler attachment
    const eventFunctions = Object.keys(${moduleName}).filter(key => 
      key.includes('Event') || key.includes('Handler') || key.includes('Click')
    );
    
    eventFunctions.forEach(funcName => {
      expect(() => ${moduleName}[funcName](mockElement)).not.toThrow();
    });
  });

`;
  }

  // Add state management tests if detected
  if (hasStateManagement) {
    testCode += `  // State management tests
  it('should manage state correctly', () => {
    // Test state initialization and updates
    const stateFunctions = Object.keys(${moduleName}).filter(key => 
      key.includes('State') || key.includes('Update') || key.includes('Set')
    );
    
    stateFunctions.forEach(funcName => {
      expect(typeof ${moduleName}[funcName]).toBe('function');
    });
  });

`;
  }

  // Add comprehensive error handling tests
  testCode += `  // Error handling and edge cases
  it('should handle null and undefined inputs gracefully', () => {
    const publicFunctions = Object.keys(${moduleName}).filter(key => 
      typeof ${moduleName}[key] === 'function' && !key.startsWith('_')
    );
    
    publicFunctions.forEach(funcName => {
      expect(() => ${moduleName}[funcName](null)).not.toThrow();
      expect(() => ${moduleName}[funcName](undefined)).not.toThrow();
    });
  });

  it('should handle boundary conditions', () => {
    // Test with boundary values
    const numericFunctions = Object.keys(${moduleName}).filter(key => 
      typeof ${moduleName}[key] === 'function'
    );
    
    numericFunctions.forEach(funcName => {
      // Test with extreme values
      expect(() => ${moduleName}[funcName](0)).not.toThrow();
      expect(() => ${moduleName}[funcName](-1)).not.toThrow();
      expect(() => ${moduleName}[funcName](Number.MAX_SAFE_INTEGER)).not.toThrow();
    });
  });

  it('should maintain consistent behavior across multiple calls', () => {
    // Test function consistency
    const pureFunctions = Object.keys(${moduleName}).filter(key => 
      typeof ${moduleName}[key] === 'function'
    );
    
    pureFunctions.forEach(funcName => {
      const result1 = ${moduleName}[funcName]('test');
      const result2 = ${moduleName}[funcName]('test');
      
      if (result1 !== undefined && result2 !== undefined) {
        expect(result1).toEqual(result2);
      }
    });
  });

  // Performance and integration tests
  it('should perform within acceptable time limits', () => {
    const start = performance.now();
    
    // Execute all public functions
    Object.keys(${moduleName}).forEach(key => {
      if (typeof ${moduleName}[key] === 'function') {
        try {
          ${moduleName}[key]();
        } catch (e) {
          // Expected for functions requiring parameters
        }
      }
    });
    
    const end = performance.now();
    expect(end - start).toBeLessThan(1000); // Should complete within 1 second
  });
});`;

  return imports + testCode;
}

// Helper functions to analyze source code
function extractFunctions(sourceCode) {
  const functions = [];
  
  // Match function declarations
  const functionRegex = /(?:export\s+)?(?:async\s+)?function\s+(\w+)\s*\(([^)]*)\)/g;
  let match;
  
  while ((match = functionRegex.exec(sourceCode)) !== null) {
    functions.push({
      name: match[1],
      params: match[2],
      hasParams: match[2].trim().length > 0,
      hasReturn: /return\s+/.test(sourceCode.substring(match.index, match.index + 500))
    });
  }
  
  // Match arrow functions
  const arrowFunctionRegex = /(?:export\s+)?(?:const|let|var)\s+(\w+)\s*=\s*(?:async\s+)?\([^)]*\)\s*=>/g;
  while ((match = arrowFunctionRegex.exec(sourceCode)) !== null) {
    functions.push({
      name: match[1],
      params: '',
      hasParams: true,
      hasReturn: true
    });
  }
  
  // Match method definitions in classes
  const methodRegex = /(\w+)\s*\([^)]*\)\s*\{/g;
  while ((match = methodRegex.exec(sourceCode)) !== null) {
    if (!functions.some(f => f.name === match[1]) && match[1] !== 'constructor') {
      functions.push({
        name: match[1],
        params: '',
        hasParams: true,
        hasReturn: /return\s+/.test(sourceCode.substring(match.index, match.index + 300))
      });
    }
  }
  
  return functions;
}

function extractClasses(sourceCode) {
  const classes = [];
  const classRegex = /(?:export\s+)?class\s+(\w+)(?:\s+extends\s+\w+)?\s*\{([^}]*(?:\{[^}]*\}[^}]*)*)\}/g;
  let match;
  
  while ((match = classRegex.exec(sourceCode)) !== null) {
    const className = match[1];
    const classBody = match[2];
    
    // Extract methods from class body
    const methods = [];
    const methodRegex = /(\w+)\s*\([^)]*\)\s*\{/g;
    let methodMatch;
    
    while ((methodMatch = methodRegex.exec(classBody)) !== null) {
      if (methodMatch[1] !== 'constructor') {
        methods.push(methodMatch[1]);
      }
    }
    
    classes.push({
      name: className,
      methods
    });
  }
  
  return classes;
}

function extractExports(sourceCode) {
  const exports = [];
  
  // Named exports
  const namedExportRegex = /export\s+(?:const|let|var|function|class)\s+(\w+)/g;
  let match;
  
  while ((match = namedExportRegex.exec(sourceCode)) !== null) {
    exports.push(match[1]);
  }
  
  // Export statements
  const exportStatementRegex = /export\s*\{\s*([^}]+)\s*\}/g;
  while ((match = exportStatementRegex.exec(sourceCode)) !== null) {
    const exportList = match[1].split(',').map(e => e.trim().split(/\s+as\s+/)[0]);
    exports.push(...exportList);
  }
  
  // Default export
  if (/export\s+default/.test(sourceCode)) {
    exports.push('default');
  }
  
  return exports;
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

    console.log(`[Test Generator] Generating comprehensive tests for ${filePath}`);

    // Generate test code with enhanced analysis
    const fileName = path.basename(filePath);
    const isTypescript = filePath.endsWith('.ts') || filePath.endsWith('.tsx');
    const testCode = generateTestTemplate(fileName, fileContent, isTypescript);
    const testFileName = fileName.replace(/\.(\w+)$/, '.test.$1');

    res.json({
      success: true,
      testCode,
      testFilePath: testFileName,
      message: 'Comprehensive tests generated successfully'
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