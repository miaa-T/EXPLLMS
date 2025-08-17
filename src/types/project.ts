export interface ProjectStructure {
  id: string;
  name: string;
  description?: string;
  rootPath: string;
  createdAt: Date;
  updatedAt: Date;
  settings: ProjectSettings;
}

export interface ProjectSettings {
  fileNamingConvention: 'camelCase' | 'kebab-case' | 'snake_case' | 'PascalCase';
  directoryStructure: 'feature-based' | 'layer-based' | 'domain-driven' | 'custom';
  importStyle: 'relative' | 'absolute' | 'mixed';
  autoImportUpdates: boolean;
  lintingEnabled: boolean;
  formattingEnabled: boolean;
}

export interface FileNode {
  id: string;
  name: string;
  path: string;
  type: 'file' | 'directory';
  parentId?: string;
  children?: FileNode[];
  size?: number;
  lastModified: Date;
  isOpen?: boolean;
  isDirty?: boolean;
  language?: string;
  content?: string;
}

export interface FileOperation {
  id: string;
  type: 'create' | 'update' | 'delete' | 'move' | 'rename';
  targetPath: string;
  sourcePath?: string;
  content?: string;
  timestamp: Date;
  agentId: string;
  status: 'pending' | 'applied' | 'rejected' | 'conflict';
}

export interface ImportReference {
  filePath: string;
  importPath: string;
  importType: 'default' | 'named' | 'namespace' | 'dynamic';
  lineNumber: number;
  columnStart: number;
  columnEnd: number;
}

export interface DependencyGraph {
  [filePath: string]: {
    imports: ImportReference[];
    exports: string[];
    dependents: string[];
    dependencies: string[];
  };
}