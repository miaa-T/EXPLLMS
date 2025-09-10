import { FileNode, FileOperation, DependencyGraph, ImportReference } from '../types/project';
import { getFS, writeFile, readFile, listFiles } from './fsUtils';

  createDirectory = async (path: string): Promise<FileNode> => {
    const fullPath = this.normalizePath(path);
    await this.ensureDirectoryExists(fullPath);
    
    const node: FileNode = {
      id: fullPath,
      name: path.split('/').pop() || '',
      path: fullPath,
      type: 'directory',
      parentId: this.getDirectoryPath(fullPath),
      lastModified: new Date(),
      children: []
    };

    await this.buildFileTree();
    await this.notifyWatchers(fullPath, 'create');
    return node;
  }

  readFile = async (path: string): Promise<string> => {
    const fullPath = this.normalizePath(path);
    return await readFile(fullPath);
  }

  updateFile = async (path: string, content: string): Promise<void> => {
    const fullPath = this.normalizePath(path);
    await writeFile(fullPath, content);
    await this.buildFileTree();
    await this.notifyWatchers(fullPath, 'update');
  }

  deleteFile = async (path: string): Promise<void> => {
    const fullPath = this.normalizePath(path);
    await this.fs.unlink(fullPath);
    await this.buildFileTree();
    await this.notifyWatchers(fullPath, 'delete');
  }

  renameFile = async (path: string, newName: string): Promise<void> => {
    const fullPath = this.normalizePath(path);
    const newPath = this.normalizePath(this.getDirectoryPath(path) + '/' + newName);
    await this.fs.rename(fullPath, newPath);
    await this.buildFileTree();
    await this.notifyWatchers(newPath, 'create');
  }

  moveFile = async (sourcePath: string, targetPath: string): Promise<void> => {
    const sourceFullPath = this.normalizePath(sourcePath);
    const targetFullPath = this.normalizePath(targetPath);
    await this.fs.rename(sourceFullPath, targetFullPath);
    await this.buildFileTree();
    await this.notifyWatchers(targetFullPath, 'create');
  }

  validateProject = async (): Promise<{ valid: boolean; errors: string[] }> => {
    return { valid: true, errors: [] };  // Basic implementation
  }

  getFileDependencies = (filePath: string): string[] => {
    const fileNode = this.dependencyGraph[filePath];
    return fileNode?.dependencies || [];
  }

  getFileDependents = (filePath: string): string[] => {
    const fileNode = this.dependencyGraph[filePath];
    return fileNode?.dependents || [];
  }

  addWatcher = (id: string, callback: (event: FileOperation) => void): void => {
    this.watchers.set(id, callback);rom './fsUtils';

// Debug logging utility
function debugLog(message: string, data?: any) {
  console.log(`[FileSystem Debug] ${message}`, data || '');
}

class FileSystemManagerImpl {
  private fs: any;
  private rootPath: string;
  private fileTree: FileNode | null = null;
  private dependencyGraph: DependencyGraph = {};
  private watchers: Map<string, (event: FileOperation) => void> = new Map();

  constructor(rootPath: string = '/repo') {
    this.rootPath = rootPath;
  }

  private async notifyWatchers(targetPath: string, type: 'create' | 'update' | 'delete'): Promise<void> {
    const operation: FileOperation = {
      id: `${type}-${Date.now()}`,
      type,
      targetPath,
      timestamp: new Date(),
      agentId: 'user',
      status: 'applied'
    };
    
    // Notify watchers after ensuring the file tree is up to date
    await this.buildFileTree();
    this.watchers.forEach(callback => {
      callback(operation);
    });
  }

  initialize = async (): Promise<void> => {
    this.fs = await getFS();
    await this.buildFileTree();
    await this.buildDependencyGraph();
    debugLog('FileSystemManager initialized', { rootPath: this.rootPath });
  }

  buildFileTree = async (): Promise<FileNode> => {
    debugLog('Building file tree...');
    const files = await listFiles(this.rootPath);
    const root: FileNode = {
      id: 'root',
      name: 'root',
      path: this.rootPath,
      type: 'directory',
      children: [],
      lastModified: new Date(),
    };

    const nodeMap = new Map<string, FileNode>();
    nodeMap.set(this.rootPath, root);

    // Sort files to ensure directories are processed before their contents
    files.sort((a, b) => {
      const aDepth = a.split('/').length;
      const bDepth = b.split('/').length;
      return aDepth - bDepth;
    });

    for (const filePath of files) {
      const relativePath = filePath.replace(this.rootPath, '').replace(/^\//, '');
      const pathParts = relativePath.split('/');
      let currentPath = this.rootPath;

      for (let i = 0; i < pathParts.length; i++) {
        const part = pathParts[i];
        const fullPath = currentPath + '/' + part;
        const isFile = i === pathParts.length - 1;

        if (!nodeMap.has(fullPath)) {
          const node: FileNode = {
            id: fullPath,
            name: part,
            path: fullPath,
            type: isFile ? 'file' : 'directory',
            parentId: currentPath,
            children: isFile ? undefined : [],
            lastModified: new Date(),
            language: isFile ? this.getLanguageFromExtension(part) : undefined,
          };

          nodeMap.set(fullPath, node);
          const parent = nodeMap.get(currentPath);
          if (parent && parent.children) {
            parent.children.push(node);
          }
        }

        currentPath = fullPath;
      }
    }

    this.fileTree = root;
    debugLog(`File tree built with ${files.length} files`);
    return root;
  }

  getFileTree = (): FileNode | null => {
    return this.fileTree;
  }

  createFile = async (path: string, content: string = ''): Promise<FileNode> => {
    try {
      debugLog(`Creating file: ${path}`);
      
      const fullPath = this.normalizePath(path);
      await this.ensureDirectoryExists(this.getDirectoryPath(fullPath));
      
      // Write the file content
      await writeFile(fullPath, content);
      debugLog(`File written successfully: ${fullPath}`);
      
      // Create the node
      const node: FileNode = {
        id: fullPath,
        name: path.split('/').pop() || '',
        path: fullPath,
        type: 'file',
        parentId: this.getDirectoryPath(fullPath),
        lastModified: new Date(),
        language: this.getLanguageFromExtension(path),
        content: content  // Include content in the node
      };

      // First rebuild the tree to ensure it's up to date
      await this.buildFileTree();
      
      // Then notify watchers with the updated tree
      await this.notifyWatchers(fullPath, 'create');
      
      return node;
    } catch (error) {
      debugLog(`Error creating file ${path}:`, error);
      throw error;
    }
  }

  addWatcher = (id: string, callback: (event: FileOperation) => void): void => {
    this.watchers.set(id, callback);
  }

  removeWatcher = (id: string): void => {
    this.watchers.delete(id);
  }

  private normalizePath = (path: string): string => {
    return path.startsWith(this.rootPath) ? path : this.rootPath + '/' + path.replace(/^\//, '');
  }

  private getDirectoryPath = (path: string): string => {
    return path.substring(0, path.lastIndexOf('/'));
  }

  private getLanguageFromExtension = (path: string): string => {
    const ext = path.split('.').pop()?.toLowerCase();
    switch (ext) {
      case 'js': return 'javascript';
      case 'ts': return 'typescript';
      case 'tsx': return 'typescript';
      case 'jsx': return 'javascript';
      case 'json': return 'json';
      case 'md': return 'markdown';
      default: return 'plaintext';
    }
  }

  private ensureDirectoryExists = async (dirPath: string): Promise<void> => {
    try {
      await this.fs.mkdir(dirPath, { recursive: true });
    } catch (err) {
      if (err instanceof Error && 'code' in err && err.code !== 'EEXIST') {
        throw err;
      }
    }
  }

  buildDependencyGraph = async (): Promise<void> => {
    debugLog('Building dependency graph...');
    
    if (!this.fileTree) {
      await this.buildFileTree();
    }

    const files = await listFiles(this.rootPath);
    
    for (const filePath of files) {
      if (this.isCodeFile(filePath)) {
        try {
          const content = await readFile(filePath);
          await this.updateDependencyGraph(filePath, content);
        } catch (err) {
          debugLog(`Error reading file ${filePath}:`, err);
        }
      }
    }

    debugLog(`Dependency graph built for ${Object.keys(this.dependencyGraph).length} files`);
  }

  private updateDependencyGraph = async (filePath: string, content: string): Promise<void> => {
    const imports = this.parseImports(content);
    const exports = this.parseExports(content);
    
    // Update current file's dependencies
    this.dependencyGraph[filePath] = {
      imports,
      exports,
      dependencies: imports.map(imp => this.resolveImportPath(imp.importPath, filePath)),
      dependents: [],
    };

    // Update dependents for imported files
    for (const imp of imports) {
      const resolvedPath = this.resolveImportPath(imp.importPath, filePath);
      if (this.dependencyGraph[resolvedPath]) {
        if (!this.dependencyGraph[resolvedPath].dependents.includes(filePath)) {
          this.dependencyGraph[resolvedPath].dependents.push(filePath);
        }
      }
    }
  }

  private parseImports = (content: string): ImportReference[] => {
    const imports: ImportReference[] = [];
    const lines = content.split('\n');

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (line.startsWith('import ')) {
        const match = line.match(/import\s+.*?from\s+['"]([^'"]+)['"]/);
        if (match) {
          imports.push({
            filePath: '',  // Will be resolved later
            importPath: match[1],
            importType: 'named',  // Default assumption
            lineNumber: i + 1,
            columnStart: line.indexOf('import'),
            columnEnd: line.length
          });
        }
      }
    }

    return imports;
  }

  private parseExports = (content: string): string[] => {
    const exports: string[] = [];
    const lines = content.split('\n');

    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.startsWith('export ')) {
        const match = trimmed.match(/export\s+(const|let|var|function|class|interface|type)\s+(\w+)/);
        if (match) {
          exports.push(match[2]);
        }
      }
    }

    return exports;
  }

  private resolveImportPath = (importPath: string, currentFilePath: string): string => {
    if (importPath.startsWith('.')) {
      const currentDir = this.getDirectoryPath(currentFilePath);
      const resolvedPath = this.normalizePath(currentDir + '/' + importPath);
      // Add .ts extension if not present
      if (!resolvedPath.endsWith('.ts') && !resolvedPath.endsWith('.tsx')) {
        return resolvedPath + '.ts';
      }
      return resolvedPath;
    }
    return importPath;  // Return as-is for non-relative imports
  }

  private isCodeFile = (path: string): boolean => {
    const ext = path.split('.').pop()?.toLowerCase();
    return ext === 'ts' || ext === 'tsx' || ext === 'js' || ext === 'jsx';
  }
}

export const fileSystemManager = new FileSystemManagerImpl();
