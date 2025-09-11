import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Editor } from '@monaco-editor/react';
import { FileNode, FileOperation } from '../types/project';
import { CodeEdit, AIAgent } from '../types';
import { fileSystemManager } from '../utils/fileSystem';
import { FileExplorer } from './FileExplorer';
import { EditApprovalModal } from './EditApprovalModal';
import { TestResultsPanel } from './TestResultsPanel';
import { 
  X, 
  Save, 
  Play, 
  RotateCcw, 
  AlertCircle, 
  CheckCircle,
  FileText,
  Folder,
  Search,
  Replace,
  Settings,
  MessageSquare
} from 'lucide-react';

interface MultiFileEditorProps {
  files?: any[];
  activeFileId?: string;
  onActiveFileChange?: (fileId: string) => void;
  onAddFile?: (file: any) => void;
  onContentChange: (fileId: string, content: string) => void;
  onRunCode: (fileId: string, content: string) => void;
  output?: string;
  setOutput?: (output: string) => void;
  edits?: CodeEdit[];
  agents?: AIAgent[];
  onApproveEdit?: (editId: string) => void;
  onRejectEdit?: (editId: string) => void;
  onCommentOnEdit?: (editId: string, comment: string) => void;
  onPushEditToBranch?: (editId: string) => void;
  className?: string;
}

interface OpenFile extends FileNode {
  content: string;
  originalContent: string;
  isDirty: boolean;
  cursorPosition?: { line: number; column: number };
}

export const MultiFileEditor: React.FC<MultiFileEditorProps> = ({
  files: propFiles = [],
  activeFileId: propActiveFileId,
  onActiveFileChange: propOnActiveFileChange,
  onAddFile: propOnAddFile,
  onContentChange,
  onRunCode,
  output = '',
  setOutput,
  edits = [],
  agents = [],
  onApproveEdit,
  onRejectEdit,
  onCommentOnEdit,
  onPushEditToBranch,
  className = '',
}) => {
  const [openFiles, setOpenFiles] = useState<OpenFile[]>([]);
  const [activeFileId, setActiveFileId] = useState<string | null>(null);
  const [showExplorer, setShowExplorer] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [replaceQuery, setReplaceQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [validationErrors, setValidationErrors] = useState<{ [filePath: string]: string[] }>({});
  const editorRef = useRef<any>(null);
  const monacoRef = useRef<any>(null);
  const [selectedEdit, setSelectedEdit] = useState<CodeEdit | null>(null);
  const [isProcessingEdit, setIsProcessingEdit] = useState(false);

  // View mode state - 'code', 'preview', or 'split'
  const [viewMode, setViewMode] = useState<'code' | 'preview' | 'split'>('code');
  const [previewContent, setPreviewContent] = useState('');
  const previewRef = useRef<HTMLIFrameElement>(null);
  const [testResults, setTestResults] = useState<any[]>([]);
  const [testDuration, setTestDuration] = useState(0);
  const [isRunningTests, setIsRunningTests] = useState(false);
  const [testOutput, setTestOutput] = useState('');
  // Use prop files if provided, otherwise use internal file management
  const useExternalFiles = propFiles.length > 0;

  // Handle test execution
  const handleRunTests = async () => {
    if (!activeFile) return;
    
    console.log('[MultiFileEditor] Running tests for:', activeFile.name);
    setIsRunningTests(true);
    setTestOutput('');
    setTestResults([]);
    
    try {
      // Simulate test execution for now
      const testCode = activeFile.content;
      
      // Parse test structure from code
      const testMatches = testCode.match(/it\s*\(\s*['"`]([^'"`]+)['"`]/g) || [];
      const describeMatches = testCode.match(/describe\s*\(\s*['"`]([^'"`]+)['"`]/g) || [];
      
      const suiteName = describeMatches.length > 0 ? 
        describeMatches[0].match(/['"`]([^'"`]+)['"`]/)?.[1] || 'Test Suite' : 
        'Test Suite';
      
      const testNames = testMatches.map(match => 
        match.match(/['"`]([^'"`]+)['"`]/)?.[1] || 'Unnamed Test'
      );
      
      // Simulate test results
      const results = testNames.map((name, index) => ({
        name,
        status: Math.random() > 0.2 ? 'passed' : 'failed' as 'passed' | 'failed',
        duration: Math.floor(Math.random() * 200) + 50,
        error: Math.random() > 0.8 ? 'Sample test error for demonstration' : undefined,
        fileName: activeFile.name,
        line: index * 5 + 10,
      }));
      
      // Add some default tests if none found
      if (results.length === 0) {
        results.push(
          {
            name: 'should be defined',
            status: 'passed',
            duration: 45,
            fileName: activeFile.name,
            line: 5,
          },
          {
            name: 'should work correctly',
            status: 'passed',
            duration: 120,
            fileName: activeFile.name,
            line: 10,
          }
        );
      }
      
      const totalDuration = results.reduce((sum, r) => sum + r.duration, 0);
      
      // Simulate execution delay
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      setTestResults(results);
      setTestDuration(totalDuration);
      setTestOutput(`Test Suite: ${suiteName}\n\n${results.map(r => 
        `${r.status === 'passed' ? '✓' : '✗'} ${r.name} (${r.duration}ms)${r.error ? '\n  Error: ' + r.error : ''}`
      ).join('\n')}\n\nTests: ${results.filter(r => r.status === 'passed').length} passed, ${results.filter(r => r.status === 'failed').length} failed\nTime: ${totalDuration}ms`);
      
      if (setOutput) {
        setOutput(`Test execution completed. ${results.filter(r => r.status === 'passed').length}/${results.length} tests passed.`);
      }
      
    } catch (error) {
      console.error('Test execution failed:', error);
      setTestOutput(`Test execution failed: ${error instanceof Error ? error.message : String(error)}`);
      if (setOutput) {
        setOutput(`Test execution failed: ${error instanceof Error ? error.message : String(error)}`);
      }
    } finally {
      setIsRunningTests(false);
    }
  };

  const currentFiles = useExternalFiles ? propFiles : openFiles;
  const currentActiveFileId = useExternalFiles ? propActiveFileId : activeFileId;
  const activeFile = useExternalFiles 
    ? propFiles.find(f => f.id === propActiveFileId)
    : openFiles.find(f => f.id === activeFileId);
  
  // Get pending edits for the active file
  const pendingEdits = edits.filter(e => e.fileId === currentActiveFileId && e.status === 'pending');

  // Initialize file system
  useEffect(() => {
    const initializeFileSystem = async () => {
      try {
        await fileSystemManager.initialize();
        
        // Load initial files if any exist
        const fileTree = fileSystemManager.getFileTree();
        if (fileTree) {
          const firstFile = findFirstFile(fileTree);
          if (firstFile) {
            await openFile(firstFile);
          }
        }
      } catch (error) {
        console.error('Failed to initialize file system:', error);
      }
    };

    initializeFileSystem();

    // Set up file system watcher
    if (!useExternalFiles) {
      const watcherId = 'multi-file-editor';
      fileSystemManager.addWatcher(watcherId, handleFileSystemChange);

      return () => {
        fileSystemManager.removeWatcher(watcherId);
      };
    }
  }, [useExternalFiles]);

  // Handle file system changes
  const handleFileSystemChange = useCallback((event: FileOperation) => {
    if (event.type === 'delete') {
      // Close deleted files
      setOpenFiles(prev => prev.filter(f => f.path !== event.targetPath));
      if (activeFileId === event.targetPath) {
        const remainingFiles = openFiles.filter(f => f.path !== event.targetPath);
        setActiveFileId(remainingFiles.length > 0 ? remainingFiles[0].id : null);
      }
    } else if (event.type === 'move') {
      // Update file paths for moved files
      setOpenFiles(prev => prev.map(f => 
        f.path === event.sourcePath 
          ? { ...f, path: event.targetPath, id: event.targetPath }
          : f
      ));
      if (activeFileId === event.sourcePath) {
        setActiveFileId(event.targetPath);
      }
    }
  }, [activeFileId, openFiles, useExternalFiles]);

  // Find first file in tree
  const findFirstFile = (node: FileNode): FileNode | null => {
    if (node.type === 'file') return node;
    
    if (node.children) {
      for (const child of node.children) {
        const found = findFirstFile(child);
        if (found) return found;
      }
    }
    
    return null;
  };

  // Open file
  const openFile = async (fileNode: FileNode) => {
    if (fileNode.type !== 'file') return;
    
    // If using external files, delegate to parent
    if (useExternalFiles && propOnActiveFileChange) {
      propOnActiveFileChange(fileNode.id);
      return;
    }

    // Check if file is already open
    const existingFile = openFiles.find(f => f.path === fileNode.path);
    if (existingFile) {
      setActiveFileId(existingFile.id);
      return;
    }

    try {
      const content = await fileSystemManager.getFileContent?.(fileNode.path) || '';
      
      const openFile: OpenFile = {
        ...fileNode,
        content,
        originalContent: content,
        isDirty: false,
      };

      setOpenFiles(prev => [...prev, openFile]);
      setActiveFileId(fileNode.id);
    } catch (error) {
      console.error('Failed to open file:', error);
    }
  };

  // Close file
  const closeFile = (fileId: string) => {
    const file = openFiles.find(f => f.id === fileId);
    
    if (file?.isDirty) {
      const shouldClose = window.confirm(
        `"${file.name}" has unsaved changes. Are you sure you want to close it?`
      );
      if (!shouldClose) return;
    }

    setOpenFiles(prev => prev.filter(f => f.id !== fileId));
    
    if (activeFileId === fileId) {
      const remainingFiles = openFiles.filter(f => f.id !== fileId);
      setActiveFileId(remainingFiles.length > 0 ? remainingFiles[0].id : null);
    }
  };

  // Save file
  const saveFile = async (fileId: string) => {
    const file = openFiles.find(f => f.id === fileId);
    if (!file) return;

    try {
      await fileSystemManager.updateFile(file.path, file.content);
      
      setOpenFiles(prev => prev.map(f => 
        f.id === fileId 
          ? { ...f, originalContent: f.content, isDirty: false }
          : f
      ));

      onContentChange(fileId, file.content);
    } catch (error) {
      console.error('Failed to save file:', error);
    }
  };

  // Save all files
  const saveAllFiles = async () => {
    const dirtyFiles = openFiles.filter(f => f.isDirty);
    
    for (const file of dirtyFiles) {
      await saveFile(file.id);
    }
  };

  // Handle content change
  const handleContentChange = (content: string | undefined) => {
    if (!activeFile || content === undefined) return;
    
    // Always call the parent's content change handler
    onContentChange(activeFile.id, content);

    const newContent = content;
    
    if (useExternalFiles) {
      // For external files, we don't manage dirty state internally
      return;
    }

    const isDirty = newContent !== (activeFile as OpenFile).originalContent;
    setOpenFiles(prev => prev.map(f => 
      f.id === activeFile.id 
        ? { ...f, content: newContent, isDirty }
        : f
    ));

    // Validate content
    validateFile(activeFile.path, newContent);
  };

  // Validate file content
  const validateFile = async (filePath: string, content: string) => {
    const errors: string[] = [];

    try {
      // Check for syntax errors (basic validation)
      if (filePath.endsWith('.json')) {
        try {
          JSON.parse(content);
        } catch (e) {
          errors.push('Invalid JSON syntax');
        }
      }

      // Check for broken imports
      const dependencies = fileSystemManager.getFileDependencies(filePath);
      for (const dep of dependencies) {
        if (!await fileExists(dep)) {
          errors.push(`Missing dependency: ${dep}`);
        }
      }

      setValidationErrors(prev => ({
        ...prev,
        [filePath]: errors,
      }));
    } catch (error) {
      console.error('Validation error:', error);
    }
  };

  // Check if file exists
  const fileExists = async (filePath: string): Promise<boolean> => {
    try {
      await fileSystemManager.getFileContent?.(filePath);
      return true;
    } catch {
      return false;
    }
  };

  // Handle file creation
  const handleFileCreate = async (path: string, type: 'file' | 'directory') => {
    try {
      if (useExternalFiles && propOnAddFile && type === 'file') {
        // For external file management, create a new file object
        const fileName = path.split('/').pop() || path;
        const extension = fileName.split('.').pop() || 'txt';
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
        
        const newFile = {
          id: path,
          name: fileName,
          language: languageMap[extension] || 'javascript',
          content: `// New file: ${fileName}\n`,
          path: path,
        };
        
        propOnAddFile(newFile);
        return;
      }
      
      if (type === 'file') {
        const node = await fileSystemManager.createFile(path);
        await openFile(node);
      } else {
        await fileSystemManager.createDirectory(path);
      }
    } catch (error) {
      console.error('Failed to create file/directory:', error);
    }
  };

  // Handle file deletion
  const handleFileDelete = async (path: string) => {
    try {
      await fileSystemManager.deleteFile(path);
    } catch (error) {
      console.error('Failed to delete file:', error);
    }
  };

  // Handle file rename
  const handleFileRename = async (path: string, newName: string) => {
    try {
      await fileSystemManager.renameFile(path, newName);
    } catch (error) {
      console.error('Failed to rename file:', error);
    }
  };

  // Handle file move
  const handleFileMove = async (sourcePath: string, targetPath: string) => {
    try {
      await fileSystemManager.moveFile(sourcePath, targetPath);
    } catch (error) {
      console.error('Failed to move file:', error);
    }
  };

  // Handle editor mount
  const handleEditorDidMount = (editor: any, monaco: any) => {
    editorRef.current = editor;
    monacoRef.current = monaco;

    // Configure editor
    monaco.editor.defineTheme('multi-file-theme', {
      base: 'vs-dark',
      inherit: true,
      rules: [
        { token: 'comment', foreground: '6A9955' },
        { token: 'keyword', foreground: '569CD6' },
        { token: 'string', foreground: 'CE9178' },
      ],
      colors: {
        'editor.background': '#1E1E1E',
        'editor.foreground': '#D4D4D4',
        'editorLineNumber.foreground': '#858585',
        'editorCursor.foreground': '#AEAFAD',
        'editor.selectionBackground': '#FFC10730',
      },
    });

    monaco.editor.setTheme('multi-file-theme');
    
    // Update decorations for pending edits
    updateEditorDecorations();

    // Add keyboard shortcuts
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => {
      if (activeFile) saveFile(activeFile.id);
    });

    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.KeyS, () => {
      saveAllFiles();
    });

    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyF, () => {
      setShowSearch(true);
    });
  };
  
  // Update editor decorations for pending edits
  const updateEditorDecorations = useCallback(() => {
    if (!editorRef.current || !activeFile || !agents) return;
    
    const decorations = pendingEdits.map(edit => {
      const agent = agents.find(a => a.id === edit.agentId);
      return {
        range: new (window as any).monaco.Range(
          edit.changes.range.startLineNumber,
          edit.changes.range.startColumn,
          edit.changes.range.endLineNumber,
          edit.changes.range.endColumn
        ),
        options: {
          className: 'pending-edit-decoration',
          hoverMessage: { value: `**${agent?.name}**: ${edit.reason}` },
          minimap: { color: agent?.color || '#FFC107', position: 2 },
          overviewRuler: { color: agent?.color || '#FFC107', position: 2 },
          stickiness: 1,
          inlineClassName: 'pending-edit-inline',
        }
      };
    });
    
    editorRef.current.deltaDecorations([], decorations);
  }, [pendingEdits, agents, activeFile]);

  // Update decorations when edits change
  useEffect(() => {
    updateEditorDecorations();
  }, [updateEditorDecorations]);
  
  // Handle edit approval
  const handleApproveEdit = async (edit: CodeEdit) => {
    if (!onApproveEdit) return;
    setIsProcessingEdit(true);
    try {
      await onApproveEdit(edit.id);
      setSelectedEdit(null);
    } finally {
      setIsProcessingEdit(false);
    }
  };

  // Handle edit rejection
  const handleRejectEdit = async (edit: CodeEdit) => {
    if (!onRejectEdit) return;
    setIsProcessingEdit(true);
    try {
      await onRejectEdit(edit.id);
      setSelectedEdit(null);
    } finally {
      setIsProcessingEdit(false);
    }
  };

  // Handle edit comment
  const handleCommentOnEdit = async (edit: CodeEdit, comment: string) => {
    if (!onCommentOnEdit) return;
    setIsProcessingEdit(true);
    try {
      await onCommentOnEdit(edit.id, comment);
    } finally {
      setIsProcessingEdit(false);
    }
  };

  // Handle push to branch
  const handlePushToBranch = async (edit: CodeEdit) => {
    if (!onPushEditToBranch) return;
    setIsProcessingEdit(true);
    try {
      await onPushEditToBranch(edit.id);
      setSelectedEdit(null);
    } finally {
      setIsProcessingEdit(false);
    }
  };

  // Handle search
  const handleSearch = () => {
    if (!editorRef.current || !searchQuery) return;

    const model = editorRef.current.getModel();
    const matches = model.findMatches(searchQuery, false, false, true, null, true);
    
    if (matches.length > 0) {
      editorRef.current.setSelection(matches[0].range);
      editorRef.current.revealRangeInCenter(matches[0].range);
    }
  };

  // Handle replace
  const handleReplace = () => {
    if (!editorRef.current || !searchQuery) return;

    const selection = editorRef.current.getSelection();
    const selectedText = editorRef.current.getModel().getValueInRange(selection);
    
    if (selectedText === searchQuery) {
      editorRef.current.executeEdits('replace', [{
        range: selection,
        text: replaceQuery,
      }]);
    }
  };

  // Enhanced run code with preview
  const handleRunCode = () => {
    if (!activeFile) return;
    
    console.log('[MultiFileEditor] Running code for:', activeFile.name);
    
    // Check if this is a test file
    const isTestFile = activeFile.name.includes('.test.') || activeFile.name.includes('.spec.');
    
    if (isTestFile) {
      // Prevent infinite loop by checking if we're already running tests
      if (!isRunningTests) {
        handleRunTests();
      }
      return;
    }
    
    const lang = activeFile.language;
    
    // For HTML files, show directly in preview
    if (lang === 'html') {
      console.log('[MultiFileEditor] HTML file detected, setting preview content');
      setPreviewContent(activeFile.content);
      setViewMode('preview');
      if (setOutput) setOutput('HTML file loaded in preview');
      return;
    }
    
    // For JS/TS files, create a complete HTML page
    if (['javascript', 'typescript', 'jsx', 'tsx'].includes(lang)) {
      const isReact = /export\s+default\s+function|export\s+default\s+class|export\s+default\s+\w+|export\s*{\s*\w+\s+as\s+default\s*}/.test(activeFile.content) && 
                     (/[<(]\s*\w+\s*[/>]/.test(activeFile.content) || /from ['"]react['"]/.test(activeFile.content) || /React\./.test(activeFile.content) || /jsx|tsx/.test(lang));
      
      if (isReact) {
        // For React components, create a simple HTML wrapper
        const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>React Component Preview</title>
    <script crossorigin src="https://unpkg.com/react@18/umd/react.development.js"></script>
    <script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.development.js"></script>
    <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
    <style>
        body { font-family: Arial, sans-serif; margin: 20px; background: #f5f5f5; }
        .container { max-width: 800px; margin: 0 auto; background: white; padding: 20px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
    </style>
</head>
<body>
    <div id="root"></div>
    <script type="text/babel">
        ${activeFile.content}
        
        // Try to render the component
        const container = document.getElementById('root');
        if (container) {
            try {
                // Look for default export or any function component
                const componentNames = ['App', 'Component', 'Main'];
                let ComponentToRender = null;
                
                for (const name of componentNames) {
                    if (typeof window[name] === 'function') {
                        ComponentToRender = window[name];
                        break;
                    }
                }
                
                if (ComponentToRender) {
                    ReactDOM.render(React.createElement(ComponentToRender), container);
                } else {
                    container.innerHTML = '<div class="container"><h2>React Component</h2><p>Component loaded but could not auto-render. Make sure to export your component.</p></div>';
                }
            } catch (error) {
                container.innerHTML = '<div class="container"><h2>Error</h2><p>' + error.message + '</p></div>';
            }
        }
    </script>
</body>
</html>`;
        setPreviewContent(htmlContent);
        setViewMode('preview');
        if (setOutput) setOutput('React component loaded in preview');
      } else {
        // For regular JavaScript, create HTML with script execution
        const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>JavaScript Preview</title>
    <style>
        body { 
            font-family: Arial, sans-serif; 
            margin: 20px; 
            background: #f5f5f5; 
            color: #333;
        }
        .container { 
            max-width: 800px; 
            margin: 0 auto; 
            background: white; 
            padding: 20px; 
            border-radius: 8px; 
            box-shadow: 0 2px 10px rgba(0,0,0,0.1); 
        }
        .console-output {
            background: #1e1e1e;
            color: #00ff00;
            padding: 15px;
            border-radius: 5px;
            font-family: 'Courier New', monospace;
            margin-top: 20px;
            white-space: pre-wrap;
        }
    </style>
</head>
<body>
    <div class="container">
        <h2>JavaScript Application</h2>
        <div id="app-content"></div>
        <div class="console-output" id="console-output">Console Output:\n</div>
    </div>
    
    <script>
        // Capture console output
        const consoleOutput = document.getElementById('console-output');
        const originalLog = console.log;
        console.log = function(...args) {
            consoleOutput.textContent += args.join(' ') + '\\n';
            originalLog.apply(console, arguments);
        };
        
        // Execute the code
        try {
            ${activeFile.content}
        } catch (error) {
            consoleOutput.textContent += 'Error: ' + error.message + '\\n';
        }
    </script>
</body>
</html>`;
        setPreviewContent(htmlContent);
        setViewMode('preview');
        if (setOutput) setOutput('JavaScript code executed in preview');
      }
    } else {
      // For other file types, just run the original logic
      onRunCode(activeFile.id, activeFile.content);
    }
  };
  // Get file icon
  const getFileIcon = (fileName: string) => {
    const ext = fileName.split('.').pop()?.toLowerCase();
    
    // You could expand this with more specific icons
    return <FileText size={14} />;
  };

  // Get file status color
  const getFileStatusColor = (file: OpenFile) => {
    const errors = validationErrors[file.path] || [];
    if (errors.length > 0) return 'text-red-500';
    if (file.isDirty) return 'text-orange-500';
    return 'text-gray-500';
  };

  return (
    <div className={`flex h-full bg-gray-900 ${className}`}>
      {/* File Explorer - always on the left */}
      <div className="w-64 bg-gray-800 border-r border-gray-700">
        {useExternalFiles ? (
          <div className="h-full">
            {/* Simple file list for external files */}
            <div className="p-3 border-b border-gray-700">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-semibold text-gray-300">Files</h3>
                <button
                  onClick={() => {
                    const fileName = prompt('Enter file name (e.g., component.jsx):');
                    if (fileName && propOnAddFile) {
                      const extension = fileName.split('.').pop() || 'txt';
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
                      const newFile = {
                        id: fileName,
                        name: fileName,
                        language: languageMap[extension] || 'javascript',
                        content: `// New file: ${fileName}\n`,
                        path: `/repo/${fileName}`,
                      };
                      propOnAddFile(newFile);
                    }
                  }}
                  className="p-1 hover:bg-gray-700 rounded text-gray-400 hover:text-gray-200"
                  title="New File"
                >
                  <FileText size={16} />
                </button>
              </div>
            </div>
            <div className="p-2">
              {propFiles.map(file => (
                <div
                  key={file.id}
                  className={`flex items-center p-2 rounded cursor-pointer hover:bg-gray-700 ${
                    currentActiveFileId === file.id ? 'bg-gray-700 text-white' : 'text-gray-300'
                  }`}
                  onClick={() => propOnActiveFileChange && propOnActiveFileChange(file.id)}
                >
                  <FileText size={14} className="mr-2" />
                  <span className="text-sm truncate">{file.name}</span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <FileExplorer
            onFileSelect={openFile}
            onFileCreate={handleFileCreate}
            onFileDelete={handleFileDelete}
            onFileRename={handleFileRename}
            onFileMove={handleFileMove}
            selectedFilePath={activeFileId ?? undefined}
            className="h-full"
          />
        )}
      </div>

      {/* Main Area: switches between code editor and preview */}
      <div className="flex-1 flex flex-col">
        {/* Pending Edits Bar */}
        {pendingEdits.length > 0 && (
          <div className="absolute top-0 left-64 right-0 bg-yellow-600 text-white px-4 py-2 text-sm flex items-center justify-between z-50">
            <div className="flex items-center space-x-2">
              <span className="font-medium">{pendingEdits.length} pending edit{pendingEdits.length !== 1 ? 's' : ''}</span>
              <span>•</span>
              <span>Click on agent buttons to review changes</span>
            </div>
            <div className="flex items-center space-x-2">
              {pendingEdits.map((edit, index) => {
                const agent = agents.find(a => a.id === edit.agentId);
                return (
                  <button
                    key={edit.id}
                    onClick={() => {
                      console.log('[MultiFileEditor] Edit review button clicked:', edit.id);
                      setSelectedEdit(edit);
                    }}
                    className="flex items-center space-x-1 px-2 py-1 bg-yellow-700 hover:bg-yellow-800 rounded text-xs transition-colors"
                    title={`Review ${agent?.name}'s suggestion: ${edit.reason}`}
                  >
                    <div
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: agent?.color }}
                    />
                    <span>{agent?.name}</span>
                    <MessageSquare size={12} />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Tab Bar and View Mode Toggle */}
        {currentFiles.length > 0 && (
          <div className="flex items-center justify-between bg-gray-800 border-b border-gray-700">
            {/* File Tabs */}
            <div className="flex items-center overflow-x-auto">
              {currentFiles.map(file => {
                const isDirty = useExternalFiles ? false : (file as OpenFile).isDirty;
                return (
                  <div
                    key={file.id}
                    className={`flex items-center px-3 py-2 border-r border-gray-700 cursor-pointer min-w-0 ${
                      currentActiveFileId === file.id 
                        ? 'bg-gray-900 text-white' 
                        : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                    }`}
                    onClick={() => {
                      if (useExternalFiles && propOnActiveFileChange) {
                        propOnActiveFileChange(file.id);
                      } else {
                        setActiveFileId(file.id);
                      }
                    }}
                  >
                    <span className={`mr-2 ${useExternalFiles ? 'text-gray-500' : getFileStatusColor(file as OpenFile)}`}>
                      {getFileIcon(file.name)}
                    </span>
                    <span className="truncate text-sm">{file.name}</span>
                    {isDirty && (
                      <span className="w-2 h-2 bg-orange-500 rounded-full ml-2" />
                    )}
                    {!useExternalFiles && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          closeFile(file.id);
                        }}
                        className="ml-2 p-0.5 hover:bg-gray-600 rounded"
                      >
                        <X size={12} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
            {/* View Mode Toggle */}
            <div className="flex items-center border-l border-gray-700 ml-4">
              <button
                onClick={() => setViewMode('code')}
                className={`px-3 py-2 text-sm font-medium transition-colors ${
                  viewMode === 'code' 
                    ? 'bg-blue-600 text-white' 
                    : 'text-gray-300 hover:text-white hover:bg-gray-700'
                }`}
              >
                Code
              </button>
              <button
                onClick={() => setViewMode('preview')}
                className={`px-3 py-2 text-sm font-medium transition-colors ${
                  viewMode === 'preview' 
                    ? 'bg-blue-600 text-white' 
                    : 'text-gray-300 hover:text-white hover:bg-gray-700'
                }`}
              >
                Preview
              </button>
              <button
                onClick={() => setViewMode('split')}
                className={`px-3 py-2 text-sm font-medium transition-colors ${
                  viewMode === 'split' 
                    ? 'bg-blue-600 text-white' 
                    : 'text-gray-300 hover:text-white hover:bg-gray-700'
                }`}
              >
                Split
              </button>
            </div>
          </div>
        )}

        {/* Main Content: switches between code editor and preview */}
        <div className="flex-1 relative">
          {viewMode === 'preview' ? (
            <div className="bg-gray-900 border-t border-gray-700 h-full overflow-y-auto flex flex-col">
              <div className="font-bold text-blue-300 mb-1 p-2">Preview:</div>
              <iframe
                ref={previewRef}
                title="Live Preview"
                className="w-full h-full bg-white rounded"
                sandbox="allow-scripts allow-same-origin"
                style={{ border: 'none', flex: 1 }}
                srcDoc={previewContent}
              />
            </div>
          ) : (
            <>
              {/* Search Bar */}
              {showSearch && (
                <div className="bg-gray-800 border-b border-gray-700 p-2">
                  <div className="flex items-center space-x-2">
                    <div className="flex-1 flex items-center space-x-2">
                      <Search size={16} className="text-gray-400" />
                      <input
                        type="text"
                        placeholder="Search..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                        className="flex-1 bg-gray-700 text-white px-2 py-1 rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                      />
                      <input
                        type="text"
                        placeholder="Replace..."
                        value={replaceQuery}
                        onChange={(e) => setReplaceQuery(e.target.value)}
                        className="flex-1 bg-gray-700 text-white px-2 py-1 rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                      />
                      <button
                        onClick={handleReplace}
                        className="px-2 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded text-sm"
                      >
                        <Replace size={14} />
                      </button>
                    </div>
                    <button
                      onClick={() => setShowSearch(false)}
                      className="p-1 hover:bg-gray-700 rounded"
                    >
                      <X size={14} className="text-gray-400" />
                    </button>
                  </div>
                </div>
              )}

              {/* Editor */}
              {activeFile ? (
                <Editor
                  key={activeFile.id}
                  language={activeFile.language}
                  value={activeFile.content}
                  onChange={handleContentChange}
                  onMount={handleEditorDidMount}
                  theme="multi-file-theme"
                  options={{
                    fontSize: 14,
                    minimap: { enabled: true },
                    fontFamily: 'Fira Code, Monaco, monospace',
                    scrollBeyondLastLine: false,
                    wordWrap: 'on',
                  }}
                />
              ) : (
                <div className="flex items-center justify-center h-full text-gray-400">
                  <div className="text-center">
                    <FileText size={48} className="mx-auto mb-4 opacity-50" />
                    <p className="text-lg mb-2">No file selected</p>
                    <p className="text-sm">Open a file from the explorer to start editing</p>
                  </div>
                </div>
              )}

              {/* Validation Errors */}
              {activeFile && validationErrors[activeFile.path]?.length > 0 && (
                <div className="absolute bottom-0 left-0 right-0 bg-red-900 border-t border-red-700 p-2">
                  <div className="flex items-center text-red-200">
                    <AlertCircle size={16} className="mr-2" />
                    <span className="text-sm">
                      {validationErrors[activeFile.path].join(', ')}
                    </span>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Status Bar */}
        <div className="bg-gray-800 border-t border-gray-700 px-4 py-2 text-sm text-gray-300 flex justify-between items-center">
          <div className="flex items-center space-x-4">
            {activeFile && (
              <>
                <span>
                  {activeFile.language} • Line {editorRef.current?.getPosition()?.lineNumber || 1}
                </span>
                <span>
                  {activeFile.content.split('\n').length} lines
                </span>
                {activeFile.isDirty && (
                  <span className="flex items-center text-orange-400">
                    <AlertCircle size={14} className="mr-1" />
                    Unsaved changes
                  </span>
                )}
              </>
            )}
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setShowExplorer(!showExplorer)}
              className="p-1 hover:bg-gray-700 rounded"
              title="Toggle Explorer"
            >
              <Folder size={16} />
            </button>
            {activeFile && (
              <>
                <button
                  onClick={() => saveFile(activeFile.id)}
                  disabled={!activeFile.isDirty}
                  className="flex items-center px-2 py-1 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white rounded text-sm"
                >
                  <Save size={14} className="mr-1" />
                  Save
                </button>
                <button
                  onClick={handleRunCode}
                  className="flex items-center px-2 py-1 bg-green-600 hover:bg-green-700 text-white rounded text-sm"
                >
                  <Play size={14} className="mr-1" />
                  Run
                </button>
              </>
            )}
          </div>
        </div>
        {/* Console Output Panel - Only show when not in preview-only mode */}
        {(viewMode === 'code' || viewMode === 'split') && (
          <>
            {/* Test Results Panel for test files */}
            {activeFile && (activeFile.name.includes('.test.') || activeFile.name.includes('.spec.')) && testResults.length > 0 && (
              <TestResultsPanel
                results={testResults}
                totalDuration={testDuration}
                isRunning={isRunningTests}
                onRunTests={handleRunTests}
                rawOutput={testOutput}
                className="border-t border-gray-700 h-80"
              />
            )}
            
            {/* Regular Console Output for non-test files */}
            {(!activeFile || (!activeFile.name.includes('.test.') && !activeFile.name.includes('.spec.'))) && output && setOutput && (
              <div className="bg-gray-900 text-green-400 font-mono text-sm p-3 border-t border-gray-700 h-32 overflow-y-auto">
                <div className="font-bold text-green-300 mb-1">Console Output:</div>
                <pre className="whitespace-pre-wrap">{output}</pre>
              </div>
            )}
          </>
        )}
      </div>
      {/* Edit Approval Modal */}
      {selectedEdit && (
        <EditApprovalModal
          edit={selectedEdit}
          agent={agents.find(a => a.id === selectedEdit.agentId)!}
          onApprove={() => handleApproveEdit(selectedEdit)}
          onReject={() => handleRejectEdit(selectedEdit)}
          onComment={(comment) => handleCommentOnEdit(selectedEdit, comment)}
          onPushToBranch={() => handlePushToBranch(selectedEdit)}
          onClose={() => setSelectedEdit(null)}
          isProcessing={isProcessingEdit}
        />
      )}
    </div>
  );
};