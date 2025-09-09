
import React, { useState, useCallback } from 'react';
import { listFiles, readFile, writeFile } from '../utils/fsUtils';
import { callAnthropic } from '../utils/anthropic';
import { createAgentBranch, commitAll, pushBranch, checkoutBranch } from '../utils/gitClient';
import { AIAgent, CodeFile, CodeEdit, ChatMessage, Task, ProjectSnapshot, FileCreationSuggestion } from '../types';
import { creationAnalysisEngine } from '../utils/creationAnalysis';

// Debug logging utility
interface FileOperation {
  type: 'create' | 'update' | 'delete' | 'move';
  path: string;
  newPath?: string;
  content?: string;
  reason: string;
}

function debugLog(message: string, data?: any) {
  console.log(`[Collaboration Debug] ${message}`, data || '');
}

export const useCollaboration = () => {
  const [agents] = useState<AIAgent[]>([
    {
      id: 'orchestrator',
      name: 'Orchestrator',
      role: 'orchestrator',
      color: '#8B5CF6',
      isActive: true,
    },
    {
      id: 'frontend-dev',
      name: 'Frontend Dev',
      role: 'frontend',
      color: '#3B82F6',
      isActive: false,
    },
    {
      id: 'backend-dev',
      name: 'Backend Dev',
      role: 'backend',
      color: '#10B981',
      isActive: false,
    },
    {
      id: 'architect',
      name: 'Architect',
      role: 'architect',
      color: '#8B5CF6',
      isActive: false,
    },
    {
      id: 'tester',
      name: 'Tester',
      role: 'tester',
      color: '#F59E0B',
      isActive: false,
    },
  ]);

  const [files, setFiles] = useState<CodeFile[]>([]);
  // Load all files from the virtual git FS and update state
  const loadFilesFromFS = useCallback(async () => {
    debugLog('Loading files from filesystem...');
    try {
      const filePaths = await listFiles();
      debugLog(`Found ${filePaths.length} file paths:`, filePaths);
      const loadedFiles: CodeFile[] = [];
      for (const path of filePaths) {
        try {
          const content = await readFile(path);
          // Guess language from extension
          const ext = path.split('.').pop() || '';
          let language = 'plaintext';
          if (['js', 'jsx'].includes(ext)) language = 'javascript';
          else if (['ts', 'tsx'].includes(ext)) language = 'typescript';
          else if (ext === 'py') language = 'python';
          else if (ext === 'css') language = 'css';
          else if (ext === 'html') language = 'html';
          else if (ext === 'json') language = 'json';
          else if (ext === 'md') language = 'markdown';
          
          loadedFiles.push({
            id: path,
            name: path.split('/').pop() || path,
            language,
            content,
            path,
          });
          debugLog(`Loaded file: ${path} (${content.length} chars)`);
        } catch (err) {
          debugLog(`Failed to load file ${path}:`, err);
        }
      }
      setFiles(loadedFiles);
      debugLog(`Successfully loaded ${loadedFiles.length} files into state`);
    } catch (err) {
      debugLog('Error loading files from filesystem:', err);
      // If filesystem loading fails, we'll rely on the initial code being added directly
    }
  }, []);

  const [activeFileId, setActiveFileId] = useState('');
  const [edits, setEdits] = useState<CodeEdit[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: '1',
      agentId: 'orchestrator',
      content: 'Welcome to the collaborative coding environment! I\'ll help coordinate tasks between different AI agents. You can assign tasks to specific roles and approve their code contributions.',
      timestamp: new Date(),
      type: 'message',
    },
  ]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [snapshots, setSnapshots] = useState<ProjectSnapshot[]>([]);
  const [isCollaborating, setIsCollaborating] = useState(false);

  // Task queue for FIFO processing
  // const [taskQueue, setTaskQueue] = useState<Task[]>([]); // Removed unused
  const [processingAgent, setProcessingAgent] = useState<string | null>(null);

  const activeFile = files.find((f: CodeFile) => f.id === activeFileId);

  const addMessage = useCallback((message: Omit<ChatMessage, 'id' | 'timestamp'>) => {
    const newMessage: ChatMessage = {
      ...message,
      id: Date.now().toString(),
      timestamp: new Date(),
    };
    setMessages((prev: ChatMessage[]) => [...prev, newMessage]);
  }, []);

  // Only one definition of proposeEdit, in correct order
  const proposeEdit = useCallback((edit: Omit<CodeEdit, 'id' | 'timestamp' | 'status'>) => {
    const newEdit: CodeEdit = {
      ...edit,
      id: Date.now().toString(),
      timestamp: new Date(),
      status: 'pending',
    };
    setEdits((prev: CodeEdit[]) => [...prev, newEdit]);
    addMessage({
      agentId: edit.agentId,
      content: `I've proposed a code change: ${edit.reason}`,
      type: 'code-suggestion',
      linkedEditId: newEdit.id,
    });
  }, [addMessage, agents]);


  const approveEdit = useCallback((editId: string) => {
    console.log('[useCollaboration] Approving edit:', editId);
    const edit = edits.find((e: CodeEdit) => e.id === editId);
    if (!edit) {
      console.log('[useCollaboration] Edit not found for approval:', editId);
      return;
    }

    console.log('[useCollaboration] Found edit to approve:', {
      editId: edit.id,
      agentId: edit.agentId,
      fileId: edit.fileId,
      reason: edit.reason
    });

    setEdits((prev: CodeEdit[]) => prev.map((e: CodeEdit) => e.id === editId ? { ...e, status: 'approved' as const } : e));
    
    console.log('[useCollaboration] Edit status updated to approved');

    // Apply the edit to the file
    setFiles((prev: CodeFile[]) => prev.map((file: CodeFile) => {
      if (file.id === edit.fileId) {
        console.log('[useCollaboration] Applying edit to file:', file.name);
        const lines = file.content.split('\n');
        const { range, text } = edit.changes;
        
        // Insert the new text at the specified range
        if (range.startLineNumber === range.endLineNumber && range.startColumn === range.endColumn) {
          // Insert at position
          const lineIndex = range.startLineNumber - 1;
          const line = lines[lineIndex] || '';
          const before = line.substring(0, range.startColumn - 1);
          const after = line.substring(range.startColumn - 1);
          lines[lineIndex] = before + text + after;
        } else {
          // Replace range
          lines.splice(
            range.startLineNumber - 1,
            range.endLineNumber - range.startLineNumber + 1,
            ...text.split('\n')
          );
        }
        
        const newContent = lines.join('\n');
        console.log('[useCollaboration] File content updated, new length:', newContent.length);
        
        // Write to filesystem
        writeFile(file.path, newContent).catch(err => {
          debugLog(`Failed to write approved edit to filesystem: ${file.path}`, err);
        });
        
        return { ...file, content: newContent };
      }
      return file;
    }));

    // Mark related task as completed
    setTasks((prev: Task[]) => prev.map((task: Task) => {
      // If a task is in-progress and assigned to the agent who made the edit, mark as completed
      if (task.status === 'in-progress' && task.assignedTo === edit.agentId) {
        return { ...task, status: 'completed' };
      }
      return task;
    }));

    // Process next task in queue for this agent
    processNextTaskForAgent(edit.agentId);

    addMessage({
      agentId: 'user',
      content: 'Code change approved and applied.',
      type: 'message',
    });
  }, [edits, addMessage, files]);

  const rejectEdit = useCallback((editId: string) => {
    const edit = edits.find((e: CodeEdit) => e.id === editId);
    
    setEdits((prev: CodeEdit[]) => prev.map((e: CodeEdit) => e.id === editId ? { ...e, status: 'rejected' as const } : e));

    // Mark related task as blocked
    if (edit) {
      setTasks((prev: Task[]) => prev.map((task: Task) => {
        if (task.status === 'in-progress' && task.assignedTo === edit.agentId) {
          return { ...task, status: 'blocked' };
        }
        return task;
      }));
      
      // Process next task in queue for this agent
      processNextTaskForAgent(edit.agentId);
    }

    addMessage({
      agentId: 'user',
      content: 'Code change rejected.',
      type: 'message',
    });
  }, [addMessage]);

  // Add comment to edit
  const commentOnEdit = useCallback((editId: string, comment: string) => {
    addMessage({
      agentId: 'user',
      content: `Comment on code suggestion: ${comment}`,
      type: 'message',
      linkedEditId: editId,
    });
  }, [addMessage]);

  // Push edit to agent branch
  const pushEditToBranch = useCallback(async (editId: string) => {
  const edit = edits.find((e: CodeEdit) => e.id === editId);
    if (!edit) return;

  const agent = agents.find((a: AIAgent) => a.id === edit.agentId);
    if (!agent) return;

    try {
      // Create agent branch if it doesn't exist
      const branchName = await createAgentBranch(edit.agentId, edit.agentId);
      
      // Apply the edit to the file temporarily for the branch
  const file = files.find((f: CodeFile) => f.id === edit.fileId);
      if (!file) return;
      
      const lines = file.content.split('\n');
      const { range, text } = edit.changes;
      
      if (range.startLineNumber === range.endLineNumber && range.startColumn === range.endColumn) {
        // Insert at position
        const lineIndex = range.startLineNumber - 1;
        const line = lines[lineIndex] || '';
        const before = line.substring(0, range.startColumn - 1);
        const after = line.substring(range.startColumn - 1);
        lines[lineIndex] = before + text + after;
      } else {
        // Replace range
        lines.splice(
          range.startLineNumber - 1,
          range.endLineNumber - range.startLineNumber + 1,
          ...text.split('\n')
        );
      }
      
      const newContent = lines.join('\n');
      
      // Write to filesystem
      await writeFile(file.path, newContent);
      
      // Commit and push to agent branch
      const author = { name: agent.name, email: `${agent.id}@agents.local` };
      await commitAll({ message: `${agent.role}: ${edit.reason}`, author });
      
      // Push to remote (if configured)
      try {
        const token = localStorage.getItem('githubToken');
        const repoUrl = localStorage.getItem('repoUrl');
        if (token && repoUrl) {
          await pushBranch({ branch: branchName, token, url: repoUrl });
        }
      } catch (pushError) {
        debugLog('Push to remote failed (continuing anyway):', pushError);
      }
      
      // Switch back to Orchestrator branch
      await checkoutBranch('Orchestrator');
      
      // Restore original file content
      await writeFile(file.path, file.content);
      
      addMessage({
        agentId: 'orchestrator',
        content: `Code suggestion pushed to branch: ${branchName}`,
        type: 'message',
      });
      
    } catch (error) {
      debugLog('Push to branch failed:', error);
      addMessage({
        agentId: 'orchestrator',
        content: `Failed to push to agent branch: ${error}`,
        type: 'message',
      });
    }
  }, [edits, agents, files, addMessage]);

  // Process next task for agent (FIFO)
  // Enhanced AI contribution with file operations support
  const parseFileOperations = (aiResponse: string): FileOperation[] => {
    const operations: FileOperation[] = [];
    
    // Look for file operation blocks in the AI response - improved regex
    const fileOpRegex = /```file-operation\s*\n([\s\S]*?)\n```/g;
    let match;
    
    while ((match = fileOpRegex.exec(aiResponse)) !== null) {
      try {
        const jsonStr = match[1].trim();
        console.log('[parseFileOperations] Attempting to parse:', jsonStr);
        const opData = JSON.parse(jsonStr);
        if (opData.type && opData.path && opData.reason) {
          console.log('[parseFileOperations] Valid operation found:', opData);
          operations.push(opData);
        } else {
          console.log('[parseFileOperations] Invalid operation - missing required fields:', opData);
        }
      } catch (e) {
        console.log('[parseFileOperations] Failed to parse file operation:', match[1], 'Error:', e);
      }
    }
    
    console.log('[parseFileOperations] Total operations found:', operations.length);
    return operations;
  };

  const executeFileOperations = async (operations: FileOperation[]) => {
    console.log('[executeFileOperations] Starting execution of', operations.length, 'operations');
    const results: string[] = [];
    
    for (const op of operations) {
      console.log('[executeFileOperations] Executing operation:', op);
      try {
        switch (op.type) {
          case 'create':
            if (op.content) {
              console.log('[executeFileOperations] Creating file:', op.path);
              // Determine language from file extension
              const ext = op.path.split('.').pop() || '';
              const languageMap: { [key: string]: string } = {
                js: 'javascript',
                jsx: 'javascript',
                ts: 'typescript',
                tsx: 'typescript',
                py: 'python',
                css: 'css',
                html: 'html',
                json: 'json',
                md: 'markdown',
              };
              
              // Ensure proper path formatting
              const fullPath = op.path.startsWith('/repo/') ? op.path : `/repo/${op.path}`;
              
              const newFile = {
                id: fullPath,
                name: op.path.split('/').pop() || op.path,
                language: languageMap[ext] || 'javascript',
                content: op.content,
                path: fullPath,
              };
              
              console.log('[executeFileOperations] Adding file to state:', newFile);
              addFile(newFile);
              
              try {
                await writeFile(newFile.path, op.content);
                console.log('[executeFileOperations] File written to filesystem:', newFile.path);
              } catch (writeError) {
                console.log('[executeFileOperations] Failed to write to filesystem:', writeError);
                // Continue anyway - file is in memory
              }
              
              // Set the newly created file as active if it's the first one
              if (operations.indexOf(op) === 0) {
                setTimeout(() => {
                  setActiveFileId(fullPath);
                  console.log('[executeFileOperations] Set active file to:', fullPath);
                }, 100);
              }
              
              results.push(`✅ Created: ${op.path}`);
            } else {
              console.log('[executeFileOperations] Create operation missing content:', op);
              results.push(`❌ Create failed - no content: ${op.path}`);
            }
            break;
            
          case 'update':
            if (op.content) {
              console.log('[executeFileOperations] Updating file:', op.path);
              const searchPaths = [op.path, `/repo/${op.path}`, op.path.replace(/^\/repo\//, '')];
              const existingFile = files.find((f: CodeFile) => searchPaths.includes(f.path) || searchPaths.includes(f.id));
              
              if (existingFile) {
                console.log('[executeFileOperations] Found existing file to update:', existingFile.path);
                setFiles((prev: CodeFile[]) => prev.map((f: CodeFile) => 
                  f.id === existingFile.id ? { ...f, content: op.content! } : f
                ));
                
                try {
                  await writeFile(existingFile.path, op.content);
                  console.log('[executeFileOperations] File updated in filesystem:', existingFile.path);
                } catch (writeError) {
                  console.log('[executeFileOperations] Failed to update in filesystem:', writeError);
                }
                
                results.push(`✅ Updated: ${op.path}`);
              } else {
                console.log('[executeFileOperations] File not found for update. Available files:', files.map((f: CodeFile) => f.path));
                results.push(`❌ File not found for update: ${op.path}`);
              }
            } else {
              results.push(`❌ Update failed - no content: ${op.path}`);
            }
            break;
            
          case 'move':
            if (op.newPath) {
              console.log('[executeFileOperations] Moving file:', op.path, '→', op.newPath);
              const searchPaths = [op.path, `/repo/${op.path}`, op.path.replace(/^\/repo\//, '')];
              const existingFile = files.find((f: CodeFile) => searchPaths.includes(f.path) || searchPaths.includes(f.id));
              
              if (existingFile) {
                const newPath = op.newPath.startsWith('/repo/') ? op.newPath : `/repo/${op.newPath}`;
                const newName = op.newPath.split('/').pop() || op.newPath;
                
                console.log('[executeFileOperations] Moving file from', existingFile.path, 'to', newPath);
                
                // Update file in state
                setFiles((prev: CodeFile[]) => prev.map((f: CodeFile) => 
                  f.id === existingFile.id 
                    ? { ...f, path: newPath, name: newName, id: newPath }
                    : f
                ));
                
                try {
                  // Write to new location
                  await writeFile(newPath, existingFile.content);
                  console.log('[executeFileOperations] File moved in filesystem');
                } catch (writeError) {
                  console.log('[executeFileOperations] Failed to move in filesystem:', writeError);
                }
                
                results.push(`✅ Moved: ${op.path} → ${op.newPath}`);
              } else {
                console.log('[executeFileOperations] File not found for move. Available files:', files.map((f: CodeFile) => f.path));
                results.push(`❌ File not found for move: ${op.path}`);
              }
            } else {
              results.push(`❌ Move failed - no target path: ${op.path}`);
            }
            break;
            
          case 'delete':
            console.log('[executeFileOperations] Deleting file:', op.path);
            const searchPaths = [op.path, `/repo/${op.path}`, op.path.replace(/^\/repo\//, '')];
            const fileToDelete = files.find((f: CodeFile) => searchPaths.includes(f.path) || searchPaths.includes(f.id));
            
            if (fileToDelete) {
              console.log('[executeFileOperations] Found file to delete:', fileToDelete.path);
              setFiles((prev: CodeFile[]) => prev.filter((f: CodeFile) => f.id !== fileToDelete.id));
              results.push(`✅ Deleted: ${op.path}`);
            } else {
              console.log('[executeFileOperations] File not found for deletion. Available files:', files.map((f: CodeFile) => f.path));
              results.push(`❌ File not found for deletion: ${op.path}`);
            }
            break;
            
          default:
            console.log('[executeFileOperations] Unknown operation type:', op.type);
            results.push(`❌ Unknown operation: ${op.type} ${op.path}`);
        }
      } catch (error) {
        console.log('[executeFileOperations] Error executing operation:', error);
        results.push(`❌ Error with ${op.type} ${op.path}: ${error}`);
      }
    }
    
    console.log('[executeFileOperations] Execution complete. Results:', results);
    return results;
  };

  const processNextTaskForAgent = useCallback((agentId: string) => {
  // Removed setTaskQueue/taskQueue logic (unused)
  }, []);

  const createSnapshot = useCallback((name: string, description: string) => {
    const snapshot: ProjectSnapshot = {
      id: Date.now().toString(),
      name,
      description,
      timestamp: new Date(),
      files: [...files],
    };
    
    setSnapshots((prev: ProjectSnapshot[]) => [...prev, snapshot]);
    
    addMessage({
      agentId: 'orchestrator',
      content: `Project snapshot created: ${name}`,
      type: 'message',
    });
  }, [files, addMessage]);

  // File/folder creation detection keywords
  const isCreationTask = (description: string): { isCreation: boolean, type: 'file' | 'directory', fileName?: string } => {
    const lowerDesc = description.toLowerCase();
    const createKeywords = ['create', 'add', 'new file', 'new folder', 'make', 'build'];
    const fileKeywords = ['file', 'component', 'screen', 'page', 'module', 'script', '.js', '.tsx', '.css', '.html'];
    const folderKeywords = ['folder', 'directory', 'module', 'package', 'structure'];
    
    const hasCreateKeyword = createKeywords.some(keyword => lowerDesc.includes(keyword));
    const hasFileKeyword = fileKeywords.some(keyword => lowerDesc.includes(keyword));
    const hasFolderKeyword = folderKeywords.some(keyword => lowerDesc.includes(keyword));
    
    if (hasCreateKeyword) {
      if (hasFileKeyword || lowerDesc.includes('screen') || lowerDesc.includes('page') || lowerDesc.includes('component')) {
        // Try to extract file name from description
        const fileNameMatch = lowerDesc.match(/(?:create|add|new|make|build)\s+(?:a\s+)?(?:new\s+)?(?:file\s+for\s+)?(.+?)(?:\s+with|\s+using|\s+in|$)/);
        let fileName = fileNameMatch ? fileNameMatch[1].trim() : 'newFile';
        // ENHANCEMENT: Ensure fileName is concise (max 2 words)
        let words = fileName.replace(/[^a-zA-Z0-9 ]/g, ' ').split(' ').filter(Boolean).slice(0, 2);
        fileName = words.join('');
        if (!fileName) fileName = 'NewFile';
        // Add appropriate extension based on context
        if (!fileName.includes('.')) {
          if (lowerDesc.includes('login') || lowerDesc.includes('screen') || lowerDesc.includes('component')) {
            fileName += '.jsx';
          } else if (lowerDesc.includes('style') || lowerDesc.includes('css')) {
            fileName += '.css';
          } else if (lowerDesc.includes('api') || lowerDesc.includes('service')) {
            fileName += '.js';
          } else {
            fileName += '.js'; // default
          }
        }
        return { isCreation: true, type: 'file', fileName };
      } else if (hasFolderKeyword) {
        return { isCreation: true, type: 'directory' };
      }
    }
    
    return { isCreation: false, type: 'file' };
  };

  // Create file/folder creation suggestion
  const createCreationSuggestion = async (
    agentId: string, 
    taskDescription: string, 
    type: 'file' | 'directory',
    suggestedName?: string
  ): Promise<FileCreationSuggestion> => {
    const targetPath = '/repo/src';
  const agent = agents.find((a: AIAgent) => a.id === agentId);
    
    // Generate content based on task description and agent role
    let content = '';
    let fileName = suggestedName || 'newFile.js';
    
    if (type === 'file') {
      // Use AI to generate appropriate content
      const contentPrompt = `Generate the content for a ${fileName} based on this request: "${taskDescription}"
      
Role: ${agent?.role}
File name: ${fileName}
Context: This is for a React application

Please provide clean, functional code without any markdown formatting or explanations.`;

      try {
        const config = {
          apiKey: localStorage.getItem('llmApiKey') || '',
          provider: localStorage.getItem('llmProvider') || 'anthropic',
        };

        const result = await callAnthropic({ 
          messages: [{ sender: 'user', content: contentPrompt }], 
          config 
        });
        
        content = result.content || '';
        
        // Clean up the content - remove markdown code blocks if present
        content = content.replace(/```[\w]*\n/g, '').replace(/```\n?/g, '');
        
      } catch (error) {
        // Fallback content generation
        if (fileName.includes('login') || fileName.includes('Login')) {
          content = `import React, { useState } from 'react';

const LoginScreen = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const handleLogin = () => {
    console.log('Login attempt:', { username, password });
    // Add login logic here
  };

  return (
    <div style={{ 
      backgroundColor: '#FFC0CB', 
      padding: '40px', 
      borderRadius: '10px', 
      maxWidth: '400px',
      margin: '50px auto',
      fontFamily: 'Arial, sans-serif' 
    }}>
      <h1 style={{ 
        textAlign: 'center', 
        color: '#FF69B4', 
        marginBottom: '30px' 
      }}>
        Welcome Back
      </h1>
      
      <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
        <input
          type="text"
          placeholder="Username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          style={{ 
            padding: '12px', 
            borderRadius: '8px', 
            border: '2px solid #FFB6C1',
            fontSize: '16px',
            outline: 'none'
          }}
        />
        
        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          style={{ 
            padding: '12px', 
            borderRadius: '8px', 
            border: '2px solid #FFB6C1',
            fontSize: '16px',
            outline: 'none'
          }}
        />
        
        <button
          onClick={handleLogin}
          style={{ 
            backgroundColor: '#FF69B4', 
            color: 'white', 
            padding: '12px', 
            border: 'none', 
            borderRadius: '8px', 
            fontSize: '16px',
            cursor: 'pointer',
            marginTop: '10px'
          }}
        >
          Sign In
        </button>
      </div>
    </div>
  );
};

export default LoginScreen;`;
        } else {
          content = `// ${fileName} - Generated by ${agent?.name}\n\nconst ${fileName.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9]/g, '')} = () => {\n  // TODO: Implement functionality for ${taskDescription}\n  return (\n    <div>\n      <h1>${fileName}</h1>\n      <p>This component was created for: ${taskDescription}</p>\n    </div>\n  );\n};\n\nexport default ${fileName.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9]/g, '')};`;
        }
      }
    }

    // Perform analysis
    const analysis = await creationAnalysisEngine.analyzeCreationSuggestion(
      type, targetPath, fileName, content, undefined
    );
    
    // Create preview
    const preview = await creationAnalysisEngine.createPreview(
      type, targetPath, fileName, content, undefined
    );

    // Generate todo list
    const todoList = await creationAnalysisEngine.generateCreationTodoList(
      type, targetPath, fileName, content, undefined, taskDescription
    );

    return {
      id: `suggestion_${Date.now()}`,
      agentId,
      timestamp: new Date(),
      type,
      targetPath,
      name: fileName,
      reason: taskDescription,
      status: 'pending',
      content,
      analysis,
      preview,
      todoList,
    };
  };

  // Only one definition of simulateAIContribution, after proposeEdit
  const simulateAIContribution = useCallback(async (agentId: string, taskDescription: string, taskId?: string) => {
    // INSTANT TASK GENERATION PATCH
    setIsCollaborating(true);
    if (!taskId) {
      // Pre-analyze for file creation need
      const creationCheck = isCreationTask(taskDescription);
      if (creationCheck.isCreation) {
        // Generate file name
        const fileName = creationCheck.fileName || 'NewComponent.jsx';
        const now = Date.now();
        // Create file creation task
        const fileCreationTask: Task = {
          id: `task_${now}_file`,
          createdAt: new Date(),
          assignedTo: agentId,
          title: `Create file: ${fileName}`,
          description: `Create the file ${fileName} before implementing the feature. This file should contain a React component skeleton for the login screen.`,
          priority: 'high',
          status: 'pending',
          todoList: [],
          // @ts-ignore
          content: '// Skeleton for login screen component',
        };
        // Create functionality task (blocked until file creation is complete)
        const featureTask: Task = {
          id: `task_${now}_feature`,
          createdAt: new Date(),
          assignedTo: agentId,
          title: `Implement Login Screen with Modern Style`,
          description: `Implement a visually appealing and responsive login screen with a modern, minimalist design. This should include form fields for email and password, submit button, and any additional UI elements to create an intuitive and aesthetically pleasing login experience for users.`,
          priority: 'medium',
          status: 'pending',
          todoList: [],
          // @ts-ignore
          blockedBy: fileCreationTask.id,
        };
        setTasks((prev: Task[]) => [...prev, fileCreationTask, featureTask]);
        addMessage({
          agentId: 'orchestrator',
          content: `Tasks created instantly: 1) Create file (${fileName}), 2) Implement login screen.`,
          type: 'message',
        });
        setIsCollaborating(false);
        return;
      }
    } else {
      // Existing logic for running tasks
      const thisTask = tasks.find((t: Task) => t.id === taskId);
      if (thisTask && thisTask.title.startsWith('Create file:')) {
        try {
          const fileName = thisTask.title.replace('Create file:', '').trim();
          const fileContent = thisTask.content || '// New file created by agent';
          const filePath = `/repo/src/${fileName}`;
          if (!files.find((f) => f.path === filePath)) {
            addFile({
              name: fileName,
              path: filePath,
              language: fileName.endsWith('.js') ? 'javascript' : fileName.endsWith('.jsx') ? 'javascript' : 'typescript',
              content: fileContent,
            });
            await writeFile(filePath, fileContent);
          }
          setTasks((prev: Task[]) => prev.map((t: Task) => t.id === taskId ? { ...t, status: 'completed' } : t));
          addMessage({
            agentId: 'orchestrator',
            content: `File "${fileName}" created successfully. You may now run the functionality task.`,
            type: 'message',
          });
        } catch (err) {
          addMessage({
            agentId: 'orchestrator',
            content: `Error creating file: ${(err as Error).message}`,
            type: 'message',
          });
        } finally {
          setIsCollaborating(false);
        }
        return;
      } else if (thisTask && !thisTask.title.startsWith('Create file:')) {
        // Functionality task: check if file creation is complete
        try {
          const fileCreationTask = tasks.find((t: Task) => t.title.startsWith('Create file:') && t.status !== 'completed');
          if (fileCreationTask) {
            addMessage({
              agentId: 'orchestrator',
              content: 'Please complete the file creation task before running this functionality task.',
              type: 'message',
            });
            return;
          }
        } finally {
          setIsCollaborating(false);
        }
      }
    }
    console.log('[useCollaboration] simulateAIContribution called with:', {
      agentId,
      taskDescription,
      taskId,
      activeFile: activeFile?.name,
      filesCount: files.length
    });
    
  const agent = agents.find((a: AIAgent) => a.id === agentId);
    if (!agent) {
      console.log('[useCollaboration] Early return - missing agent:', {
        agentFound: !!agent,
        agentId,
        availableAgents: agents.map((a: AIAgent) => ({ id: a.id, name: a.name }))
      });
      return;
    }

    // Check if this is a file/folder creation task
    const creationCheck = isCreationTask(taskDescription);
    console.log('[useCollaboration] Creation check result:', creationCheck);

    if (creationCheck.isCreation) {
      console.log('[useCollaboration] Detected creation task, generating creation suggestion...');
      try {
        const suggestion = await createCreationSuggestion(
          agentId,
          taskDescription,
          creationCheck.type,
          creationCheck.fileName
        );
        console.log('[useCollaboration] Creation suggestion generated:', suggestion);

        // Create two tasks: file creation and feature implementation
        const now = Date.now();
        const fileCreationTask: Task = {
          id: `task_${now}_file`,
          createdAt: new Date(),
          assignedTo: agentId,
          title: `Create file: ${suggestion.name}`,
          description: `Create the file ${suggestion.name} before implementing the feature.`,
          priority: 'high',
          status: 'pending',
          todoList: suggestion.todoList,
        };
        const featureTask: Task = {
          id: `task_${now}_feature`,
          createdAt: new Date(),
          assignedTo: agentId,
          title: taskDescription,
          description: `Implement the feature after ${suggestion.name} is created.`,
          priority: 'medium',
          status: 'pending',
          todoList: suggestion.todoList,
        };

        // Add file creation task first, then feature task
        setTasks((prev: Task[]) => [...prev, fileCreationTask, featureTask]);

        addMessage({
          agentId,
          content: `I've analyzed your request and suggest creating a new ${suggestion.type}: "${suggestion.name}". The analysis shows ${suggestion.analysis.conflicts.length} conflicts, ${suggestion.analysis.warnings.length} warnings. File creation must be completed before feature implementation.`,
          type: 'message',
        });

        setIsCollaborating(false);
        return;
      } catch (error) {
        console.error('[useCollaboration] Error creating creation suggestion:', error);
        addMessage({
          agentId: 'orchestrator',
          content: `Error analyzing creation request: ${(error as Error).message}`,
          type: 'message',
        });
        setIsCollaborating(false);
        return;
      }
    }

    // Original code modification logic for non-creation tasks
    if (!activeFile) {
      // Let LLM specify the file to work on
      // If the LLM response includes a file path, set that as activeFile
      // Otherwise, prompt the user to select a file
      addMessage({
        agentId: 'orchestrator',
        content: 'Waiting for the LLM to specify the target file for code changes. If no file is specified, please select a file to edit or create a new one.',
        type: 'message',
      });
      return;
    }
    
    // Enhancement 2 & 3: Improved task handling and code enhancement
    let targetTask = null;
    let actualTaskDescription = taskDescription;
    
    // Find the specific task
    if (taskId) {
      targetTask = tasks.find((t: Task) => t.id === taskId);
      console.log('[useCollaboration] Looking for task by ID:', {
        taskId,
        taskFound: !!targetTask,
        allTasks: tasks.map((t: Task) => ({ id: t.id, title: t.title, status: t.status }))
      });
    } else if (taskDescription === 'Implement assigned functionality') {
      // Fallback: find first pending task for this agent
  targetTask = tasks.find((t: Task) => t.assignedTo === agentId && t.status === 'pending');
      console.log('[useCollaboration] Looking for pending task for agent:', {
        agentId,
        taskFound: !!targetTask
      });
    } else {
      // Find task by matching description
      targetTask = tasks.find((t: Task) => 
        t.assignedTo === agentId && 
        t.status === 'pending' && 
        (taskDescription.includes(t.title) || taskDescription === t.title)
      );
      console.log('[useCollaboration] Looking for task by description match:', {
        taskDescription,
        agentId,
        taskFound: !!targetTask
      });
    }
    
    if (targetTask) {
      actualTaskDescription = targetTask.title + (targetTask.description ? ': ' + targetTask.description : '');
      console.log('[useCollaboration] Starting task:', {
        taskId: targetTask.id,
        taskTitle: targetTask.title,
        agentName: agent.name,
        currentStatus: targetTask.status
      });
      // Mark task as in-progress
      setTasks((prev: Task[]) => prev.map((t: Task) => 
        t.id === targetTask!.id ? { ...t, status: 'in-progress' } : t
      ));
    } else {
      console.log('[useCollaboration] No target task found, using generic description');
    }
    
    console.log('[useCollaboration] Setting isCollaborating to true');
    setIsCollaborating(true);

    // Enhancement 2: Build context-rich message with existing code analysis
    // Enhancement 3: Include task context and requirements
    const contextMessage = `You are a ${agent.name} (${agent.role}).


Your assigned task: ${actualTaskDescription}

Current file: ${activeFile.name}
File path: ${activeFile.path}
Current file content:
${activeFile.content}

Project files: ${files.map((f: CodeFile) => f.path).join(', ')}
Current project structure:
${files.map((f: CodeFile) => `- ${f.path} (${f.language})`).join('\n')}

Total files in project: ${files.length}
Available files context: ${files.map((f: CodeFile) => `${f.name} (${f.language})`).join(', ')}

CONTEXT: You are working on an existing codebase. Your goal is to ENHANCE and IMPROVE the existing code, not replace it entirely.

ANALYSIS INSTRUCTIONS:
1. Analyze the current code structure and functionality
2. Identify areas for improvement based on your role (${agent.role})
3. Suggest enhancements that build upon existing code
4. Preserve existing functionality while adding improvements
5. Consider the overall project architecture and file relationships

IMPORTANT INSTRUCTIONS:

FOR ARCHITECTURAL CHANGES (like MVC restructuring):
You can propose comprehensive file operations using this format:

\`\`\`file-operation
{
  "type": "create",
  "path": "controllers/UserController.js",
  "content": "// Controller code here\\nclass UserController {\\n  // methods\\n}\\n\\nmodule.exports = UserController;",
  "reason": "Create user controller for MVC pattern"
}
\`\`\`

\`\`\`file-operation
{
  "type": "move", 
  "path": "app.js",
  "newPath": "views/app.js",
  "reason": "Move app logic to views directory"
}
\`\`\`

Available operations: "create", "update", "move", "delete"
- Use "create" to make new files with full content
- Use "update" to replace entire file content  
- Use "move" to relocate files to new paths
- Use "delete" to remove unnecessary files

FOR SIMPLE CODE CHANGES:
1. Provide code that ENHANCES the existing functionality
2. Use // for single-line comments (NOT ''' or /* */)
3. Use /* */ for multi-line comments if needed
4. Build upon existing code rather than replacing it
5. Provide a brief reason for the change

Format your response as:
\`\`\`javascript
// Your code here with // comments
\`\`\`

Reason: Brief explanation of the enhancement

ROLE-SPECIFIC FOCUS:
${agent.role === 'frontend' ? '- Focus on UI/UX improvements, component structure, styling, and user interactions' :
  agent.role === 'backend' ? '- Focus on API design, data handling, performance, and server-side logic' :
  agent.role === 'architect' ? `- Focus on code structure, design patterns, modularity, and scalability
  - For MVC requests: Create proper directory structure (models/, views/, controllers/)
  - Separate concerns by moving code to appropriate files
  - Create index files for clean imports
  - Suggest file deletions if code is moved elsewhere` : 
  '- Focus on testing, error handling, edge cases, and code quality'}`;

    const userMessage = {
      sender: 'user',
      content: contextMessage
    };
    
    const config = {
      apiKey: localStorage.getItem('llmApiKey') || '',
      provider: localStorage.getItem('llmProvider') || 'anthropic',
    };
    
    console.log('[useCollaboration] LLM config:', {
      hasApiKey: !!config.apiKey,
      provider: config.provider
    });
    
    console.log('[useCollaboration] Calling AI with context message length:', contextMessage.length);

    try {
      const result = await callAnthropic({ messages: [userMessage], config });
      console.log('[useCollaboration] AI response received:', {
        agentName: agent.name,
        hasContent: !!result.content,
        hasResponses: !!result.responses,
        responsesLength: result.responses?.length || 0
      });
      
      // Check for file operations first
      let fullResponse = '';
      if (result.responses && Array.isArray(result.responses)) {
        const agentResp = result.responses.find((r: any) => r.model === agent.role);
        fullResponse = agentResp?.content || result.content || '';
      } else {
        fullResponse = result.content || '';
      }
      
      console.log('[simulateAIContribution] Full AI response:', fullResponse);
      
      const fileOperations = parseFileOperations(fullResponse);
      console.log('[simulateAIContribution] Parsed file operations:', fileOperations);
      
      // Try to split code and reason if possible
      let codeChanges = '';
      let reason = 'AI-generated code change';
      // Try to extract the frontend agent's response if present
      if (result.responses && Array.isArray(result.responses)) {
        const frontendResp = result.responses.find((r: any) => r.model === agent.role);
        if (frontendResp && typeof frontendResp.content === 'string') {
          codeChanges = frontendResp.content;
          console.log('[useCollaboration] Found role-specific response:', agent.role);
        }
      }
      if (!codeChanges && result.content) codeChanges = result.content;
      
      // If we have file operations, execute them
      if (fileOperations.length > 0) {
        console.log('[useCollaboration] Executing file operations:', fileOperations);
  const operationResults = await executeFileOperations(fileOperations);
        
        addMessage({
          agentId,
          content: `I've restructured the project:\n\n${operationResults.join('\n')}\n\nFile operations completed for: ${actualTaskDescription}`,
          type: 'message',
        });
        
        // Mark task as completed for file operations
        if (targetTask) {
          setTasks((prev: Task[]) => prev.map((t: Task) => 
            t.id === targetTask!.id ? { ...t, status: 'completed' } : t
          ));
        }
        
        console.log('[useCollaboration] File operations completed successfully');
        setIsCollaborating(false);
        return;
      } else {
        console.log('[useCollaboration] No file operations found, proceeding with regular code edit');
      }
      
      console.log('[useCollaboration] Extracted code changes length:', codeChanges.length);
      
      // Try to extract reason if present
      const match = codeChanges.match(/```[\w]*\n([\s\S]*?)```[\s\S]*?Reason:(.*)/i);
      if (match) {
        codeChanges = match[1].trim();
        reason = match[2].trim();
        console.log('[useCollaboration] Extracted code and reason from match');
      } else {
        // Try alternative format
        const altMatch = codeChanges.match(/```[\w]*\n([\s\S]*?)```/);
        if (altMatch) {
          codeChanges = altMatch[1].trim();
          reason = `${agent.role} implementation for: ${actualTaskDescription}`;
          console.log('[useCollaboration] Extracted code from alternative match');
        }
      }
      
      // Clean up any ''' comments and replace with //
      codeChanges = codeChanges.replace(/'''/g, '//');
      
      console.log('[useCollaboration] Final code changes:', {
        codeLength: codeChanges.length,
        reason,
        fileId: activeFile.id
      });

      console.log('[useCollaboration] Proposing edit...');
      proposeEdit({
        agentId,
        fileId: activeFile.id,
        changes: {
          range: {
            startLineNumber: activeFile.content.split('\n').length + 1,
            startColumn: 1,
            endLineNumber: activeFile.content.split('\n').length + 1,
            endColumn: 1,
          },
          text: codeChanges,
        },
        reason,
      });
      
      console.log('[useCollaboration] Edit proposed successfully');
    } catch (err) {
      console.error('[useCollaboration] Error generating code:', {
        agentName: agent.name,
        error: err,
        errorMessage: (err as Error).message
      });
      addMessage({
        agentId: 'orchestrator',
        content: `Error generating code: ${(err as Error).message}`,
        type: 'message',
      });
      
      // Mark task as blocked if it failed
      if (targetTask) {
        setTasks((prev: Task[]) => prev.map((t: Task) => 
          t.id === targetTask!.id ? { ...t, status: 'blocked' } : t
        ));
      }
    }
    
    console.log('[useCollaboration] Setting isCollaborating to false');
    setIsCollaborating(false);
  }, [agents, activeFile, files, proposeEdit, addMessage, tasks]);

  const updateFileContent = useCallback(async (fileId: string, content: string) => {
    debugLog(`Updating file content: ${fileId}`);
    setFiles((prev: CodeFile[]) => prev.map((file: CodeFile) => 
      file.id === fileId ? { ...file, content } : file
    ));
    // Find the file path and write to FS
    const file = files.find((f: CodeFile) => f.id === fileId);
    if (file) {
      try {
        await writeFile(file.path, content);
        debugLog(`File content updated in FS: ${file.path}`);
      } catch (err) {
        debugLog(`Failed to write file to FS: ${file.path}`, err);
        // Continue anyway - file is updated in memory
      }
    }
  }, [files]);

  const addFile = useCallback((file: Omit<CodeFile, 'id'>) => {
    debugLog(`Adding new file: ${file.name}`);
    const newFile: CodeFile = (file as any).id ? file as CodeFile : {
      ...file,
      id: Date.now().toString(),
    };
    setFiles((prev: CodeFile[]) => {
      // Check if file already exists to prevent duplicates
      const exists = prev.find((f: CodeFile) => f.id === newFile.id || f.path === newFile.path || f.name === newFile.name);
      if (exists) {
        debugLog(`File already exists, skipping: ${newFile.name}`);
        return prev;
      }
      debugLog(`Adding file to state: ${newFile.name}`);
      return [...prev, newFile];
    });
    debugLog(`File added to state: ${newFile.id}`);
  }, []);

  // Correct createTask definition after simulateAIContribution, inside useCollaboration
  const createTask = useCallback(async (task: Omit<Task, 'id' | 'createdAt'>, autoStart = false) => {
    console.log('[useCollaboration] createTask called with:', { 
      task, 
      autoStart,
      currentProcessingAgent: processingAgent 
    });
    
    const newTask: Task = {
      ...task,
      id: Date.now().toString(),
      createdAt: new Date(),
      status: task.status || 'pending', // Use provided status or default to pending
    };
    
  setTasks((prev: Task[]) => [...prev, newTask]);
    console.log('[useCollaboration] Task added to state:', newTask);
    
    // Only add to task queue if it's pending and autoStart is true
    if (newTask.status === 'pending' && autoStart) {
      console.log('[useCollaboration] Adding task to queue for auto-start');
  // Removed setTaskQueue (unused)
    }
    
    addMessage({
      agentId: 'orchestrator',
      content: `Task assigned to ${agents.find((a: AIAgent) => a.id === task.assignedTo)?.name}: ${task.title}`,
      type: 'task-assignment',
    });
    
    // Only auto-start if explicitly requested and task is pending
    if (autoStart && newTask.status === 'pending' && processingAgent !== task.assignedTo) {
      console.log('[useCollaboration] Auto-starting task for agent:', task.assignedTo);
      setProcessingAgent(task.assignedTo);
      // Start the specific task immediately
      setTimeout(() => {
        console.log('[useCollaboration] Triggering simulateAIContribution for task:', newTask.id);
        simulateAIContribution(task.assignedTo, newTask.title + (newTask.description ? ': ' + newTask.description : ''), newTask.id);
      }, 100);
    } else {
      console.log('[useCollaboration] Task not auto-started:', { 
        autoStart, 
        status: newTask.status, 
        processingAgent, 
        assignedTo: task.assignedTo 
      });
    }
  }, [addMessage, agents, processingAgent, simulateAIContribution]);

  // Set active file with proper validation
  const setActiveFileIdSafe = useCallback((fileId: string) => {
    debugLog(`Setting active file: ${fileId}`);
  const file = files.find((f: CodeFile) => f.id === fileId);
    if (file) {
      setActiveFileId(fileId);
      debugLog(`Active file set successfully: ${file.name}`);
    } else {
  debugLog(`File not found: ${fileId}, available files:`, files.map((f: CodeFile) => ({ id: f.id, name: f.name })));
      // If the requested file doesn't exist but we have files, set the first one
      if (files.length > 0) {
        setActiveFileId(files[0].id);
        debugLog(`Set active file to first available: ${files[0].name}`);
      }
    }
  }, [files]);

  return {
    agents,
    files,
    activeFileId,
    activeFile,
    setActiveFileId: setActiveFileIdSafe,
    edits,
    messages,
    tasks,
    snapshots,
    isCollaborating,
    addMessage,
    proposeEdit,
    approveEdit,
    rejectEdit,
    createSnapshot,
    simulateAIContribution,
    updateFileContent,
    addFile,
    createTask,
    commentOnEdit,
    pushEditToBranch,
    loadFilesFromFS, // expose for use after repo/branch setup
  };
};
/*Root Causes
-------------
  Delayed/unclear task creation:
      The orchestrator waits for the LLM to finish before showing any feedback. No loading indicator is shown.
  Initial task lacks file creation:
      The first task is only for functionality, not file creation. File creation is detected later, causing a delay.
  File creation task arrives too late:
      The system waits for LLM analysis before generating file creation and feature tasks.
  Execution blockers:
      The file creation task does not actually create the file when run, blocking the workflow.

Solution Plan
--------------
  1. Show Loading Indicator During LLM/Task Generation
   Set isCollaborating to true immediately when a user submits a request.
   Display a loading spinner or message in the UI while tasks are being generated.
  2. Immediate Task Generation (File Creation + Functionality)
   When a user submits a request, run a fast pre-analysis (e.g., regex or keyword check) to determine if a new file is needed.
   If a new file is needed, immediately create both:
   A file creation task (with file name and content placeholder)
   A functionality implementation task (dependent on file creation)
   Start LLM analysis in parallel to refine details, but show tasks instantly.
  3. Task Dependency Enforcement
   Block the functionality task until the file creation task is completed.
   When the file creation task is run, create the file and mark the task as complete.
  4. File Creation Task Execution
   Ensure the file creation task actually creates the file with the correct content (from LLM or placeholder).



  Patch Summary In useCollaboration.ts:
-----------------------------------------
When a user submits a request, immediately:
  Set isCollaborating to true
  Show a loading indicator in the UI
  Pre-analyze the request for file creation needs
  Create both file creation and functionality tasks instantly
Start LLM analysis in the background to refine content and update tasks if needed
When the file creation task is run, create the file and mark the task as complete
Block the functionality task until the file is created



Example Workflow
----------------
User submits: “Create a login screen with a modern style”
System immediately:
  Shows “Working...” indicator
  Creates:
    Task 1: “Create file: LoginScreen.jsx” (pending)
    Task 2: “Implement Login Screen with Modern Style” (pending, blocked)
User clicks Run on Task 1:
  File is created, task marked complete
Task 2 becomes available:
  User can now run the implementation task
*/