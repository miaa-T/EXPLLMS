import { useState, useCallback, useEffect } from 'react';
import { AIAgent, CodeFile, CodeEdit, ChatMessage, Task, ProjectSnapshot } from '../types';
import { callAnthropic } from '../utils/anthropic';
import { commitAll, createAgentBranch, pushBranch, checkoutBranch } from '../utils/gitClient';
import { writeFile, readFile } from '../utils/fsUtils';

// Debug logging utility
function debugLog(message: string, data?: any) {
  console.log(`[Collaboration Debug] ${message}`, data || '');
}

export function useCollaboration() {
  // Core state
  const [agents] = useState<AIAgent[]>([
    { id: 'orchestrator', name: 'Orchestrator', role: 'orchestrator', color: '#8B5CF6', isActive: true },
    { id: 'frontend-dev', name: 'Frontend Dev', role: 'frontend', color: '#3B82F6', isActive: true },
    { id: 'backend-dev', name: 'Backend Dev', role: 'backend', color: '#10B981', isActive: true },
    { id: 'architect', name: 'Architect', role: 'architect', color: '#F59E0B', isActive: true },
    { id: 'tester', name: 'Tester', role: 'tester', color: '#EF4444', isActive: true },
  ]);

  const [files, setFiles] = useState<CodeFile[]>([]);
  const [activeFileId, setActiveFileId] = useState<string | null>(null);
  const [edits, setEdits] = useState<CodeEdit[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [snapshots, setSnapshots] = useState<ProjectSnapshot[]>([]);
  const [isCollaborating, setIsCollaborating] = useState(false);
  const [runningTasks, setRunningTasks] = useState<Set<string>>(new Set());

  const activeFile = files.find(f => f.id === activeFileId);

  // Add message
  const addMessage = useCallback((message: Omit<ChatMessage, 'id' | 'timestamp'>) => {
    const newMessage: ChatMessage = {
      ...message,
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      timestamp: new Date(),
    };
    setMessages(prev => [...prev, newMessage]);
  }, []);

  // Add file
  const addFile = useCallback(async (file: Omit<CodeFile, 'id'>) => {
    debugLog('Adding file:', file);
    const newFile: CodeFile = {
      ...file,
      id: file.path || file.name,
    };
    
    setFiles(prev => {
      const exists = prev.some(f => f.id === newFile.id);
      if (exists) {
        return prev.map(f => f.id === newFile.id ? newFile : f);
      }
      return [...prev, newFile];
    });

    try {
      await writeFile(newFile.path, newFile.content);
      debugLog('File written to filesystem:', newFile.path);
    } catch (error) {
      debugLog('Error writing file to filesystem:', error);
    }
  }, []);

  // Update file content
  const updateFileContent = useCallback(async (fileId: string, content: string) => {
    debugLog('Updating file content:', fileId);
    setFiles(prev => prev.map(f => 
      f.id === fileId ? { ...f, content } : f
    ));

    try {
      const file = files.find(f => f.id === fileId);
      if (file) {
        await writeFile(file.path, content);
        debugLog('File content updated in filesystem');
      }
    } catch (error) {
      debugLog('Error updating file in filesystem:', error);
    }
  }, [files]);

  // Create task - FIXED: Prevent duplicates and handle auto-start properly
  const createTask = useCallback(async (
    task: Omit<Task, 'id' | 'createdAt'>, 
    autoStart: boolean = false
  ) => {
    debugLog('Creating task:', { task, autoStart });
    
    // Check for duplicate tasks by title and assignedTo
    const isDuplicate = tasks.some(existingTask => 
      existingTask.title === task.title && 
      existingTask.assignedTo === task.assignedTo &&
      existingTask.status !== 'completed'
    );
    
    if (isDuplicate) {
      debugLog('Duplicate task detected, skipping creation');
      return;
    }

    const newTask: Task = {
      ...task,
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      createdAt: new Date(),
    };

    setTasks(prev => [...prev, newTask]);
    debugLog('Task created:', newTask);

    // Auto-start if requested and not already running
    if (autoStart && !runningTasks.has(newTask.id)) {
      debugLog('Auto-starting task:', newTask.id);
      setTimeout(() => {
        // Pass task metadata as explicit context for test generation tasks
        if (task.metadata?.isTestGeneration) {
          simulateAIContribution(task.assignedTo, task.description, newTask.id, {
            sourceFilePath: task.metadata.sourceFilePath,
            sourceContent: task.metadata.sourceContent
          });
        } else {
          simulateAIContribution(task.assignedTo, task.title, newTask.id);
        }
      }, 500);
    }
  }, [tasks, runningTasks]);

  // Check if task is creation-related
  const isCreationTask = useCallback((taskDescription: string): boolean => {
    const creationKeywords = [
      'create file', 'generate file', 'new file', 'add file',
      'create component', 'generate component', 'new component',
      'create tests', 'generate tests', 'test file',
      'create directory', 'new folder', 'add folder'
    ];
    
    const lowerDesc = taskDescription.toLowerCase();
    return creationKeywords.some(keyword => lowerDesc.includes(keyword));
  }, []);

  // FIXED: Simulate AI contribution without creating duplicate tasks
  const simulateAIContribution = useCallback(async (
    agentId: string, 
    taskDescription: string, 
    taskId?: string,
    explicitContext?: { sourceFilePath?: string; sourceContent?: string }
  ) => {
    debugLog('=== SIMULATE AI CONTRIBUTION START ===');
    debugLog('Input parameters:', { agentId, taskDescription, taskId, hasExplicitContext: !!explicitContext });
    
    if (isCollaborating) {
      debugLog('Already collaborating, skipping new contribution');
      return;
    }

    // Prevent duplicate task execution
    if (taskId && runningTasks.has(taskId)) {
      debugLog('Task already running, skipping:', taskId);
      return;
    }

    // FIXED: Check if this is a file creation task - handle instantly without AI
    const task = taskId ? tasks.find(t => t.id === taskId) : null;
    debugLog('Found task:', task ? { id: task.id, title: task.title, metadata: task.metadata } : 'No task found');
    
    if (task && isFileCreationTask(task)) {
      debugLog('=== FILE CREATION TASK DETECTED ===');
      debugLog('Handling file creation task without AI:', task.title);
      await handleFileCreationTask(task);
      return;
    }
    
    debugLog('=== NOT A FILE CREATION TASK - PROCEEDING WITH AI ===');
    debugLog('Task check result:', { 
      hasTask: !!task, 
      isFileCreation: task ? isFileCreationTask(task) : false,
      taskTitle: task?.title,
      taskMetadata: task?.metadata 
    });

    setIsCollaborating(true);

    if (taskId) {
      setRunningTasks(prev => new Set(prev).add(taskId));
      setTasks(prev => prev.map(t => 
        t.id === taskId ? { ...t, status: 'in-progress' } : t
      ));
    }

    try {
      const agent = agents.find(a => a.id === agentId);
      if (!agent) {
        throw new Error(`Agent ${agentId} not found`);
      }

      // Get task context if available
      const task = taskId ? tasks.find(t => t.id === taskId) : null;
      const taskMetadata = task?.metadata;

      // Special handling for test generation tasks
      if (agent.role === 'tester' && (taskDescription.toLowerCase().includes('test') || taskMetadata?.isTestGeneration)) {
        await handleTestGeneration(
          agentId, 
          taskDescription, 
          taskId,
          explicitContext?.sourceFilePath || taskMetadata?.sourceFilePath,
          explicitContext?.sourceContent || taskMetadata?.sourceContent
        );
        return;
      }

      // Regular code enhancement
      await handleCodeEnhancement(agentId, taskDescription, taskId);

    } catch (error) {
      debugLog('AI contribution failed:', error);
      
      if (taskId) {
        setTasks(prev => prev.map(t => 
          t.id === taskId ? { ...t, status: 'blocked' } : t
        ));
      }

      addMessage({
        agentId: 'orchestrator',
        content: `Error generating code: ${error instanceof Error ? error.message : String(error)}`,
        type: 'message',
      });
    } finally {
      setIsCollaborating(false);
      if (taskId) {
        setRunningTasks(prev => {
          const newSet = new Set(prev);
          newSet.delete(taskId);
          return newSet;
        });
      }
    }
  }, [isCollaborating, agents, runningTasks, activeFile, files, tasks]);

  // FIXED: Test generation workflow
  const handleTestGeneration = useCallback(async (
    agentId: string,
    taskDescription: string,
    taskId?: string,
    sourceFilePath?: string,
    sourceContent?: string
  ) => {
    debugLog('Handling test generation:', { 
      agentId, 
      taskDescription, 
      taskId, 
      hasSourceFilePath: !!sourceFilePath,
      hasSourceContent: !!sourceContent,
      activeFileId,
      filesCount: files.length
    });

    // Get task metadata if available
    const task = taskId ? tasks.find(t => t.id === taskId) : null;
    const taskMetadata = task?.metadata;
    
    // FIXED: Use task metadata first, then provided context, then fall back to active file
    let targetFile = null;
    let targetContent = '';
    
    if (sourceFilePath && sourceContent) {
      // Use provided context from function parameters (highest priority)
      targetFile = files.find(f => f.path === sourceFilePath) || {
        id: sourceFilePath,
        name: sourceFilePath.split('/').pop() || 'unknown',
        path: sourceFilePath,
        content: sourceContent,
        language: 'javascript'
      };
      targetContent = sourceContent;
      debugLog('Using provided context for test generation:', { sourceFilePath, contentLength: sourceContent.length });
    } else if (taskMetadata?.sourceFilePath && taskMetadata?.sourceContent) {
      // Use context from task metadata (preferred)
      const sourceFilePath = taskMetadata.sourceFilePath;
      const sourceContent = taskMetadata.sourceContent;
      targetFile = files.find(f => f.path === sourceFilePath) || {
        id: sourceFilePath,
        name: sourceFilePath.split('/').pop() || 'unknown',
        path: sourceFilePath,
        content: sourceContent,
        language: 'javascript'
      };
      targetContent = sourceContent;
      debugLog('Using task metadata context for test generation:', { sourceFilePath, contentLength: sourceContent.length });
    } else if (activeFile) {
      // Fall back to active file
      targetFile = activeFile;
      targetContent = activeFile.content;
      debugLog('Using active file for test generation:', { activeFile: activeFile.name });
    } else {
      // Last resort: try to find any open file
      const anyFile = files.find(f => f.content && f.content.trim().length > 0);
      if (anyFile) {
        targetFile = anyFile;
        targetContent = anyFile.content;
        debugLog('Using fallback file for test generation:', { fileName: anyFile.name });
      }
    }
    
    if (!targetFile || !targetContent) {
      const errorMsg = `No source file or content available for test generation. Debug info: taskMetadata=${!!taskMetadata}, sourceFilePath=${!!sourceFilePath}, sourceContent=${!!sourceContent}, activeFile=${!!activeFile}, activeFileId=${activeFileId}, filesCount=${files.length}`;
      debugLog('Test generation failed - missing context:', {
        hasTaskMetadata: !!taskMetadata,
        hasSourceFilePath: !!sourceFilePath,
        hasSourceContent: !!sourceContent,
        hasActiveFile: !!activeFile,
        activeFileId,
        filesCount: files.length,
        filesList: files.map(f => ({ id: f.id, name: f.name, hasContent: !!f.content }))
      });
      throw new Error(errorMsg);
    }

    const agent = agents.find(a => a.id === agentId);
    if (!agent) {
      throw new Error(`Agent ${agentId} not found`);
    }

    // Add message about test generation
    addMessage({
      agentId,
      content: `Analyzing ${targetFile.name} and generating comprehensive unit tests...`,
      type: 'code-suggestion',
    });

    // Generate tests using AI
    const config = {
      apiKey: localStorage.getItem('llmApiKey') || '',
      provider: localStorage.getItem('llmProvider') || 'anthropic',
    };

    const testPrompt = `You are a testing expert. Generate comprehensive unit tests for the following code using vitest framework.

File: ${targetFile.name}
Code:
\`\`\`${targetFile.language}
${targetContent}
\`\`\`

Requirements:
1. Use vitest testing framework with describe/it blocks
2. Generate 8-9 comprehensive test cases minimum
3. Test ALL public functions, methods, and exported values
4. Include edge cases: null, undefined, empty values, boundary conditions
5. Test error handling scenarios and exception cases
6. Include async/await testing if applicable
7. Test React component props, state, and lifecycle if applicable
8. Mock external dependencies and API calls appropriately
9. Include performance and integration tests
10. Test both positive and negative scenarios

IMPORTANT: Create multiple test cases for each function/method:
- Basic functionality test
- Edge case test
- Error handling test
- Integration test (if applicable)

Structure your tests like this:
\`\`\`javascript
describe('ModuleName', () => {
  describe('functionName', () => {
    it('should work with valid inputs', () => { /* test */ });
    it('should handle edge cases', () => { /* test */ });
    it('should throw errors for invalid inputs', () => { /* test */ });
  });
  
  // Repeat for each function/method
  // Add integration tests
  // Add performance tests
});
\`\`\`
Generate AT LEAST 8-9 distinct test cases. Respond with ONLY the complete test code:`;

    const response = await callAnthropic({
      messages: [{ sender: 'user', content: testPrompt }],
      config
    });

    let testCode = '';
    if (response.responses && response.responses.length > 0) {
      testCode = response.responses[0].content;
    }

    // Clean up the response to extract just the code
    const codeMatch = testCode.match(/```(?:javascript|typescript|jsx|tsx)?\n([\s\S]*?)\n```/);
    if (codeMatch) {
      testCode = codeMatch[1];
    }

    // Add proper imports if missing
    if (!testCode.includes('import') && !testCode.includes('require')) {
      const sourceFileName = targetFile.name;
      const moduleImportPath = `./${sourceFileName.replace(/\.(ts|tsx|js|jsx)$/, '')}`;
      const importStatement = targetFile.language === 'typescript' || targetFile.language === 'tsx'
        ? `import { describe, it, expect } from 'vitest';\nimport * as testModule from '${moduleImportPath}';\n\n`
        : `const { describe, it, expect } = require('vitest');\nconst testModule = require('${moduleImportPath}');\n\n`;
      
      testCode = importStatement + testCode;
    }

    // Find the test file that was created and update it with generated content
    const sourceFileName = targetFile.name;
    const testFileName = sourceFileName.replace(/\.(js|jsx|ts|tsx)$/, '.test.$1');
    const testFilePath = taskMetadata?.targetFileName ? 
      targetFile.path.replace(sourceFileName, taskMetadata.targetFileName) :
      targetFile.path.replace(sourceFileName, testFileName);
    
    // Find the test file in our files array
    const testFile = files.find(f => f.path === testFilePath);
    if (testFile) {
      await updateFileContent(testFile.id, testCode);
      setActiveFileId(testFile.id);
      debugLog('Test file updated with generated content');
    } else {
      debugLog('Test file not found, creating new one');
      // Create the test file if it doesn't exist
      await addFile({
        name: taskMetadata?.targetFileName || testFileName,
        path: testFilePath,
        content: testCode,
        language: targetFile.language
      });
      setActiveFileId(testFilePath);
    }

    // Mark task as completed
    if (taskId) {
      setTasks(prev => prev.map(t => 
        t.id === taskId ? { ...t, status: 'completed' } : t
      ));
    }

    addMessage({
      agentId,
      content: `✅ Generated comprehensive unit tests for ${sourceFileName}. The tests include function testing, edge cases, error handling, and proper mocking. Tests are now available in ${testFileName}.`,
      type: 'code-suggestion',
    });

    debugLog('Test generation completed successfully');
  }, [files, activeFile, agents, addFile, updateFileContent, addMessage, setActiveFileId]);

  // FIXED: Code enhancement workflow
  const handleCodeEnhancement = useCallback(async (
    agentId: string,
    taskDescription: string,
    taskId?: string
  ) => {
    debugLog('Handling code enhancement:', { agentId, taskDescription, taskId });

    if (!activeFile) {
      throw new Error('No active file selected for enhancement');
    }

    const agent = agents.find(a => a.id === agentId);
    if (!agent) {
      throw new Error(`Agent ${agentId} not found`);
    }

    // Role-specific enhancement prompts
    const rolePrompts = {
      'frontend': 'Focus on UI components, user experience, styling, and client-side functionality. Enhance visual design, interactivity, and user interface elements.',
      'backend': 'Focus on API design, data handling, performance optimization, server-side logic, and backend architecture.',
      'architect': 'Focus on code structure, design patterns, modularity, maintainability, and overall software architecture.',
      'tester': 'Focus on error handling, edge cases, input validation, testing scenarios, and code reliability.',
      'orchestrator': 'Focus on coordination, workflow optimization, and overall project organization.'
    };

    const rolePrompt = rolePrompts[agent.role as keyof typeof rolePrompts] || 'Enhance the code based on best practices.';

    const enhancementPrompt = `You are a ${agent.role} expert. ENHANCE and IMPROVE the existing code below.

Current file: ${activeFile.name}
Task: ${taskDescription}

Role guidance: ${rolePrompt}

IMPORTANT: 
- Build upon the existing code, don't replace it entirely
- Make meaningful improvements that add value
- Maintain existing functionality while enhancing it
- Focus on your role's expertise area

Current code:
\`\`\`${activeFile.language}
${activeFile.content}
\`\`\`

Respond with the enhanced code in a code block, followed by your explanation:`;

    const config = {
      apiKey: localStorage.getItem('llmApiKey') || '',
      provider: localStorage.getItem('llmProvider') || 'anthropic',
    };

    const response = await callAnthropic({
      messages: [{ sender: 'user', content: enhancementPrompt }],
      config
    });

    let enhancedCode = '';
    let reason = 'Code enhancement';

    if (response.responses && response.responses.length > 0) {
      const content = response.responses[0].content;
      debugLog('AI response content:', content);
      
      // Extract code from response
      const codeMatch = content.match(/```(?:javascript|typescript|jsx|tsx|js|ts)?\s*\n([\s\S]*?)\n```/);
      if (codeMatch) {
        enhancedCode = codeMatch[1];
        debugLog('Extracted code from AI response:', { codeLength: enhancedCode.length });
        
        // Clean up any malformed comments
        enhancedCode = enhancedCode.replace(/'''/g, '//');
        
        // Extract reason from the response
        const reasonMatch = content.match(/(?:Reason|Enhancement|Improvement|Explanation):\s*([^\n]+)/i);
        if (reasonMatch) {
          reason = reasonMatch[1];
        } else {
          // Look for explanation after code block
          const afterCodeMatch = content.split('```').pop();
          if (afterCodeMatch && afterCodeMatch.trim()) {
            reason = afterCodeMatch.trim().substring(0, 100) + '...';
          } else {
            reason = `${agent.name}: Enhanced code for better ${agent.role} practices`;
          }
        }
      } else {
        // Try to extract code without code blocks
        const lines = content.split('\n');
        const codeLines = lines.filter(line => 
          line.trim() && 
          !line.toLowerCase().includes('here') &&
          !line.toLowerCase().includes('enhanced') &&
          (line.includes('function') || line.includes('const') || line.includes('class') || line.includes('import') || line.includes('export'))
        );
        
        if (codeLines.length > 0) {
          enhancedCode = codeLines.join('\n');
          reason = `${agent.name}: Code enhancement based on ${agent.role} expertise`;
          debugLog('Extracted code without code blocks:', { codeLength: enhancedCode.length });
        }
      }
    }

    if (!enhancedCode) {
      debugLog('No enhanced code found in response:', response);
      throw new Error('No enhanced code generated');
    }

    // Create edit proposal
    const edit: CodeEdit = {
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      agentId,
      fileId: activeFile.id,
      timestamp: new Date(),
      changes: {
        range: {
          startLineNumber: 1,
          startColumn: 1,
          endLineNumber: activeFile.content.split('\n').length,
          endColumn: 1,
        },
        text: enhancedCode,
      },
      status: 'pending',
      reason,
    };

    setEdits(prev => [...prev, edit]);

    // Mark task as completed
    if (taskId) {
      setTasks(prev => prev.map(t => 
        t.id === taskId ? { ...t, status: 'completed' } : t
      ));
    }

    // Add message with edit link
    addMessage({
      agentId,
      content: `I've enhanced the code in ${activeFile.name}. ${reason}`,
      type: 'code-suggestion',
      linkedEditId: edit.id,
    });

    debugLog('Code enhancement completed, edit proposed');
  }, [activeFile, agents, addMessage]);

  // FIXED: Check if task is a file creation task (no AI needed)
  const isFileCreationTask = useCallback((task: Task): boolean => {
    debugLog('Checking if task is file creation:', {
      taskId: task.id,
      title: task.title,
      description: task.description,
      metadata: task.metadata,
      hasIsFileCreationFlag: task.metadata?.isFileCreation === true
    });
    
    // Check task metadata first - most reliable indicator
    if (task.metadata?.isFileCreation === true) {
      debugLog('Task identified as file creation via metadata flag');
      return true;
    }
    
    // Check title for file creation patterns - must be very specific
    const fileCreationPatterns = [
      /^create file:/i,
      /^create the file/i,
      /^add file/i,
      /^new file/i,
      /file creation/i,
      /create.*\.js$/i,
      /create.*\.jsx$/i,
      /create.*\.ts$/i,
      /create.*\.tsx$/i,
      /create.*\.css$/i,
      /create.*\.html$/i
    ];
    
    const lowerTitle = task.title.toLowerCase();
    
    const isFileCreation = fileCreationPatterns.some(pattern => pattern.test(lowerTitle));
    
    debugLog('File creation pattern check result:', {
      title: task.title,
      isFileCreation,
      matchedPatterns: fileCreationPatterns.filter(pattern => pattern.test(lowerTitle))
    });
    
    return isFileCreation;
  }, []);

  // FIXED: Handle file creation task instantly (no AI)
  const handleFileCreationTask = useCallback(async (task: Task) => {
    debugLog('Handling file creation task instantly:', task.title);
    
    try {
      // FIXED: Use suggested filename from metadata if available
      let fileName = task.metadata?.suggestedFileName || extractFileNameFromTask(task);
      let fileExtension = determineFileExtension(task);
      
      // Ensure file has proper extension
      if (!fileName.includes('.')) {
        const joined = meaningfulWords.join('');
        return joined.charAt(0).toLowerCase() + joined.slice(1);
      }
      
      debugLog('Creating file with name:', fileName);
      
      // Create empty file with basic template
      const language = fileName.endsWith('.jsx') || fileName.endsWith('.tsx') ? 'javascript' : 
                     fileName.endsWith('.ts') ? 'typescript' :
                     fileName.endsWith('.css') ? 'css' : 'javascript';
      
      const template = getFileTemplate(fileName, language);
      
      await addFile({
        name: fileName,
        path: `/repo/${fileName}`,
        content: template,
        language
      });
      
      // Set as active file
      setActiveFileId(`/repo/${fileName}`);
      
      // Mark task as completed
      setTasks(prev => prev.map(t => 
        t.id === task.id ? { ...t, status: 'completed' } : t
      ));
      
      addMessage({
        agentId: 'architect',
        content: `✅ File created: ${fileName}. The file is now ready for code implementation by the assigned agent.`,
        type: 'message',
      });
      
      debugLog('File creation task completed:', fileName);
      
    } catch (error) {
      debugLog('File creation task failed:', error);
      setTasks(prev => prev.map(t => 
        t.id === task.id ? { ...t, status: 'blocked' } : t
      ));
      
      addMessage({
        agentId: 'architect',
        content: `❌ Failed to create file: ${error instanceof Error ? error.message : String(error)}`,
        type: 'message',
      });
    }
  }, [addFile, setActiveFileId, addMessage]);

  // FIXED: Extract meaningful file name from task description
  const extractFileNameFromTask = useCallback((task: Task): string => {
    const description = task.description.toLowerCase();
    const title = task.title.toLowerCase();
    const combined = `${title} ${description}`;
    
    // Look for specific file name patterns
    const fileNamePatterns = [
      /(?:file|component|module|class)\s+(?:called\s+|named\s+)?["']?([a-zA-Z0-9._-]+)["']?/i,
      /create\s+(?:a\s+)?([a-zA-Z0-9._-]+)\s+(?:file|component|module|class)/i,
      /(?:for\s+)?([a-zA-Z0-9._-]+)\s+(?:screen|page|component|module)/i
    ];
    
    for (const pattern of fileNamePatterns) {
      const match = combined.match(pattern);
      if (match && match[1]) {
        return match[1].replace(/\s+/g, '');
      }
    }
    
    // Extract meaningful words and create filename
    const meaningfulWords = combined
      .replace(/create|file|for|the|a|an|with|this|that/g, '')
      .replace(/[^a-z0-9\s]/g, '')
      .split(' ')
      .filter(word => word.length > 2)
      .slice(0, 2);
    
    if (meaningfulWords.length > 0) {
      return meaningfulWords.join('').charAt(0).toLowerCase() + meaningfulWords.join('').slice(1);
    }
    
    return 'newFile';
  }, []);

  // FIXED: Determine appropriate file extension
  const determineFileExtension = useCallback((task: Task): string => {
    const combined = `${task.title} ${task.description}`.toLowerCase();
    
    if (combined.includes('component') || combined.includes('react') || combined.includes('jsx')) {
      return '.jsx';
    } else if (combined.includes('typescript') || combined.includes('tsx')) {
      return '.ts';
    } else if (combined.includes('style') || combined.includes('css')) {
      return '.css';
    } else if (combined.includes('test') || combined.includes('spec')) {
      return '.test.js';
    } else if (combined.includes('html')) {
      return '.html';
    } else if (combined.includes('json')) {
      return '.json';
    } else if (combined.includes('module') || combined.includes('class') || combined.includes('model')) {
      return '.js';
    }
    
    return '.js'; // Default
  }, []);

  // Get file template based on type
  const getFileTemplate = useCallback((fileName: string, language: string): string => {
    if (fileName.endsWith('.jsx') || fileName.endsWith('.tsx')) {
      const componentName = fileName.replace(/\.(jsx|tsx)$/, '').replace(/[^a-zA-Z0-9]/g, '');
      const capitalizedName = componentName.charAt(0).toUpperCase() + componentName.slice(1);
      
      return `import React from 'react';

interface ${capitalizedName}Props {
  // Define props here
}

export const ${capitalizedName}: React.FC<${capitalizedName}Props> = (props) => {
  return (
    <div>
      {/* ${capitalizedName} component */}
    </div>
  );
};

export default ${capitalizedName};
`;
    } else if (fileName.endsWith('.ts')) {
      const className = fileName.replace(/\.ts$/, '').replace(/[^a-zA-Z0-9]/g, '');
      const capitalizedName = className.charAt(0).toUpperCase() + className.slice(1);
      
      return `// ${capitalizedName} class
export class ${capitalizedName} {
  // Class implementation
}
`;
    } else if (fileName.endsWith('.css')) {
      return `/* Styles for ${fileName.replace('.css', '')} */

`;
    } else {
      return `// ${fileName}
// Implementation goes here

`;
    }
  }, []);

  // Propose edit
  const proposeEdit = useCallback((edit: Omit<CodeEdit, 'id' | 'timestamp'>) => {
    const newEdit: CodeEdit = {
      ...edit,
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      timestamp: new Date(),
    };
    setEdits(prev => [...prev, newEdit]);
  }, []);

  // Approve edit
  const approveEdit = useCallback(async (editId: string) => {
    debugLog('Approving edit:', editId);
    const edit = edits.find(e => e.id === editId);
    if (!edit) return;

    setEdits(prev => prev.map(e => 
      e.id === editId ? { ...e, status: 'approved' } : e
    ));

    // Apply the edit to the file
    await updateFileContent(edit.fileId, edit.changes.text);

    addMessage({
      agentId: 'user',
      content: 'Edit approved and applied.',
      type: 'message',
      linkedEditId: editId,
    });
  }, [edits, updateFileContent, addMessage]);

  // Reject edit
  const rejectEdit = useCallback((editId: string) => {
    debugLog('Rejecting edit:', editId);
    setEdits(prev => prev.map(e => 
      e.id === editId ? { ...e, status: 'rejected' } : e
    ));

    addMessage({
      agentId: 'user',
      content: 'Edit rejected.',
      type: 'message',
      linkedEditId: editId,
    });
  }, [addMessage]);

  // Comment on edit
  const commentOnEdit = useCallback((editId: string, comment: string) => {
    addMessage({
      agentId: 'user',
      content: `Comment on edit: ${comment}`,
      type: 'message',
      linkedEditId: editId,
    });
  }, [addMessage]);

  // Push edit to branch
  const pushEditToBranch = useCallback(async (editId: string) => {
    const edit = edits.find(e => e.id === editId);
    if (!edit) return;

    try {
      const agent = agents.find(a => a.id === edit.agentId);
      const branchName = await createAgentBranch(edit.agentId, agent?.role || 'agent');
      
      // Apply edit and commit
      await updateFileContent(edit.fileId, edit.changes.text);
      await commitAll({
        message: `${agent?.name}: ${edit.reason}`,
        author: { name: agent?.name || 'Agent', email: 'agent@example.com' },
        agentId: edit.agentId,
      });

      addMessage({
        agentId: edit.agentId,
        content: `Edit pushed to branch: ${branchName}`,
        type: 'message',
        linkedEditId: editId,
      });
    } catch (error) {
      debugLog('Error pushing edit to branch:', error);
    }
  }, [edits, agents, updateFileContent, addMessage]);

  // Create snapshot
  const createSnapshot = useCallback((name: string, description: string) => {
    const snapshot: ProjectSnapshot = {
      id: Date.now().toString(),
      name,
      description,
      timestamp: new Date(),
      files: [...files],
    };
    setSnapshots(prev => [...prev, snapshot]);
  }, [files]);

  return {
    agents,
    files,
    activeFileId,
    activeFile,
    setActiveFileId,
    edits,
    messages,
    tasks,
    snapshots,
    isCollaborating,
    addMessage,
    addFile,
    updateFileContent,
    createTask,
    proposeEdit,
    approveEdit,
    rejectEdit,
    commentOnEdit,
    pushEditToBranch,
    createSnapshot,
    simulateAIContribution,
  };
}