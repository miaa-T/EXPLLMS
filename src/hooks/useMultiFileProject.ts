import { useState, useCallback, useEffect } from 'react';
import { FileNode, FileOperation, ProjectStructure, ProjectSettings } from '../types/project';
import { fileSystemManager } from '../utils/fileSystem';

// Debug logging utility
function debugLog(message: string, data?: any) {
  console.log(`[MultiFileProject Debug] ${message}`, data || '');
}

interface UseMultiFileProjectReturn {
  // Project state
  project: ProjectStructure | null;
  fileTree: FileNode | null;
  openFiles: FileNode[];
  activeFileId: string | null;
  
  // Project operations
  createProject: (name: string, settings?: Partial<ProjectSettings>) => Promise<void>;
  loadProject: (projectId: string) => Promise<void>;
  saveProject: () => Promise<void>;
  
  // File operations
  createFile: (path: string, content?: string) => Promise<FileNode>;
  createDirectory: (path: string) => Promise<FileNode>;
  openFile: (fileId: string) => Promise<void>;
  addFile: (file: { name: string; path: string; content: string; language: string }) => Promise<void>;
  closeFile: (fileId: string) => void;
  saveFile: (fileId: string, content: string) => Promise<void>;
  deleteFile: (path: string) => Promise<void>;
  renameFile: (path: string, newName: string) => Promise<void>;
  moveFile: (sourcePath: string, targetPath: string) => Promise<void>;
  
  // File content
  getFileContent: (fileId: string) => string | undefined;
  updateFileContent: (fileId: string, content: string) => void;
  
  // Project validation
  validateProject: () => Promise<{ valid: boolean; errors: string[] }>;
  
  // Dependency management
  getDependencies: (filePath: string) => string[];
  getDependents: (filePath: string) => string[];
  
  // State
  isLoading: boolean;
  error: string | null;
}

export const useMultiFileProject = (): UseMultiFileProjectReturn => {
  const [project, setProject] = useState<ProjectStructure | null>(null);
  const [fileTree, setFileTree] = useState<FileNode | null>(null);
  const [openFiles, setOpenFiles] = useState<FileNode[]>([]);
  const [activeFileId, setActiveFileId] = useState<string | null>(null);
  const [fileContents, setFileContents] = useState<Map<string, string>>(new Map());
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Initialize file system manager
  useEffect(() => {
    const initializeFileSystem = async () => {
      try {
        setIsLoading(true);
        await fileSystemManager.initialize();
        const tree = await fileSystemManager.buildFileTree();
        setFileTree(tree);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to initialize file system');
      } finally {
        setIsLoading(false);
      }
    };

    initializeFileSystem();

    // Set up file system watcher
    const watcherId = 'multi-file-project-hook';
    fileSystemManager.addWatcher(watcherId, handleFileSystemChange);

    return () => {
      fileSystemManager.removeWatcher(watcherId);
    };
  }, []);

  // Handle file system changes
  const handleFileSystemChange = useCallback(async (event: FileOperation) => {
    try {
      // Refresh file tree
      const tree = await fileSystemManager.buildFileTree();
      setFileTree(tree);

      // If this is a file creation event, ensure the file is in our list
      if (event.type === 'create') {
        const newFile = tree?.children?.find(node => node.path === event.targetPath);
        if (newFile) {
          setOpenFiles(prev => {
            const exists = prev.some(f => f.path === newFile.path);
            if (!exists) {
              return [...prev, newFile];
            }
            return prev;
          });
        }
      }
    } catch (error) {
      console.error('Error handling file system change:', error);
    }

    // Handle specific operations
    switch (event.type) {
      case 'delete':
        // Remove from open files if deleted
        setOpenFiles(prev => prev.filter(f => f.path !== event.targetPath));
        if (activeFileId === event.targetPath) {
          const remainingFiles = openFiles.filter(f => f.path !== event.targetPath);
          setActiveFileId(remainingFiles.length > 0 ? remainingFiles[0].id : null);
        }
        // Remove from file contents
        setFileContents(prev => {
          const newMap = new Map(prev);
          newMap.delete(event.targetPath);
          return newMap;
        });
        break;

      case 'move':
        // Update open files paths
        setOpenFiles(prev => prev.map(f => 
          f.path === event.sourcePath 
            ? { ...f, path: event.targetPath, id: event.targetPath }
            : f
        ));
        if (activeFileId === event.sourcePath) {
          setActiveFileId(event.targetPath);
        }
        // Update file contents map
        setFileContents(prev => {
          const newMap = new Map(prev);
          const content = newMap.get(event.sourcePath!);
          if (content) {
            newMap.delete(event.sourcePath!);
            newMap.set(event.targetPath, content);
          }
          return newMap;
        });
        break;
    }
  }, [activeFileId, openFiles]);

  // Create new project
  const createProject = useCallback(async (name: string, settings?: Partial<ProjectSettings>) => {
    try {
      setIsLoading(true);
      setError(null);

      const defaultSettings: ProjectSettings = {
        fileNamingConvention: 'camelCase',
        directoryStructure: 'feature-based',
        importStyle: 'relative',
        autoImportUpdates: true,
        lintingEnabled: true,
        formattingEnabled: true,
        ...settings,
      };

      const newProject: ProjectStructure = {
        id: Date.now().toString(),
        name,
        rootPath: '/repo',
        createdAt: new Date(),
        updatedAt: new Date(),
        settings: defaultSettings,
      };

      setProject(newProject);
      
      // Initialize with basic project structure
      await fileSystemManager.createDirectory('src');
      await fileSystemManager.createFile('src/index.js', '// Welcome to your new project!\nconsole.log("Hello, World!");');
      await fileSystemManager.createFile('README.md', `# ${name}\n\nA new multi-file project created with the collaborative editor.`);
      
      const tree = await fileSystemManager.buildFileTree();
      setFileTree(tree);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create project');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Load existing project
  const loadProject = useCallback(async (projectId: string) => {
    try {
      setIsLoading(true);
      setError(null);

      // In a real implementation, this would load from a database or API
      // For now, we'll create a mock project
      const loadedProject: ProjectStructure = {
        id: projectId,
        name: 'Loaded Project',
        rootPath: '/repo',
        createdAt: new Date(),
        updatedAt: new Date(),
        settings: {
          fileNamingConvention: 'camelCase',
          directoryStructure: 'feature-based',
          importStyle: 'relative',
          autoImportUpdates: true,
          lintingEnabled: true,
          formattingEnabled: true,
        },
      };

      setProject(loadedProject);
      
      const tree = await fileSystemManager.buildFileTree();
      setFileTree(tree);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load project');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Save project
  const saveProject = useCallback(async () => {
    if (!project) return;

    try {
      setIsLoading(true);
      setError(null);

      // Save all open files
      for (const file of openFiles) {
        const content = fileContents.get(file.id);
        if (content !== undefined) {
          await fileSystemManager.updateFile(file.path, content);
        }
      }

      // Update project timestamp
      setProject(prev => prev ? { ...prev, updatedAt: new Date() } : null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save project');
    } finally {
      setIsLoading(false);
    }
  }, [project, openFiles, fileContents]);

  // File operations
  const createFile = useCallback(async (path: string, content: string = '') => {
    try {
      const node = await fileSystemManager.createFile(path, content);
      return node;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create file');
      throw err;
    }
  }, []);

  const createDirectory = useCallback(async (path: string) => {
    try {
      const node = await fileSystemManager.createDirectory(path);
      return node;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create directory');
      throw err;
    }
  }, []);

  const openFile = useCallback(async (fileId: string) => {
    try {
      // Find file in tree
      const findFile = (node: FileNode): FileNode | null => {
        if (node.id === fileId) return node;
        if (node.children) {
          for (const child of node.children) {
            const found = findFile(child);
            if (found) return found;
          }
        }
        return null;
      };

      if (!fileTree) return;
      const file = findFile(fileTree);
      if (!file || file.type !== 'file') return;

      // Check if already open
      if (openFiles.some(f => f.id === fileId)) {
        setActiveFileId(fileId);
        return;
      }

      // Load content
      const content = await fileSystemManager.readFile(file.path);
      setFileContents(prev => new Map(prev).set(fileId, content));

      // Add to open files
      setOpenFiles(prev => [...prev, file]);
      setActiveFileId(fileId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to open file');
    }
  }, [fileTree, openFiles]);

  const closeFile = useCallback((fileId: string) => {
    setOpenFiles(prev => prev.filter(f => f.id !== fileId));
    setFileContents(prev => {
      const newMap = new Map(prev);
      newMap.delete(fileId);
      return newMap;
    });

    if (activeFileId === fileId) {
      const remainingFiles = openFiles.filter(f => f.id !== fileId);
      setActiveFileId(remainingFiles.length > 0 ? remainingFiles[0].id : null);
    }
  }, [activeFileId, openFiles]);

  const saveFile = useCallback(async (fileId: string, content: string) => {
    try {
      const file = openFiles.find(f => f.id === fileId);
      if (!file) return;

      await fileSystemManager.updateFile(file.path, content);
      setFileContents(prev => new Map(prev).set(fileId, content));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save file');
    }
  }, [openFiles]);

  const deleteFile = useCallback(async (path: string) => {
    try {
      await fileSystemManager.deleteFile(path);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete file');
    }
  }, []);

  const renameFile = useCallback(async (path: string, newName: string) => {
    try {
      await fileSystemManager.renameFile(path, newName);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to rename file');
    }
  }, []);

  const moveFile = useCallback(async (sourcePath: string, targetPath: string) => {
    try {
      await fileSystemManager.moveFile(sourcePath, targetPath);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to move file');
    }
  }, []);

  // File content operations
  const getFileContent = useCallback((fileId: string) => {
    return fileContents.get(fileId);
  }, [fileContents]);

  const updateFileContent = useCallback((fileId: string, content: string) => {
    setFileContents(prev => new Map(prev).set(fileId, content));
  }, []);

  // Project validation
  const validateProject = useCallback(async () => {
    try {
      return await fileSystemManager.validateProject();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to validate project');
      return { valid: false, errors: ['Validation failed'] };
    }
  }, []);

  // Dependency management
  const getDependencies = useCallback((filePath: string) => {
    return fileSystemManager.getFileDependencies(filePath);
  }, []);

  const getDependents = useCallback((filePath: string) => {
    return fileSystemManager.getFileDependents(filePath);
  }, []);

  const [files, setFiles] = useState<FileNode[]>([]);

  // Add new file to the project
  const addFile = useCallback(async (file: { name: string; path: string; content: string; language: string }) => {
    try {
      debugLog('Adding new file:', file);
      
      // Use the provided path or fallback to /repo/filename
      const fullPath = file.path.startsWith('/repo/') ? file.path : `/repo/${file.name}`;
      
      // Create the file and get the node back
      const newFile = await fileSystemManager.createFile(fullPath, file.content);
      
      // Rebuild the file tree
      const newTree = await fileSystemManager.buildFileTree();
      setFileTree(newTree);
      
      if (newFile) {
        // First update the files list to include the new file
        setFiles(prev => {
          const exists = prev.some(f => f.path === newFile.path);
          if (!exists) {
            return [...prev, { ...newFile, id: newFile.path }];
          }
          return prev;
        });
        
        // Then add to open files and make active
        setOpenFiles(prev => {
          const openFileExists = prev.some(f => f.path === newFile.path);
          if (!openFileExists) {
            return [...prev, newFile];
          }
          return prev;
        });
        
        // Finally, set as active file
        setActiveFileId(newFile.path);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add file');
      throw err;
    }
  }, []);

  return {
    // State
    project,
    fileTree,
    openFiles,
    activeFileId,
    isLoading,
    error,

    // Project operations
    createProject,
    loadProject,
    saveProject,

    // File operations
    createFile,
    createDirectory,
    openFile,
    closeFile,
    saveFile,
    deleteFile,
    renameFile,
    moveFile,
    addFile,

    // File content
    getFileContent,
    updateFileContent,

    // Project validation
    validateProject,

    // Dependency management
    getDependencies,
    getDependents,
  };
};