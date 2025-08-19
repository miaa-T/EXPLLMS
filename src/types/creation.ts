import { AIAgent } from './index';

export interface FileCreationSuggestion {
  id: string;
  agentId: string;
  timestamp: Date;
  type: 'file' | 'directory';
  targetPath: string;
  name: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  
  // For file creation
  content?: string;
  language?: string;
  template?: string;
  
  // For directory creation
  structure?: DirectoryStructure;
  
  // Analysis results
  analysis: CreationAnalysis;
  
  // Dependencies and impacts
  dependencies?: string[];
  impacts?: FileImpact[];
  
  // Preview data
  preview: CreationPreview;
  
  // Todo list for file creation tasks
  todoList?: CreationTodoList;
}

export interface DirectoryStructure {
  name: string;
  type: 'file' | 'directory';
  content?: string;
  language?: string;
  children?: DirectoryStructure[];
}

export interface CreationAnalysis {
  // Safety checks
  conflicts: ConflictCheck[];
  dependencies: DependencyCheck[];
  naming: NamingValidation;
  
  // Code quality analysis (for files)
  codeQuality?: CodeQualityCheck;
  
  // Project impact
  projectImpact: ProjectImpactAnalysis;
  
  // Recommendations
  recommendations: string[];
  warnings: string[];
  
  // Analysis metadata
  analyzedAt: Date;
  analysisVersion: string;
}

export interface ConflictCheck {
  type: 'existing_file' | 'naming_conflict' | 'path_conflict';
  severity: 'error' | 'warning' | 'info';
  message: string;
  conflictingPath?: string;
  resolution?: string;
}

export interface DependencyCheck {
  type: 'missing_dependency' | 'circular_dependency' | 'version_conflict';
  severity: 'error' | 'warning' | 'info';
  message: string;
  dependencyName: string;
  required?: boolean;
  suggested?: string;
}

export interface NamingValidation {
  isValid: boolean;
  conventions: NamingConvention[];
  suggestions: string[];
}

export interface NamingConvention {
  rule: string;
  matches: boolean;
  severity: 'error' | 'warning' | 'info';
  message: string;
}

export interface CodeQualityCheck {
  syntaxValid: boolean;
  lintIssues: LintIssue[];
  complexity: number;
  maintainability: 'excellent' | 'good' | 'fair' | 'poor';
  testCoverage?: number;
  securityIssues: SecurityIssue[];
}

export interface LintIssue {
  line: number;
  column: number;
  severity: 'error' | 'warning' | 'info';
  message: string;
  rule: string;
}

export interface SecurityIssue {
  type: string;
  severity: 'high' | 'medium' | 'low';
  message: string;
  line?: number;
  recommendation: string;
}

export interface ProjectImpactAnalysis {
  affectedFiles: string[];
  breakingChanges: BreakingChange[];
  performanceImpact: 'positive' | 'neutral' | 'negative';
  bundleSizeImpact: number; // in bytes
  buildTimeImpact: number; // in milliseconds
}

export interface BreakingChange {
  type: string;
  description: string;
  severity: 'major' | 'minor';
  affectedFiles: string[];
  migrationPath?: string;
}

export interface FileImpact {
  filePath: string;
  type: 'import_update' | 'config_change' | 'dependency_add' | 'reference_update';
  description: string;
  required: boolean;
  autoFixable: boolean;
  previewChanges?: string;
}

export interface CreationPreview {
  // Visual preview data
  fileTree: PreviewNode[];
  contentPreview: ContentPreview[];
  
  // Size and complexity metrics
  totalFiles: number;
  totalDirectories: number;
  estimatedSize: number; // in bytes
  
  // Integration preview
  integrationPoints: IntegrationPoint[];
  
  // Before/after comparison
  beforeSnapshot: string[];
  afterSnapshot: string[];
}

export interface PreviewNode {
  name: string;
  type: 'file' | 'directory';
  path: string;
  size?: number;
  isNew: boolean;
  isModified: boolean;
  children?: PreviewNode[];
  language?: string;
  icon?: string;
}

export interface ContentPreview {
  filePath: string;
  language: string;
  content: string;
  lineCount: number;
  characterCount: number;
  preview: string; // First few lines
}

export interface IntegrationPoint {
  type: 'import' | 'export' | 'config' | 'asset' | 'api';
  sourceFile: string;
  targetFile: string;
  description: string;
  impact: 'low' | 'medium' | 'high';
}

export interface CreationError {
  code: string;
  message: string;
  details?: any;
  recoverable: boolean;
  suggestions?: string[];
}

// Todo list for file creation workflow
export interface CreationTodoList {
  id: string;
  title: string;
  description: string;
  items: CreationTodoItem[];
  progress: {
    completed: number;
    total: number;
    percentage: number;
  };
  estimatedTime: number; // in minutes
  priority: 'low' | 'medium' | 'high';
  createdAt: Date;
  updatedAt: Date;
}

export interface CreationTodoItem {
  id: string;
  title: string;
  description: string;
  type: 'file_creation' | 'code_generation' | 'dependency_install' | 'configuration' | 'testing' | 'documentation';
  status: 'pending' | 'in_progress' | 'completed' | 'skipped';
  priority: 'low' | 'medium' | 'high';
  estimatedTime: number; // in minutes
  
  // File-specific properties
  filePath?: string;
  fileName?: string;
  fileContent?: string;
  fileLanguage?: string;
  
  // Dependencies
  dependencies?: string[]; // IDs of other todo items this depends on
  blockedBy?: string[]; // IDs of items blocking this one
  
  // Execution details
  executedAt?: Date;
  executedBy?: string; // agent ID or user
  executionNotes?: string;
  
  // Validation
  validationRules?: TodoValidationRule[];
  isValid?: boolean;
  
  // Auto-execution
  canAutoExecute: boolean;
  autoExecuteConditions?: string[];
}

export interface TodoValidationRule {
  type: 'file_exists' | 'syntax_valid' | 'imports_resolved' | 'tests_pass';
  description: string;
  isRequired: boolean;
  validator?: (item: CreationTodoItem) => Promise<boolean>;
}
