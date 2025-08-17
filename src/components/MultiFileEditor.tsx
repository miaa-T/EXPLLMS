import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Editor } from '@monaco-editor/react';
import { FileNode, FileOperation } from '../types/project';
import { fileSystemManager } from '../utils/fileSystem';
import { FileExplorer } from './FileExplorer';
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
  Settings
} from 'lucide-react';

interface MultiFileEditorProps {
  onContentChange: (fileId: string, content: string) => void;
  onRunCode: (fileId: string, content: string) => void;
  className?: string;
}

interface OpenFile extends FileNode {
  content: string;
  originalContent: string;
  isDirty: boolean;
  cursorPosition?: { line: number; column: number };
}

export const MultiFileEditor: React.FC<MultiFileEditorProps> = ({
  onContentChange,
  onRunCode,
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

  const activeFile = openFiles.find(f => f.id === activeFileId);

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
    const watcherId = 'multi-file-editor';
    fileSystemManager.addWatcher(watcherId, handleFileSystemChange);

    return () => {
      fileSystemManager.removeWatcher(watcherId);
    };
  }, []);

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
  }, [activeFileId, openFiles]);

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

    const newContent = content;
    const isDirty = newContent !== activeFile.originalContent;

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
      {/* File Explorer */}
      {showExplorer && (
        <div className="w-64 bg-gray-800 border-r border-gray-700">
          <FileExplorer
            onFileSelect={openFile}
            onFileCreate={handleFileCreate}
            onFileDelete={handleFileDelete}
            onFileRename={handleFileRename}
            onFileMove={handleFileMove}
            selectedFilePath={activeFileId}
            className="h-full"
          />
        </div>
      )}

      {/* Main Editor Area */}
      <div className="flex-1 flex flex-col">
        {/* Tab Bar */}
        {openFiles.length > 0 && (
          <div className="flex items-center bg-gray-800 border-b border-gray-700 overflow-x-auto">
            {openFiles.map(file => (
              <div
                key={file.id}
                className={`flex items-center px-3 py-2 border-r border-gray-700 cursor-pointer min-w-0 ${
                  activeFileId === file.id 
                    ? 'bg-gray-900 text-white' 
                    : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                }`}
                onClick={() => setActiveFileId(file.id)}
              >
                <span className={`mr-2 ${getFileStatusColor(file)}`}>
                  {getFileIcon(file.name)}
                </span>
                <span className="truncate text-sm">{file.name}</span>
                {file.isDirty && (
                  <span className="w-2 h-2 bg-orange-500 rounded-full ml-2" />
                )}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    closeFile(file.id);
                  }}
                  className="ml-2 p-0.5 hover:bg-gray-600 rounded"
                >
                  <X size={12} />
                </button>
              </div>
            ))}
          </div>
        )}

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
        <div className="flex-1 relative">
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
                smoothScrolling: true,
                lineNumbers: 'on',
                folding: true,
                bracketMatching: 'always',
                autoIndent: 'full',
                formatOnPaste: true,
                formatOnType: true,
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
                  onClick={() => onRunCode(activeFile.id, activeFile.content)}
                  className="flex items-center px-2 py-1 bg-green-600 hover:bg-green-700 text-white rounded text-sm"
                >
                  <Play size={14} className="mr-1" />
                  Run
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};