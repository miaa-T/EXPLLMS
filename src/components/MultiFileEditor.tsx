import React, { useState, useRef, useEffect } from 'react';
import { Editor } from '@monaco-editor/react';
import { CodeFile, CodeEdit, AIAgent } from '../types';
import { Play, Save, Plus, X, Eye, Code, RotateCcw } from 'lucide-react';
import { EditApprovalModal } from './EditApprovalModal';
import { TestResultsPanel } from './TestResultsPanel';

// Debug logging utility
function debugLog(message: string, data?: any) {
  console.log(`[MultiFileEditor Debug] ${message}`, data || '');
}

interface MultiFileEditorProps {
  files: CodeFile[];
  activeFileId: string | null;
  onActiveFileChange: (fileId: string) => void;
  onContentChange: (fileId: string, content: string) => void;
  onAddFile: (file: Omit<CodeFile, 'id'>) => void;
  edits: CodeEdit[];
  agents: AIAgent[];
  onApproveEdit: (editId: string) => void;
  onRejectEdit: (editId: string) => void;
  onCommentOnEdit: (editId: string, comment: string) => void;
  onPushEditToBranch: (editId: string) => void;
  output: string;
  setOutput: (output: string) => void;
  onRunCode: () => void;
}

type ViewMode = 'code' | 'preview' | 'split';

export const MultiFileEditor: React.FC<MultiFileEditorProps> = ({
  files,
  activeFileId,
  onActiveFileChange,
  onContentChange,
  onAddFile,
  edits,
  agents,
  onApproveEdit,
  onRejectEdit,
  onCommentOnEdit,
  onPushEditToBranch,
  output,
  setOutput,
  onRunCode,
}) => {
  const [viewMode, setViewMode] = useState<ViewMode>('code');
  const [previewContent, setPreviewContent] = useState<string>('');
  const [selectedEdit, setSelectedEdit] = useState<CodeEdit | null>(null);
  const [isProcessingEdit, setIsProcessingEdit] = useState(false);
  const [testResults, setTestResults] = useState<any[]>([]);
  const [isRunningTests, setIsRunningTests] = useState(false);
  
  const editorRef = useRef<any>(null);
  const previewRef = useRef<HTMLIFrameElement>(null);

  const activeFile = files.find(f => f.id === activeFileId);
  const pendingEdits = edits.filter(e => e.fileId === activeFileId && e.status === 'pending');

  // Handle editor mount
  const handleEditorDidMount = (editor: any, monaco: any) => {
    editorRef.current = editor;
    debugLog('Monaco editor mounted');
    
    // Configure theme
    monaco.editor.defineTheme('collaboration-theme', {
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
      },
    });
    
    monaco.editor.setTheme('collaboration-theme');
  };

  // Handle code execution
  const handleRunCode = async () => {
    if (!activeFile) {
      setOutput('No file selected');
      return;
    }

    debugLog(`Running code for: ${activeFile.name}`);
    const lang = activeFile.language;
    
    // Handle JavaScript/TypeScript/JSX/TSX files
    if (["javascript", "typescript", "jsx", "tsx"].includes(lang)) {
      try {
        let code = activeFile.content;
        
        // Check if this is React code
        const hasReactImport = /import.*from\s+['"]react['"]/.test(code);
        const hasJSXElements = /<\w+/.test(code);
        const hasReactHooks = /useState|useEffect|useCallback|useMemo/.test(code);
        const hasReactNative = /from\s+['"]react-native['"]/.test(code);
        const isReact = hasReactImport || hasJSXElements || hasReactHooks || hasReactNative;
        
        if (isReact) {
          setOutput('Rendering React component...');
          debugLog('Detected React code, starting rendering process');
          
          // Check if required libraries are available
          const Babel = (window as any).Babel;
          const React = (window as any).React;
          const ReactDOM = (window as any).ReactDOM;
          
          if (!Babel || !React || !ReactDOM) {
            debugLog('Missing required libraries:', { Babel: !!Babel, React: !!React, ReactDOM: !!ReactDOM });
            setOutput('Required libraries not loaded. Please refresh the page.');
            return;
          }
          
          debugLog('All required libraries available, creating iframe content');
          
          // Create iframe with React environment and execute code directly
          const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; margin: 20px; background: #f5f5f5; }
    .container { max-width: 800px; margin: 0 auto; background: white; padding: 20px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
    .error { background: #fee; border: 1px solid #fcc; padding: 15px; border-radius: 5px; color: #c33; margin: 10px 0; }
  </style>
</head>
<body>
  <div id="root"></div>
  <script crossorigin src="https://unpkg.com/react@18/umd/react.development.js"></script>
  <script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.development.js"></script>
  <script>
    console.log('Iframe script starting...');
    
    try {
      // Define React Native components for web
      const StyleSheet = { create: (styles) => styles };
      const View = ({ style, children, ...props }) => React.createElement("div", { 
        style: { 
          ...style, 
          display: style?.display || "flex", 
          flexDirection: style?.flexDirection || "column" 
        }, 
        ...props 
      }, children);
      const Text = ({ style, children, ...props }) => React.createElement("span", { style, ...props }, children);
      const TextInput = ({ style, placeholder, value, onChangeText, onSubmitEditing, ...props }) => 
        React.createElement("input", { 
          style: { ...style, padding: "8px", border: "1px solid #ccc", borderRadius: "4px" }, 
          placeholder, 
          value, 
          onChange: (e) => onChangeText && onChangeText(e.target.value), 
          onKeyPress: (e) => e.key === "Enter" && onSubmitEditing && onSubmitEditing(), 
          ...props 
        });
      const TouchableOpacity = ({ style, onPress, children, ...props }) => 
        React.createElement("button", { 
          style: { ...style, background: "transparent", border: "none", cursor: "pointer" }, 
          onClick: onPress, 
          ...props 
        }, children);
      const FlatList = ({ data, renderItem, keyExtractor, style, ...props }) => 
        React.createElement("div", { 
          style: { ...style, display: "flex", flexDirection: "column" }, 
          ...props 
        }, data && data.map((item, index) => 
          React.createElement("div", { 
            key: keyExtractor ? keyExtractor(item) : index 
          }, renderItem({ item, index }))
        ));
      
      // Make React hooks available
      const { useState, useEffect, useCallback, useMemo } = React;
      
      console.log('React Native components defined, React hooks available');
      
      // Clean and execute the code
      let code = ${JSON.stringify(activeFile.content)};
      
      console.log('Original code:', code);
      
      // Remove imports and exports for browser execution
      code = code
        .replace(/import.*from.*['"][^'"]*['"];?\\s*/g, '// Import removed\\n')
        .replace(/export\\s+default\\s+/g, 'window.DefaultComponent = ')
        .replace(/export\\s+const\\s+(\\w+)/g, 'window.$1 = const $1')
        .replace(/export\\s+function\\s+(\\w+)/g, 'window.$1 = function $1')
        .replace(/export\\s*\\{[^}]*\\}/g, '// Named exports removed')
        // Remove TypeScript syntax
        .replace(/:\\s*React\\.FC<[^>]*>/g, '')
        .replace(/:\\s*FC<[^>]*>/g, '')
        .replace(/useState<[^>]*>/g, 'useState')
        .replace(/interface\\s+\\w+\\s*\\{[^}]*\\}/g, '// Interface removed')
        .replace(/type\\s+\\w+\\s*=[^;]+;/g, '// Type removed');
      
      console.log('Executing code:', code);
      
      // Execute the code
      eval(code);
      
      console.log('Code executed, checking for components...');
      
      // Try to render any React component found
      const container = document.getElementById('root');
      if (container) {
        const componentNames = ['TodoScreen', 'TodoList', 'App', 'Component', 'Main', 'DefaultComponent'];
        let ComponentToRender = null;
        
        console.log('Available window properties:', Object.keys(window).filter(k => typeof window[k] === 'function'));
        
        for (const name of componentNames) {
          if (typeof window[name] === 'function') {
            ComponentToRender = window[name];
            console.log('Found component:', name);
            break;
          }
        }
        
        if (ComponentToRender) {
          console.log('Rendering component...');
          const element = React.createElement(ComponentToRender);
          ReactDOM.render(element, container);
          console.log('Component rendered successfully');
        } else {
          console.log('No React component found, showing fallback content');
          // If no React component, just show that code executed
          container.innerHTML = '<div class="container"><h2>Code Executed</h2><p>JavaScript code executed successfully. Check console for output.</p></div>';
        }
      } else {
        console.error('Root container not found!');
      }
    } catch (error) {
      console.error('Execution error:', error);
      const container = document.getElementById('root');
      if (container) {
        container.innerHTML = '<div class="error"><h3>Execution Error</h3><p>' + error.message + '</p></div>';
      }
    }
  </script>
</body>
</html>`;
          
          debugLog('Setting iframe content, HTML length:', htmlContent.length);
          
          if (previewRef.current) {
            previewRef.current.srcdoc = htmlContent;
            setOutput('React component iframe created. Switch to Preview mode to see the result.');
            debugLog('Iframe srcdoc set successfully');
            
            // Auto-switch to preview mode to show the result
            setTimeout(() => {
              setViewMode('preview');
              debugLog('Auto-switched to preview mode');
            }, 500);
          } else {
            debugLog('Preview iframe ref is null!');
            setOutput('Preview iframe not available. Try switching to Preview mode first, then run the code.');
          }
        } else {
          // Handle regular JavaScript execution
          const isDOM = /document\.|window\.|createElement|appendChild|querySelector|innerHTML/.test(code);
          
          if (isDOM) {
            // DOM manipulation code - run in iframe
            const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; margin: 20px; }
  </style>
</head>
<body>
  <script>
    ${code}
  </script>
</body>
</html>`;
              setPreviewContent(htmlContent);
              setViewMode('preview');
            if (previewRef.current) {
              previewRef.current.srcdoc = htmlContent;
              setOutput('DOM code executed in preview');
            }
          } else {
            // Regular JavaScript - execute and capture output
            let outputBuffer = '';
            const originalLog = console.log;
            console.log = (...args) => {
              outputBuffer += args.map(String).join(' ') + '\n';
              originalLog(...args);
            };
            
            try {
              const hasModuleExports = /module\.exports|exports\./g.test(code);
              const hasImports = /import\s+/.test(code);
              
              if (hasModuleExports || hasImports) {
                // Create module environment
                const module = { exports: {} };
                const exports = module.exports;
                const require = (name: string) => {
                  debugLog('Mock require called for:', name);
                  return {};
                };
                
                // Execute with module environment
                const executeCode = new Function('module', 'exports', 'require', 'console', code);
                executeCode(module, exports, require, console);
                
                if (typeof module.exports === 'function') {
                  try {
                    module.exports();
                  } catch (e) {
                    outputBuffer += 'Module execution: ' + (e as Error).message + '\n';
                  }
                } else if (module.exports && typeof module.exports === 'object') {
                  outputBuffer += 'Module exports: ' + Object.keys(module.exports).join(',') + '\n';
                }
              } else {
                // Plain JavaScript execution
                eval(code);
              }
              
              setOutput(outputBuffer || 'Code executed successfully. No console output.');
              setPreviewContent('');
            } catch (err) {
              setOutput('Error: ' + (err && (err as any).message ? (err as any).message : String(err)));
            } finally {
              console.log = originalLog;
            }
          }
        }
      } catch (err) {
        debugLog('Code execution error:', err);
        setOutput('Error: ' + (err && (err as any).message ? (err as any).message : String(err)));
      }
    } else {
      setOutput('Only JavaScript/TypeScript/JSX/TSX files can be executed in this environment.');
    }
  };

  // Handle file tab click
  const handleFileTabClick = (fileId: string) => {
    debugLog(`File tab clicked: ${fileId}`);
    onActiveFileChange(fileId);
  };

  // Handle add file
  const handleAddFile = () => {
    const fileName = prompt('Enter file name (e.g., component.jsx):');
    if (!fileName) return;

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

    onAddFile({
      name: fileName,
      language: languageMap[extension] || 'javascript',
      content: `// New file: ${fileName}\n`,
      path: `/repo/${fileName}`,
    });
  };

  // Handle close file
  const handleCloseFile = (fileId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (files.length <= 1) return;
    
    const remainingFiles = files.filter(f => f.id !== fileId);
    if (fileId === activeFileId) {
      onActiveFileChange(remainingFiles[0].id);
    }
  };

  // Handle edit approval
  const handleApproveEdit = async (edit: CodeEdit) => {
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
    setIsProcessingEdit(true);
    try {
      await onRejectEdit(edit.id);
      setSelectedEdit(null);
    } finally {
      setIsProcessingEdit(false);
    }
  };

  // Show loading state if no files
  if (files.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center bg-gray-900 text-white">
        <div className="text-center">
          <div className="text-lg mb-2">No files loaded</div>
          <div className="text-sm text-gray-400">
            Files should load automatically. If this persists, try refreshing the page.
          </div>
        </div>
      </div>
    );
  }

  // Show message if no active file
  if (!activeFile) {
    return (
      <div className="flex-1 flex items-center justify-center bg-gray-900 text-white">
        <div className="text-center">
          <div className="text-lg mb-2">No file selected</div>
          <div className="text-sm text-gray-400 mb-4">Click on a file tab to open it</div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-gray-900">
      {/* Pending Edits Bar */}
      {pendingEdits.length > 0 && (
        <div className="bg-yellow-600 text-white px-4 py-2 text-sm flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <span className="font-medium">{pendingEdits.length} pending edit{pendingEdits.length !== 1 ? 's' : ''}</span>
            <span>•</span>
            <span>Click on agent buttons to review changes</span>
          </div>
          <div className="flex items-center space-x-2">
            {pendingEdits.map((edit) => {
              const agent = agents.find(a => a.id === edit.agentId);
              return (
                <button
                  key={edit.id}
                  onClick={() => setSelectedEdit(edit)}
                  className="flex items-center space-x-1 px-2 py-1 bg-yellow-700 hover:bg-yellow-800 rounded text-xs transition-colors"
                  title={`Review ${agent?.name}'s suggestion: ${edit.reason}`}
                >
                  <div
                    className="w-3 h-3 rounded-full"
                    style={{ backgroundColor: agent?.color }}
                  />
                  <span>{agent?.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* File Tabs */}
      <div className="flex items-center bg-gray-800 border-b border-gray-700">
        <div className="flex-1 flex items-center overflow-x-auto">
          {files.map((file) => (
            <div
              key={file.id}
              className={`flex items-center px-4 py-2 cursor-pointer border-r border-gray-700 group min-w-0 ${
                file.id === activeFileId
                  ? 'bg-gray-900 text-white'
                  : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
              }`}
              onClick={() => handleFileTabClick(file.id)}
            >
              <span className="truncate mr-2">{file.name}</span>
              {files.length > 1 && (
                <button
                  onClick={(e) => handleCloseFile(file.id, e)}
                  className="opacity-0 group-hover:opacity-100 hover:bg-gray-600 rounded p-1 transition-all"
                >
                  <X size={12} />
                </button>
              )}
            </div>
          ))}
        </div>
        
        <div className="flex items-center px-4 space-x-2">
          <button
            onClick={handleAddFile}
            className="p-2 text-gray-300 hover:text-white hover:bg-gray-700 rounded transition-colors"
            title="Add File"
          >
            <Plus size={16} />
          </button>
          
          {/* View Mode Toggle */}
          <div className="flex items-center space-x-1 bg-gray-700 rounded p-1">
            <button
              onClick={() => setViewMode('code')}
              className={`p-1 rounded text-xs ${viewMode === 'code' ? 'bg-blue-600 text-white' : 'text-gray-300 hover:text-white'}`}
              title="Code View"
            >
              <Code size={14} />
            </button>
            <button
              onClick={() => setViewMode('preview')}
              className={`p-1 rounded text-xs ${viewMode === 'preview' ? 'bg-blue-600 text-white' : 'text-gray-300 hover:text-white'}`}
              title="Preview"
            >
              <Eye size={14} />
            </button>
            <button
              onClick={() => setViewMode('split')}
              className={`p-1 rounded text-xs ${viewMode === 'split' ? 'bg-blue-600 text-white' : 'text-gray-300 hover:text-white'}`}
              title="Split View"
            >
              <RotateCcw size={14} />
            </button>
          </div>
          
          <button
            onClick={handleRunCode}
            className="flex items-center px-3 py-1 bg-green-600 hover:bg-green-700 text-white rounded text-sm transition-colors"
          >
            <Play size={14} className="mr-1" />
            Run
          </button>
          
          <button
            onClick={() => {
              setViewMode('preview');
              debugLog('Switched to preview mode');
            }}
            className="flex items-center px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded text-sm transition-colors"
          >
            <Eye size={14} className="mr-1" />
            Preview
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex overflow-hidden">
        {/* Code Editor */}
        {(viewMode === 'code' || viewMode === 'split') && (
          <div className={`${viewMode === 'split' ? 'w-1/2' : 'flex-1'} flex flex-col`}>
            <Editor
              key={activeFile.id}
              language={activeFile.language}
              value={activeFile.content}
              onChange={value => onContentChange(activeFile.id, value || '')}
              onMount={handleEditorDidMount}
              theme="collaboration-theme"
              options={{
                fontSize: 14,
                minimap: { enabled: false },
                scrollBeyondLastLine: false,
                wordWrap: 'on',
                lineNumbers: 'on',
                folding: true,
              }}
            />
          </div>
        )}

        {/* Preview */}
        {(viewMode === 'preview' || viewMode === 'split') && (
          <div className={`${viewMode === 'split' ? 'w-1/2 border-l border-gray-700' : 'flex-1'} flex flex-col bg-white`}>
            <div className="bg-gray-100 px-4 py-2 border-b border-gray-300 text-sm text-gray-700">
              Preview: {activeFile.name}
            </div>
            <div className="flex-1 overflow-hidden">
              <iframe
                ref={previewRef}
                className="w-full h-full border-0"
                sandbox="allow-scripts allow-same-origin"
                title="Code Preview"
              />
            </div>
          </div>
        )}
        
        {/* Hidden iframe for code execution when not in preview mode */}
        {viewMode === 'code' && (
          <iframe
            ref={previewRef}
            className="hidden"
            sandbox="allow-scripts allow-same-origin"
            title="Code Execution"
          />
        )}
      </div>

      {/* Output Panel */}
      <div className="bg-gray-900 text-green-400 font-mono text-sm p-3 border-t border-gray-700 h-24 overflow-y-auto">
        <div className="font-bold text-green-300 mb-1">Output:</div>
        <pre className="whitespace-pre-wrap">{output}</pre>
      </div>

      {/* Test Results Panel */}
      {activeFile.name.includes('.test.') && (
        <TestResultsPanel
          results={testResults}
          totalDuration={0}
          isRunning={isRunningTests}
          onRunTests={() => {
            setIsRunningTests(true);
            // Mock test execution
            setTimeout(() => {
              setTestResults([
                { name: 'Sample test', status: 'passed', duration: 100, fileName: activeFile.name }
              ]);
              setIsRunningTests(false);
            }, 2000);
          }}
          className="h-64"
        />
      )}

      {/* Edit Approval Modal */}
      {selectedEdit && (
        <EditApprovalModal
          edit={selectedEdit}
          agent={agents.find(a => a.id === selectedEdit.agentId)!}
          onApprove={() => handleApproveEdit(selectedEdit)}
          onReject={() => handleRejectEdit(selectedEdit)}
          onComment={(comment) => onCommentOnEdit(selectedEdit.id, comment)}
          onPushToBranch={() => onPushEditToBranch(selectedEdit.id)}
          onClose={() => setSelectedEdit(null)}
          isProcessing={isProcessingEdit}
        />
      )}

      {/* Status Bar */}
      <div className="bg-gray-800 px-4 py-2 text-sm text-gray-300 border-t border-gray-700 flex justify-between items-center">
        <div className="flex items-center space-x-4">
          <span>Lines: {activeFile.content.split('\n').length}</span>
          <span>Language: {activeFile.language}</span>
          <span>File: {activeFile.name}</span>
        </div>
        <div className="flex items-center space-x-2">
          {pendingEdits.length > 0 && (
            <span className="text-yellow-400">
              {pendingEdits.length} pending changes
            </span>
          )}
        </div>
      </div>
    </div>
  );
};