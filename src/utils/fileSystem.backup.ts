import { FileNode, FileOperation, ImportReference, DependencyGraph } from '../types/project';
import { getFS, writeFile, readFile, listFiles } from './fsUtils';

// Debug logging utility
function debugLog(message: string, data?: any) {
  console.log(`[FileSystem Debug] ${message}`, data || '');
}

export class FileSystemManager {
  private fs: any;
  private rootPath: string;
  private fileTree: FileNode | null = null;
  private dependencyGraph: DependencyGraph = {};
  private watchers: Map<string, (event: FileOperation) => void> = new Map();

  constructor(rootPath: string = '/repo') {
    this.rootPath = rootPath;
  }

  private notifyWatchers(targetPath: string, type: 'create' | 'update' | 'delete') {
    const operation: FileOperation = {
      id: `${type}-${Date.now()}`,
      type,
      targetPath,
      timestamp: new Date(),
      agentId: 'user',
      status: 'applied'
    };
    this.watchers.forEach(callback => {
      callback(operation);
    });
  }

  private notifyWatchers(targetPath: string, type: 'create' | 'update' | 'delete') {
    const operation: FileOperation = {
      id: `${type}-${Date.now()}`,
      type,
      targetPath,
      timestamp: new Date(),
      agentId: 'user',
      status: 'applied'
    };
    this.watchers.forEach(callback => {
      callback(operation);
    });

  async initialize(): Promise<void> {
    this.fs = await getFS();
    await this.buildFileTree();
    await this.buildDependencyGraph();
    debugLog('FileSystemManager initialized', { rootPath: this.rootPath });
  }

  // File Tree Management
  async buildFileTree(): Promise<FileNode> {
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

  getFileTree(): FileNode | null {
    return this.fileTree;
  }

  // File Operations
  async createFile(path: string, content: string = '', agentId: string = 'user'): Promise<FileNode> {
    debugLog(`Creating file: ${path}`);
    
    const fullPath = this.normalizePath(path);
    await this.ensureDirectoryExists(this.getDirectoryPath(fullPath));
    await writeFile(fullPath, content);
    await this.buildFileTree(); // Rebuild tree to include new file
    
    // Create node and notify watchers
    const node: FileNode = {
      id: fullPath,
      name: path.split('/').pop() || '',
      path: fullPath,
      type: 'file',
      parentId: this.getDirectoryPath(fullPath),
      lastModified: new Date(),
      language: this.getLanguageFromExtension(path),
    };
    
    this.notifyWatchers(fullPath, 'create');
    await this.buildFileTree(); // Rebuild tree after file creation

    const node: FileNode = {
      id: fullPath,
      name: this.getFileName(fullPath),
      path: fullPath,
      type: 'file',
      parentId: this.getDirectoryPath(fullPath),
      lastModified: new Date(),
      language: this.getLanguageFromExtension(fullPath),
      content,
    };

    await this.addNodeToTree(node);
    await this.updateDependencyGraph(fullPath, content);
    
    this.notifyWatchers({
      id: Date.now().toString(),
      type: 'create',
      targetPath: fullPath,
      content,
      timestamp: new Date(),
      agentId,
      status: 'applied',
    });

    return node;
  }

  async updateFile(path: string, content: string, agentId: string = 'user'): Promise<void> {
    debugLog(`Updating file: ${path}`);
    
    const fullPath = this.normalizePath(path);
    const oldContent = await this.getFileContent(fullPath);
    
    await writeFile(fullPath, content);
    await this.updateDependencyGraph(fullPath, content);
    await this.updateImportReferences(fullPath, oldContent, content);

    this.notifyWatchers({
      id: Date.now().toString(),
      type: 'update',
      targetPath: fullPath,
      content,
      timestamp: new Date(),
      agentId,
      status: 'applied',
    });
  }

  async deleteFile(path: string, agentId: string = 'user'): Promise<void> {
    debugLog(`Deleting file: ${path}`);
    
    const fullPath = this.normalizePath(path);
    
    // Remove from dependency graph
    delete this.dependencyGraph[fullPath];
    
    // Update references in other files
    await this.removeImportReferences(fullPath);
    
    // Remove from file system
    try {
      await this.fs.promises.unlink(fullPath);
    } catch (error) {
      debugLog(`Error deleting file: ${error}`);
    }

    // Remove from tree
    await this.removeNodeFromTree(fullPath);

    this.notifyWatchers({
      id: Date.now().toString(),
      type: 'delete',
      targetPath: fullPath,
      timestamp: new Date(),
      agentId,
      status: 'applied',
    });
  }

  async moveFile(sourcePath: string, targetPath: string, agentId: string = 'user'): Promise<void> {
    debugLog(`Moving file: ${sourcePath} -> ${targetPath}`);
    
    const fullSourcePath = this.normalizePath(sourcePath);
    const fullTargetPath = this.normalizePath(targetPath);
    
    const content = await this.getFileContent(fullSourcePath);
    
    // Create new file
    await this.createFile(fullTargetPath, content, agentId);
    
    // Update all import references
    await this.updateAllImportReferences(fullSourcePath, fullTargetPath);
    
    // Delete old file
    await this.deleteFile(fullSourcePath, agentId);

    this.notifyWatchers({
      id: Date.now().toString(),
      type: 'move',
      sourcePath: fullSourcePath,
      targetPath: fullTargetPath,
      timestamp: new Date(),
      agentId,
      status: 'applied',
    });
  }

  async renameFile(path: string, newName: string, agentId: string = 'user'): Promise<void> {
    const fullPath = this.normalizePath(path);
    const directory = this.getDirectoryPath(fullPath);
    const newPath = `${directory}/${newName}`;
    
    await this.moveFile(fullPath, newPath, agentId);
  }

  // Directory Operations
  async createDirectory(path: string, agentId: string = 'user'): Promise<FileNode> {
    debugLog(`Creating directory: ${path}`);
    
    const fullPath = this.normalizePath(path);
    await this.ensureDirectoryExists(fullPath);

    const node: FileNode = {
      id: fullPath,
      name: this.getFileName(fullPath),
      path: fullPath,
      type: 'directory',
      parentId: this.getDirectoryPath(fullPath),
      children: [],
      lastModified: new Date(),
    };

    await this.addNodeToTree(node);

    this.notifyWatchers({
      id: Date.now().toString(),
      type: 'create',
      targetPath: fullPath,
      timestamp: new Date(),
      agentId,
      status: 'applied',
    });

    return node;
  }

  // Dependency Management
  async buildDependencyGraph(): Promise<void> {
    debugLog('Building dependency graph...');
    
    if (!this.fileTree) {
      await this.buildFileTree();
    }

    const files = await this.getAllFiles();
    
    for (const file of files) {
      if (file.type === 'file' && this.isCodeFile(file.path)) {
        const content = await this.getFileContent(file.path);
        await this.updateDependencyGraph(file.path, content);
      }
    }

    debugLog(`Dependency graph built for ${Object.keys(this.dependencyGraph).length} files`);
  }

  private async updateDependencyGraph(filePath: string, content: string): Promise<void> {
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

  private parseImports(content: string): ImportReference[] {
    const imports: ImportReference[] = [];
    const lines = content.split('\n');

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      
      // ES6 imports
      const es6ImportRegex = /import\s+(?:(?:\{[^}]*\}|\*\s+as\s+\w+|\w+)(?:\s*,\s*(?:\{[^}]*\}|\*\s+as\s+\w+|\w+))*\s+from\s+)?['"`]([^'"`]+)['"`]/g;
      let match;
      
      while ((match = es6ImportRegex.exec(line)) !== null) {
        imports.push({
          filePath: '',
          importPath: match[1],
          importType: this.getImportType(line),
          lineNumber: i + 1,
          columnStart: match.index,
          columnEnd: match.index + match[0].length,
        });
      }

      // CommonJS requires
      const requireRegex = /require\s*\(\s*['"`]([^'"`]+)['"`]\s*\)/g;
      while ((match = requireRegex.exec(line)) !== null) {
        imports.push({
          filePath: '',
          importPath: match[1],
          importType: 'default',
          lineNumber: i + 1,
          columnStart: match.index,
          columnEnd: match.index + match[0].length,
        });
      }
    }

    return imports;
  }

  private parseExports(content: string): string[] {
    const exports: string[] = [];
    const lines = content.split('\n');

    for (const line of lines) {
      // Named exports
      const namedExportRegex = /export\s+(?:const|let|var|function|class)\s+(\w+)/g;
      let match;
      while ((match = namedExportRegex.exec(line)) !== null) {
        exports.push(match[1]);
      }

      // Export declarations
      const exportDeclRegex = /export\s*\{\s*([^}]+)\s*\}/g;
      while ((match = exportDeclRegex.exec(line)) !== null) {
        const exportNames = match[1].split(',').map(name => name.trim().split(' as ')[0]);
        exports.push(...exportNames);
      }

      // Default export
      if (/export\s+default/.test(line)) {
        exports.push('default');
      }
    }

    return exports;
  }

  private async updateImportReferences(filePath: string, oldContent: string, newContent: string): Promise<void> {
    const oldImports = this.parseImports(oldContent);
    const newImports = this.parseImports(newContent);

    // Find removed imports
    const removedImports = oldImports.filter(oldImp => 
      !newImports.some(newImp => newImp.importPath === oldImp.importPath)
    );

    // Find added imports
    const addedImports = newImports.filter(newImp => 
      !oldImports.some(oldImp => oldImp.importPath === newImp.importPath)
    );

    // Update dependency graph
    for (const removedImport of removedImports) {
      const resolvedPath = this.resolveImportPath(removedImport.importPath, filePath);
      if (this.dependencyGraph[resolvedPath]) {
        this.dependencyGraph[resolvedPath].dependents = 
          this.dependencyGraph[resolvedPath].dependents.filter(dep => dep !== filePath);
      }
    }

    for (const addedImport of addedImports) {
      const resolvedPath = this.resolveImportPath(addedImport.importPath, filePath);
      if (this.dependencyGraph[resolvedPath]) {
        if (!this.dependencyGraph[resolvedPath].dependents.includes(filePath)) {
          this.dependencyGraph[resolvedPath].dependents.push(filePath);
        }
      }
    }
  }

  private async updateAllImportReferences(oldPath: string, newPath: string): Promise<void> {
    const dependents = this.dependencyGraph[oldPath]?.dependents || [];
    
    for (const dependentPath of dependents) {
      try {
        const content = await this.getFileContent(dependentPath);
        const updatedContent = this.updateImportPathsInContent(content, oldPath, newPath);
        
        if (content !== updatedContent) {
          await this.updateFile(dependentPath, updatedContent, 'system');
        }
      } catch (error) {
        debugLog(`Error updating imports in ${dependentPath}:`, error);
      }
    }
  }

  private updateImportPathsInContent(content: string, oldPath: string, newPath: string): string {
    const lines = content.split('\n');
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      
      // Update ES6 imports
      lines[i] = line.replace(
        /(['"`])([^'"`]+)\1/g,
        (match, quote, importPath) => {
          if (this.resolveImportPath(importPath, '') === oldPath) {
            const newImportPath = this.getRelativeImportPath(newPath, '');
            return `${quote}${newImportPath}${quote}`;
          }
          return match;
        }
      );
    }

    return lines.join('\n');
  }

  private async removeImportReferences(filePath: string): Promise<void> {
    const dependents = this.dependencyGraph[filePath]?.dependents || [];
    
    for (const dependentPath of dependents) {
      try {
        const content = await this.getFileContent(dependentPath);
        const updatedContent = this.removeImportFromContent(content, filePath);
        
        if (content !== updatedContent) {
          await this.updateFile(dependentPath, updatedContent, 'system');
        }
      } catch (error) {
        debugLog(`Error removing imports from ${dependentPath}:`, error);
      }
    }
  }

  private removeImportFromContent(content: string, targetPath: string): string {
    const lines = content.split('\n');
    
    return lines.filter(line => {
      const imports = this.parseImports(line);
      return !imports.some(imp => this.resolveImportPath(imp.importPath, '') === targetPath);
    }).join('\n');
  }

  // Utility Methods
  private normalizePath(path: string): string {
    if (path.startsWith(this.rootPath)) {
      return path;
    }
    return `${this.rootPath}/${path.replace(/^\//, '')}`;
  }

  private getDirectoryPath(filePath: string): string {
    return filePath.substring(0, filePath.lastIndexOf('/'));
  }

  private getFileName(filePath: string): string {
    return filePath.substring(filePath.lastIndexOf('/') + 1);
  }

  private getLanguageFromExtension(fileName: string): string {
    const ext = fileName.split('.').pop()?.toLowerCase();
    const languageMap: { [key: string]: string } = {
      js: 'javascript',
      jsx: 'javascript',
      ts: 'typescript',
      tsx: 'typescript',
      py: 'python',
      css: 'css',
      scss: 'scss',
      html: 'html',
      json: 'json',
      md: 'markdown',
      yml: 'yaml',
      yaml: 'yaml',
    };
    return languageMap[ext || ''] || 'plaintext';
  }

  private getImportType(importLine: string): 'default' | 'named' | 'namespace' | 'dynamic' {
    if (importLine.includes('* as ')) return 'namespace';
    if (importLine.includes('{')) return 'named';
    if (importLine.includes('import(')) return 'dynamic';
    return 'default';
  }

  private resolveImportPath(importPath: string, fromFile: string): string {
    if (importPath.startsWith('./') || importPath.startsWith('../')) {
      const fromDir = this.getDirectoryPath(fromFile);
      return this.normalizePath(`${fromDir}/${importPath}`);
    }
    return importPath;
  }

  private getRelativeImportPath(targetPath: string, fromPath: string): string {
    // Simplified relative path calculation
    const targetParts = targetPath.split('/');
    const fromParts = this.getDirectoryPath(fromPath).split('/');
    
    let commonLength = 0;
    while (commonLength < Math.min(targetParts.length, fromParts.length) &&
           targetParts[commonLength] === fromParts[commonLength]) {
      commonLength++;
    }

    const upLevels = fromParts.length - commonLength;
    const downPath = targetParts.slice(commonLength).join('/');
    
    if (upLevels === 0) {
      return `./${downPath}`;
    } else {
      return `${'../'.repeat(upLevels)}${downPath}`;
    }
  }

  private isCodeFile(filePath: string): boolean {
    const codeExtensions = ['.js', '.jsx', '.ts', '.tsx', '.py', '.css', '.scss', '.html'];
    return codeExtensions.some(ext => filePath.endsWith(ext));
  }

  private async ensureDirectoryExists(dirPath: string): Promise<void> {
    try {
      await this.fs.promises.mkdir(dirPath, { recursive: true });
    } catch (error) {
      // Directory might already exist
    }
  }

  private async getFileContent(filePath: string): Promise<string> {
    try {
      return await readFile(filePath);
    } catch (error) {
      return '';
    }
  }

  private async getAllFiles(): Promise<FileNode[]> {
    const files: FileNode[] = [];
    
    const traverse = (node: FileNode) => {
      if (node.type === 'file') {
        files.push(node);
      }
      if (node.children) {
        node.children.forEach(traverse);
      }
    };

    if (this.fileTree) {
      traverse(this.fileTree);
    }

    return files;
  }

  private async addNodeToTree(node: FileNode): Promise<void> {
    if (!this.fileTree) {
      await this.buildFileTree();
    }

    const parent = this.findNodeByPath(node.parentId || '');
    if (parent && parent.children) {
      parent.children.push(node);
      parent.children.sort((a, b) => {
        if (a.type !== b.type) {
          return a.type === 'directory' ? -1 : 1;
        }
        return a.name.localeCompare(b.name);
      });
    }
  }

  private async removeNodeFromTree(path: string): Promise<void> {
    const node = this.findNodeByPath(path);
    if (node && node.parentId) {
      const parent = this.findNodeByPath(node.parentId);
      if (parent && parent.children) {
        parent.children = parent.children.filter(child => child.path !== path);
      }
    }
  }

  private findNodeByPath(path: string): FileNode | null {
    if (!this.fileTree) return null;

    const traverse = (node: FileNode): FileNode | null => {
      if (node.path === path) return node;
      
      if (node.children) {
        for (const child of node.children) {
          const found = traverse(child);
          if (found) return found;
        }
      }
      
      return null;
    };

    return traverse(this.fileTree);
  }

  // Event System
  addWatcher(id: string, callback: (event: FileOperation) => void): void {
    this.watchers.set(id, callback);
  }

  removeWatcher(id: string): void {
    this.watchers.delete(id);
  }

  private notifyWatchers(event: FileOperation): void {
    this.watchers.forEach(callback => {
      try {
        callback(event);
      } catch (error) {
        debugLog('Error in file watcher callback:', error);
      }
    });
  }

  // Public API
  getDependencyGraph(): DependencyGraph {
    return this.dependencyGraph;
  }

  getFileDependencies(filePath: string): string[] {
    return this.dependencyGraph[filePath]?.dependencies || [];
  }

  getFileDependents(filePath: string): string[] {
    return this.dependencyGraph[filePath]?.dependents || [];
  }

  async validateProject(): Promise<{ valid: boolean; errors: string[] }> {
    const errors: string[] = [];
    
    // Check for broken imports
    for (const [filePath, info] of Object.entries(this.dependencyGraph)) {
      for (const dependency of info.dependencies) {
        if (!this.dependencyGraph[dependency] && !dependency.startsWith('node_modules/')) {
          errors.push(`Broken import in ${filePath}: ${dependency}`);
        }
      }
    }

    // Check for circular dependencies
    const visited = new Set<string>();
    const recursionStack = new Set<string>();
    
    const hasCycle = (filePath: string): boolean => {
      if (recursionStack.has(filePath)) {
        errors.push(`Circular dependency detected involving: ${filePath}`);
        return true;
      }
      
      if (visited.has(filePath)) return false;
      
      visited.add(filePath);
      recursionStack.add(filePath);
      
      const dependencies = this.dependencyGraph[filePath]?.dependencies || [];
      for (const dep of dependencies) {
        if (hasCycle(dep)) return true;
      }
      
      recursionStack.delete(filePath);
      return false;
    };

    for (const filePath of Object.keys(this.dependencyGraph)) {
      if (!visited.has(filePath)) {
        hasCycle(filePath);
      }
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }
}

export const fileSystemManager = new FileSystemManager();