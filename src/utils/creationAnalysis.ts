import { fileSystemManager } from './fileSystem';
import { 
  FileCreationSuggestion, 
  CreationAnalysis, 
  ConflictCheck, 
  DependencyCheck, 
  NamingValidation, 
  CodeQualityCheck,
  ProjectImpactAnalysis,
  CreationPreview,
  PreviewNode,
  ContentPreview,
  IntegrationPoint,
  NamingConvention,
  LintIssue,
  SecurityIssue,
  BreakingChange,
  CreationTodoList,
  CreationTodoItem,
  TodoValidationRule
} from '../types/creation';

export class CreationAnalysisEngine {
  private static instance: CreationAnalysisEngine;
  
  static getInstance(): CreationAnalysisEngine {
    if (!CreationAnalysisEngine.instance) {
      CreationAnalysisEngine.instance = new CreationAnalysisEngine();
    }
    return CreationAnalysisEngine.instance;
  }

  /**
   * Performs comprehensive analysis of a file/directory creation suggestion
   */
  async analyzeCreationSuggestion(
    type: 'file' | 'directory',
    targetPath: string,
    name: string,
    content?: string,
    structure?: any
  ): Promise<CreationAnalysis> {
    console.log(`[CreationAnalysis] Analyzing ${type} creation:`, { targetPath, name });

    const analysis: CreationAnalysis = {
      conflicts: await this.checkConflicts(targetPath, name),
      dependencies: await this.checkDependencies(content, targetPath),
      naming: this.validateNaming(name, type),
      codeQuality: type === 'file' && content ? await this.analyzeCodeQuality(content, name) : undefined,
      projectImpact: await this.analyzeProjectImpact(targetPath, name, content, structure),
      recommendations: [],
      warnings: [],
      analyzedAt: new Date(),
      analysisVersion: '1.0.0'
    };

    // Generate recommendations based on analysis
    analysis.recommendations = this.generateRecommendations(analysis);
    analysis.warnings = this.generateWarnings(analysis);

    return analysis;
  }

  /**
   * Creates a comprehensive preview of the creation
   */
  async createPreview(
    type: 'file' | 'directory',
    targetPath: string,
    name: string,
    content?: string,
    structure?: any
  ): Promise<CreationPreview> {
    console.log(`[CreationAnalysis] Creating preview for ${type}:`, name);

    const fullPath = `${targetPath}/${name}`;
    const fileTree = await this.generatePreviewTree(fullPath, type, structure);
    const contentPreviews = await this.generateContentPreviews(fullPath, content, structure);
    const integrationPoints = await this.findIntegrationPoints(fullPath, content, structure);

    // Get current project snapshot for before/after comparison
    const currentTree = fileSystemManager.getFileTree();
    const beforeSnapshot = this.treeToStringArray(currentTree);
    const afterSnapshot = [...beforeSnapshot];
    
    // Add new items to after snapshot
    if (type === 'file') {
      afterSnapshot.push(fullPath);
    } else if (structure) {
      this.addStructureToSnapshot(afterSnapshot, fullPath, structure);
    }

    return {
      fileTree,
      contentPreview: contentPreviews,
      totalFiles: this.countFiles(fileTree),
      totalDirectories: this.countDirectories(fileTree),
      estimatedSize: this.calculateEstimatedSize(contentPreviews),
      integrationPoints,
      beforeSnapshot,
      afterSnapshot: afterSnapshot.sort()
    };
  }

  /**
   * Generate a todo list for file creation tasks
   */
  async generateCreationTodoList(
    type: 'file' | 'directory',
    targetPath: string,
    name: string,
    content?: string,
    structure?: any,
    reason?: string
  ): Promise<CreationTodoList> {
    console.log(`[CreationAnalysis] Generating todo list for ${type} creation:`, name);

    const todoId = `todo_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const fullPath = `${targetPath}/${name}`;
    const items: CreationTodoItem[] = [];
    
    // Generate todo items based on the creation type
    if (type === 'file') {
      items.push(...this.generateFileTodoItems(fullPath, name, content, reason));
    } else if (structure) {
      items.push(...this.generateStructureTodoItems(fullPath, structure, reason));
    }

    // Add dependency resolution items if needed
    if (content) {
      const dependencyItems = await this.generateDependencyTodoItems(content, fullPath);
      items.push(...dependencyItems);
    }

    // Add testing and validation items
    const validationItems = this.generateValidationTodoItems(type, fullPath, content);
    items.push(...validationItems);

    // Calculate progress and estimates
    const totalItems = items.length;
    const completedItems = items.filter(item => item.status === 'completed').length;
    const estimatedTime = items.reduce((total, item) => total + item.estimatedTime, 0);
    
    // Determine priority based on complexity and dependencies
    const priority = this.determineTodoListPriority(items, content, structure);

    return {
      id: todoId,
      title: `Create ${type === 'file' ? 'File' : 'Directory'}: ${name}`,
      description: reason || `Todo list for creating ${type} at ${fullPath}`,
      items,
      progress: {
        completed: completedItems,
        total: totalItems,
        percentage: totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0
      },
      estimatedTime,
      priority,
      createdAt: new Date(),
      updatedAt: new Date()
    };
  }

  private async checkConflicts(targetPath: string, name: string): Promise<ConflictCheck[]> {
    const conflicts: ConflictCheck[] = [];
    const fullPath = `${targetPath}/${name}`;

    try {
      // Check if file/directory already exists
      const exists = await this.pathExists(fullPath);
      if (exists) {
        conflicts.push({
          type: 'existing_file',
          severity: 'error',
          message: `A file or directory already exists at path: ${fullPath}`,
          conflictingPath: fullPath,
          resolution: 'Choose a different name or path'
        });
      }

      // Check for case-insensitive conflicts
      const parentDir = await this.getDirectoryContents(targetPath);
      const similarNames = parentDir.filter(item => 
        item.toLowerCase() === name.toLowerCase() && item !== name
      );
      
      if (similarNames.length > 0) {
        conflicts.push({
          type: 'naming_conflict',
          severity: 'warning',
          message: `Similar file names found: ${similarNames.join(', ')}`,
          resolution: 'Consider using a more distinctive name'
        });
      }

      // Check path length limits
      if (fullPath.length > 260) {
        conflicts.push({
          type: 'path_conflict',
          severity: 'warning',
          message: 'Path length exceeds recommended limit (260 characters)',
          resolution: 'Use shorter file/directory names'
        });
      }

    } catch (error) {
      console.error('Error checking conflicts:', error);
    }

    return conflicts;
  }

  private async checkDependencies(content?: string, targetPath?: string): Promise<DependencyCheck[]> {
    const dependencies: DependencyCheck[] = [];
    
    if (!content) return dependencies;

    try {
      // Extract imports from content
      const imports = this.extractImports(content);
      
      for (const importPath of imports) {
        const resolved = await this.resolveImport(importPath, targetPath);
        
        if (!resolved.exists) {
          dependencies.push({
            type: 'missing_dependency',
            severity: resolved.isExternal ? 'warning' : 'error',
            message: `Missing dependency: ${importPath}`,
            dependencyName: importPath,
            required: !resolved.isExternal,
            suggested: resolved.suggestion
          });
        }
      }

      // Check for circular dependencies
      const circularDeps = await this.detectCircularDependencies(content, targetPath);
      dependencies.push(...circularDeps);

    } catch (error) {
      console.error('Error checking dependencies:', error);
    }

    return dependencies;
  }

  private validateNaming(name: string, type: 'file' | 'directory'): NamingValidation {
    const conventions: NamingConvention[] = [];
    
    // Check basic naming rules
    const validCharRegex = /^[a-zA-Z0-9._-]+$/;
    conventions.push({
      rule: 'Valid characters only (a-z, A-Z, 0-9, ., _, -)',
      matches: validCharRegex.test(name),
      severity: 'error',
      message: validCharRegex.test(name) ? 
        'Uses valid characters' : 
        'Contains invalid characters. Use only letters, numbers, dots, underscores, and hyphens.'
    });

    // Check for reserved names
    const reservedNames = ['con', 'prn', 'aux', 'nul', 'com1', 'com2', 'lpt1', 'lpt2'];
    const isReserved = reservedNames.includes(name.toLowerCase());
    conventions.push({
      rule: 'Not a reserved system name',
      matches: !isReserved,
      severity: 'error',
      message: isReserved ? 
        `"${name}" is a reserved system name` : 
        'Name is not reserved'
    });

    // Check naming conventions based on type and extension
    if (type === 'file') {
      const extension = name.split('.').pop()?.toLowerCase();
      
      if (extension === 'tsx' || extension === 'jsx') {
        const pascalCase = /^[A-Z][a-zA-Z0-9]*\.(tsx|jsx)$/;
        conventions.push({
          rule: 'React components should use PascalCase',
          matches: pascalCase.test(name),
          severity: 'warning',
          message: pascalCase.test(name) ? 
            'Follows React component naming convention' : 
            'React components should start with a capital letter'
        });
      }
      
      if (extension === 'test.ts' || extension === 'test.js' || extension === 'spec.ts' || extension === 'spec.js') {
        const testNaming = /^[a-zA-Z0-9._-]+\.(test|spec)\.(ts|js)$/;
        conventions.push({
          rule: 'Test files should follow naming convention',
          matches: testNaming.test(name),
          severity: 'info',
          message: testNaming.test(name) ? 
            'Follows test file naming convention' : 
            'Consider using .test.js or .spec.js naming pattern'
        });
      }
    }

    const isValid = conventions.every(c => c.severity !== 'error' || c.matches);
    const suggestions = this.generateNamingSuggestions(name, type, conventions);

    return {
      isValid,
      conventions,
      suggestions
    };
  }

  private async analyzeCodeQuality(content: string, fileName: string): Promise<CodeQualityCheck> {
    const language = this.getLanguageFromFileName(fileName);
    
    // Basic syntax validation
    const syntaxValid = await this.validateSyntax(content, language);
    
    // Lint analysis
    const lintIssues = await this.performLinting(content, language);
    
    // Complexity analysis
    const complexity = this.calculateComplexity(content, language);
    
    // Maintainability assessment
    const maintainability = this.assessMaintainability(complexity, content.split('\n').length, lintIssues.length);
    
    // Security analysis
    const securityIssues = await this.analyzeSecurityIssues(content, language);

    return {
      syntaxValid,
      lintIssues,
      complexity,
      maintainability,
      securityIssues
    };
  }

  private async analyzeProjectImpact(
    targetPath: string,
    name: string,
    content?: string,
    structure?: any
  ): Promise<ProjectImpactAnalysis> {
    const affectedFiles: string[] = [];
    const breakingChanges: BreakingChange[] = [];
    
    // Analyze potential file impacts
    if (content) {
      const imports = this.extractImports(content);
      const exports = this.extractExports(content);
      
      // Find files that might need to import this new file
      const potentialImporters = await this.findPotentialImporters(name, exports);
      affectedFiles.push(...potentialImporters);
    }

    // Estimate bundle size impact
    const bundleSizeImpact = this.estimateBundleSizeImpact(content, structure);
    
    // Estimate build time impact
    const buildTimeImpact = this.estimateBuildTimeImpact(content, structure);
    
    // Determine performance impact
    const performanceImpact = this.assessPerformanceImpact(content, structure);

    return {
      affectedFiles,
      breakingChanges,
      performanceImpact,
      bundleSizeImpact,
      buildTimeImpact
    };
  }

  private async generatePreviewTree(
    fullPath: string,
    type: 'file' | 'directory',
    structure?: any
  ): Promise<PreviewNode[]> {
    const tree: PreviewNode[] = [];
    
    if (type === 'file') {
      tree.push({
        name: fullPath.split('/').pop() || '',
        type: 'file',
        path: fullPath,
        isNew: true,
        isModified: false,
        language: this.getLanguageFromPath(fullPath)
      });
    } else if (structure) {
      tree.push(this.structureToPreviewNode(fullPath, structure));
    }

    return tree;
  }

  private async generateContentPreviews(
    fullPath: string,
    content?: string,
    structure?: any
  ): Promise<ContentPreview[]> {
    const previews: ContentPreview[] = [];
    
    if (content) {
      const language = this.getLanguageFromPath(fullPath);
      const lines = content.split('\n');
      
      previews.push({
        filePath: fullPath,
        language,
        content,
        lineCount: lines.length,
        characterCount: content.length,
        preview: lines.slice(0, 10).join('\n') + (lines.length > 10 ? '\n...' : '')
      });
    } else if (structure) {
      this.extractContentFromStructure(structure, fullPath, previews);
    }

    return previews;
  }

  private async findIntegrationPoints(
    fullPath: string,
    content?: string,
    structure?: any
  ): Promise<IntegrationPoint[]> {
    const integrationPoints: IntegrationPoint[] = [];
    
    if (content) {
      // Find imports (what this file depends on)
      const imports = this.extractImports(content);
      for (const importPath of imports) {
        integrationPoints.push({
          type: 'import',
          sourceFile: fullPath,
          targetFile: importPath,
          description: `Imports from ${importPath}`,
          impact: 'medium'
        });
      }
      
      // Find exports (what other files might import from this)
      const exports = this.extractExports(content);
      if (exports.length > 0) {
        integrationPoints.push({
          type: 'export',
          sourceFile: fullPath,
          targetFile: '*',
          description: `Exports: ${exports.join(', ')}`,
          impact: 'high'
        });
      }
    }

    return integrationPoints;
  }

  // Helper methods
  private async pathExists(path: string): Promise<boolean> {
    try {
      // Use a public method or check if the file exists in the file tree
      const tree = fileSystemManager.getFileTree();
      const node = this.findNodeByPath(tree, path);
      return !!node;
    } catch {
      return false;
    }
  }

  private async getDirectoryContents(path: string): Promise<string[]> {
    try {
      const tree = fileSystemManager.getFileTree();
      const node = this.findNodeByPath(tree, path);
      return node?.children?.map((child: any) => child.name) || [];
    } catch {
      return [];
    }
  }

  private findNodeByPath(node: any, path: string): any {
    if (node.path === path) return node;
    if (node.children) {
      for (const child of node.children) {
        const found = this.findNodeByPath(child, path);
        if (found) return found;
      }
    }
    return null;
  }

  private extractImports(content: string): string[] {
    const imports: string[] = [];
    
    // ES6 imports
    const es6ImportRegex = /import.*?from\s+['"`]([^'"`]+)['"`]/g;
    let match;
    while ((match = es6ImportRegex.exec(content)) !== null) {
      imports.push(match[1]);
    }
    
    // CommonJS requires
    const requireRegex = /require\(\s*['"`]([^'"`]+)['"`]\s*\)/g;
    while ((match = requireRegex.exec(content)) !== null) {
      imports.push(match[1]);
    }
    
    return imports;
  }

  private extractExports(content: string): string[] {
    const exports: string[] = [];
    
    // Named exports
    const namedExportRegex = /export\s+(?:const|let|var|function|class)\s+([a-zA-Z_$][a-zA-Z0-9_$]*)/g;
    let match;
    while ((match = namedExportRegex.exec(content)) !== null) {
      exports.push(match[1]);
    }
    
    // Export statements
    const exportStatementRegex = /export\s*{\s*([^}]+)\s*}/g;
    while ((match = exportStatementRegex.exec(content)) !== null) {
      const exportList = match[1].split(',').map(e => e.trim().split(/\s+as\s+/)[0]);
      exports.push(...exportList);
    }
    
    // Default export
    if (/export\s+default/.test(content)) {
      exports.push('default');
    }
    
    return exports;
  }

  private async resolveImport(importPath: string, basePath?: string): Promise<{
    exists: boolean;
    isExternal: boolean;
    suggestion?: string;
  }> {
    // Check if it's an external dependency
    if (!importPath.startsWith('.') && !importPath.startsWith('/')) {
      return { exists: true, isExternal: true };
    }
    
    // Try to resolve relative import
    try {
      // This is a simplified resolution - in a real implementation,
      // you'd want to follow Node.js module resolution rules
      const resolved = await this.pathExists(importPath);
      return { exists: resolved, isExternal: false };
    } catch {
      return { exists: false, isExternal: false, suggestion: 'Check the import path' };
    }
  }

  private async detectCircularDependencies(content?: string, targetPath?: string): Promise<DependencyCheck[]> {
    // Simplified circular dependency detection
    // In a real implementation, you'd build a dependency graph
    return [];
  }

  private generateNamingSuggestions(name: string, type: 'file' | 'directory', conventions: NamingConvention[]): string[] {
    const suggestions: string[] = [];
    
    const failedConventions = conventions.filter(c => !c.matches && c.severity !== 'info');
    
    if (failedConventions.some(c => c.rule.includes('PascalCase'))) {
      const pascalCase = name.charAt(0).toUpperCase() + name.slice(1);
      suggestions.push(pascalCase);
    }
    
    if (failedConventions.some(c => c.rule.includes('camelCase'))) {
      const camelCase = name.charAt(0).toLowerCase() + name.slice(1);
      suggestions.push(camelCase);
    }
    
    if (failedConventions.some(c => c.rule.includes('kebab-case'))) {
      const kebabCase = name.replace(/([A-Z])/g, '-$1').toLowerCase();
      suggestions.push(kebabCase);
    }
    
    return suggestions;
  }

  private getLanguageFromFileName(fileName: string): string {
    const extension = fileName.split('.').pop()?.toLowerCase();
    const languageMap: { [key: string]: string } = {
      'js': 'javascript',
      'jsx': 'javascript',
      'ts': 'typescript',
      'tsx': 'typescript',
      'py': 'python',
      'css': 'css',
      'html': 'html',
      'json': 'json',
      'md': 'markdown'
    };
    return languageMap[extension || ''] || 'plaintext';
  }

  private getLanguageFromPath(path: string): string {
    return this.getLanguageFromFileName(path.split('/').pop() || '');
  }

  private async validateSyntax(content: string, language: string): Promise<boolean> {
    try {
      switch (language) {
        case 'json':
          JSON.parse(content);
          return true;
        case 'javascript':
        case 'typescript':
          // In a real implementation, you'd use a proper parser like Babel or TypeScript
          // For now, just check for basic syntax issues
          return !content.includes('SyntaxError');
        default:
          return true;
      }
    } catch {
      return false;
    }
  }

  private async performLinting(content: string, language: string): Promise<LintIssue[]> {
    // Simplified linting - in a real implementation, you'd integrate with ESLint, TSLint, etc.
    const issues: LintIssue[] = [];
    
    const lines = content.split('\n');
    lines.forEach((line, index) => {
      // Check for common issues
      if (line.includes('console.log')) {
        issues.push({
          line: index + 1,
          column: line.indexOf('console.log') + 1,
          severity: 'warning',
          message: 'Unexpected console statement',
          rule: 'no-console'
        });
      }
      
      if (line.includes('debugger')) {
        issues.push({
          line: index + 1,
          column: line.indexOf('debugger') + 1,
          severity: 'error',
          message: 'Unexpected debugger statement',
          rule: 'no-debugger'
        });
      }
    });
    
    return issues;
  }

  private calculateComplexity(content: string, language: string): number {
    // Simplified cyclomatic complexity calculation
    const complexityKeywords = [
      'if', 'else', 'while', 'for', 'switch', 'case', 'catch', 'try',
      '&&', '||', '?', ':'
    ];
    
    let complexity = 1; // Base complexity
    
    for (const keyword of complexityKeywords) {
      const regex = new RegExp(`\\b${keyword}\\b`, 'g');
      const matches = content.match(regex);
      if (matches) {
        complexity += matches.length;
      }
    }
    
    return complexity;
  }

  private assessMaintainability(complexity: number, lines: number, lintIssues: number): 'excellent' | 'good' | 'fair' | 'poor' {
    const score = Math.max(0, 100 - (complexity * 2) - (lines / 10) - (lintIssues * 5));
    
    if (score >= 80) return 'excellent';
    if (score >= 60) return 'good';
    if (score >= 40) return 'fair';
    return 'poor';
  }

  private async analyzeSecurityIssues(content: string, language: string): Promise<SecurityIssue[]> {
    const issues: SecurityIssue[] = [];
    
    // Check for common security issues
    const securityPatterns = [
      {
        pattern: /eval\s*\(/g,
        type: 'Code Injection',
        severity: 'high' as const,
        message: 'Use of eval() can lead to code injection vulnerabilities',
        recommendation: 'Avoid using eval(). Use safer alternatives like JSON.parse() for data parsing.'
      },
      {
        pattern: /innerHTML\s*=/g,
        type: 'XSS',
        severity: 'medium' as const,
        message: 'Direct innerHTML assignment can lead to XSS vulnerabilities',
        recommendation: 'Use textContent or properly sanitize HTML content.'
      },
      {
        pattern: /document\.write\s*\(/g,
        type: 'XSS',
        severity: 'medium' as const,
        message: 'document.write() can lead to XSS vulnerabilities',
        recommendation: 'Use modern DOM manipulation methods instead.'
      }
    ];
    
    for (const pattern of securityPatterns) {
      let match;
      while ((match = pattern.pattern.exec(content)) !== null) {
        const line = content.substring(0, match.index).split('\n').length;
        issues.push({
          type: pattern.type,
          severity: pattern.severity,
          message: pattern.message,
          line,
          recommendation: pattern.recommendation
        });
      }
    }
    
    return issues;
  }

  private async findPotentialImporters(fileName: string, exports: string[]): Promise<string[]> {
    // In a real implementation, you'd scan all files in the project
    // For now, return empty array
    return [];
  }

  private estimateBundleSizeImpact(content?: string, structure?: any): number {
    if (content) {
      return content.length;
    }
    if (structure) {
      // Estimate based on structure complexity
      return this.calculateStructureSize(structure);
    }
    return 0;
  }

  private estimateBuildTimeImpact(content?: string, structure?: any): number {
    // Simplified build time estimation (in milliseconds)
    const baseTime = 10;
    const contentFactor = content ? Math.floor(content.length / 1000) : 0;
    const structureFactor = structure ? this.countStructureItems(structure) * 5 : 0;
    
    return baseTime + contentFactor + structureFactor;
  }

  private assessPerformanceImpact(content?: string, structure?: any): 'positive' | 'neutral' | 'negative' {
    // Simplified performance impact assessment
    if (content && (content.includes('performance') || content.includes('optimize'))) {
      return 'positive';
    }
    if (content && content.length > 10000) {
      return 'negative';
    }
    return 'neutral';
  }

  private structureToPreviewNode(basePath: string, structure: any): PreviewNode {
    const node: PreviewNode = {
      name: structure.name,
      type: structure.type,
      path: `${basePath}/${structure.name}`,
      isNew: true,
      isModified: false,
      language: structure.language
    };
    
    if (structure.children) {
      node.children = structure.children.map((child: any) => 
        this.structureToPreviewNode(node.path, child)
      );
    }
    
    return node;
  }

  private extractContentFromStructure(structure: any, basePath: string, previews: ContentPreview[]): void {
    if (structure.type === 'file' && structure.content) {
      const filePath = `${basePath}/${structure.name}`;
      const language = this.getLanguageFromPath(filePath);
      const lines = structure.content.split('\n');
      
      previews.push({
        filePath,
        language,
        content: structure.content,
        lineCount: lines.length,
        characterCount: structure.content.length,
        preview: lines.slice(0, 10).join('\n') + (lines.length > 10 ? '\n...' : '')
      });
    }
    
    if (structure.children) {
      for (const child of structure.children) {
        this.extractContentFromStructure(child, `${basePath}/${structure.name}`, previews);
      }
    }
  }

  private countFiles(tree: PreviewNode[]): number {
    let count = 0;
    for (const node of tree) {
      if (node.type === 'file') {
        count++;
      }
      if (node.children) {
        count += this.countFiles(node.children);
      }
    }
    return count;
  }

  private countDirectories(tree: PreviewNode[]): number {
    let count = 0;
    for (const node of tree) {
      if (node.type === 'directory') {
        count++;
      }
      if (node.children) {
        count += this.countDirectories(node.children);
      }
    }
    return count;
  }

  private calculateEstimatedSize(previews: ContentPreview[]): number {
    return previews.reduce((total, preview) => total + preview.characterCount, 0);
  }

  private treeToStringArray(tree: any): string[] {
    const result: string[] = [];
    
    const traverse = (node: any) => {
      result.push(node.path);
      if (node.children) {
        node.children.forEach(traverse);
      }
    };
    
    if (tree) {
      traverse(tree);
    }
    
    return result.sort();
  }

  private addStructureToSnapshot(snapshot: string[], basePath: string, structure: any): void {
    const fullPath = `${basePath}/${structure.name}`;
    snapshot.push(fullPath);
    
    if (structure.children) {
      for (const child of structure.children) {
        this.addStructureToSnapshot(snapshot, fullPath, child);
      }
    }
  }

  private calculateStructureSize(structure: any): number {
    let size = 0;
    
    if (structure.content) {
      size += structure.content.length;
    }
    
    if (structure.children) {
      for (const child of structure.children) {
        size += this.calculateStructureSize(child);
      }
    }
    
    return size;
  }

  private countStructureItems(structure: any): number {
    let count = 1;
    
    if (structure.children) {
      for (const child of structure.children) {
        count += this.countStructureItems(child);
      }
    }
    
    return count;
  }

  private generateRecommendations(analysis: CreationAnalysis): string[] {
    const recommendations: string[] = [];
    
    // Add recommendations based on analysis results
    if (analysis.conflicts.some(c => c.severity === 'error')) {
      recommendations.push('Resolve naming conflicts before proceeding');
    }
    
    if (analysis.dependencies.some(d => d.severity === 'error')) {
      recommendations.push('Ensure all required dependencies are available');
    }
    
    if (analysis.codeQuality && analysis.codeQuality.maintainability === 'poor') {
      recommendations.push('Consider refactoring to improve code maintainability');
    }
    
    if (analysis.codeQuality && analysis.codeQuality.complexity > 10) {
      recommendations.push('High complexity detected - consider breaking into smaller functions');
    }
    
    if (analysis.codeQuality && analysis.codeQuality.securityIssues.length > 0) {
      recommendations.push('Address security issues before deployment');
    }
    
    return recommendations;
  }

  private generateWarnings(analysis: CreationAnalysis): string[] {
    const warnings: string[] = [];
    
    if (analysis.conflicts.some(c => c.severity === 'warning')) {
      warnings.push('Potential naming conflicts detected');
    }
    
    if (analysis.projectImpact.bundleSizeImpact > 100000) {
      warnings.push('Large bundle size impact detected');
    }
    
    if (analysis.projectImpact.buildTimeImpact > 1000) {
      warnings.push('Significant build time impact expected');
    }
    
    return warnings;
  }

  // Todo list generation helper methods
  private generateFileTodoItems(filePath: string, fileName: string, content?: string, reason?: string): CreationTodoItem[] {
    const items: CreationTodoItem[] = [];
    const itemIdBase = `item_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
    
    // Step 1: Create file with minimalistic name
    const minimalName = this.generateMinimalFileName(fileName);
    items.push({
      id: `${itemIdBase}_1`,
      title: 'Create file with minimalistic name',
      description: `Create the file "${minimalName}" at the target location`,
      type: 'file_creation',
      status: 'pending',
      priority: 'high',
      estimatedTime: 1,
      filePath,
      fileName: minimalName,
      fileLanguage: this.getLanguageFromFileName(fileName),
      canAutoExecute: true,
      autoExecuteConditions: ['no_conflicts', 'valid_path'],
      validationRules: [
        {
          type: 'file_exists',
          description: 'Verify file was created successfully',
          isRequired: true
        }
      ]
    });

    // Step 2: Copy generated code into the file
    if (content) {
      items.push({
        id: `${itemIdBase}_2`,
        title: 'Copy generated code into file',
        description: 'Copy the generated code content into the created file',
        type: 'code_generation',
        status: 'pending',
        priority: 'high',
        estimatedTime: 2,
        filePath,
        fileName: minimalName,
        fileContent: content,
        fileLanguage: this.getLanguageFromFileName(fileName),
        dependencies: [`${itemIdBase}_1`],
        canAutoExecute: true,
        autoExecuteConditions: ['file_exists', 'content_valid'],
        validationRules: [
          {
            type: 'syntax_valid',
            description: 'Ensure code syntax is valid',
            isRequired: true
          }
        ]
      });

      // Step 3: Validate imports and dependencies
      const imports = this.extractImports(content);
      if (imports.length > 0) {
        items.push({
          id: `${itemIdBase}_3`,
          title: 'Validate imports and dependencies',
          description: `Ensure all imports (${imports.length} found) are properly resolved`,
          type: 'dependency_install',
          status: 'pending',
          priority: 'medium',
          estimatedTime: 3,
          dependencies: [`${itemIdBase}_2`],
          canAutoExecute: false,
          validationRules: [
            {
              type: 'imports_resolved',
              description: 'All imports should be resolvable',
              isRequired: true
            }
          ]
        });
      }

      // Step 4: Format and optimize code
      items.push({
        id: `${itemIdBase}_4`,
        title: 'Format and optimize code',
        description: 'Apply code formatting and basic optimizations',
        type: 'configuration',
        status: 'pending',
        priority: 'low',
        estimatedTime: 1,
        dependencies: [`${itemIdBase}_2`],
        canAutoExecute: true,
        autoExecuteConditions: ['syntax_valid']
      });
    }

    // Step 5: Add to version control (if applicable)
    items.push({
      id: `${itemIdBase}_5`,
      title: 'Add file to version control',
      description: 'Stage the new file for version control',
      type: 'configuration',
      status: 'pending',
      priority: 'low',
      estimatedTime: 1,
      dependencies: content ? [`${itemIdBase}_2`] : [`${itemIdBase}_1`],
      canAutoExecute: true,
      autoExecuteConditions: ['file_exists', 'git_available']
    });

    return items;
  }

  private generateStructureTodoItems(basePath: string, structure: any, reason?: string): CreationTodoItem[] {
    const items: CreationTodoItem[] = [];
    const itemIdBase = `struct_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
    
    // Create directory structure first
    items.push({
      id: `${itemIdBase}_dir`,
      title: `Create directory: ${structure.name}`,
      description: `Create the directory structure for ${structure.name}`,
      type: 'file_creation',
      status: 'pending',
      priority: 'high',
      estimatedTime: 1,
      filePath: `${basePath}/${structure.name}`,
      canAutoExecute: true,
      autoExecuteConditions: ['no_conflicts', 'valid_path']
    });

    // Process all files in the structure
    if (structure.children) {
      this.processStructureChildren(structure.children, basePath + '/' + structure.name, items, itemIdBase);
    }

    return items;
  }

  private processStructureChildren(children: any[], basePath: string, items: CreationTodoItem[], itemIdBase: string): void {
    children.forEach((child, index) => {
      const childItemId = `${itemIdBase}_child_${index}`;
      
      if (child.type === 'directory') {
        items.push({
          id: `${childItemId}_dir`,
          title: `Create directory: ${child.name}`,
          description: `Create subdirectory ${child.name}`,
          type: 'file_creation',
          status: 'pending',
          priority: 'medium',
          estimatedTime: 1,
          filePath: `${basePath}/${child.name}`,
          dependencies: [`${itemIdBase}_dir`],
          canAutoExecute: true
        });

        if (child.children) {
          this.processStructureChildren(child.children, `${basePath}/${child.name}`, items, childItemId);
        }
      } else if (child.type === 'file') {
        const minimalName = this.generateMinimalFileName(child.name);
        
        items.push({
          id: `${childItemId}_file`,
          title: `Create file: ${minimalName}`,
          description: `Create file ${minimalName} with generated content`,
          type: 'file_creation',
          status: 'pending',
          priority: 'high',
          estimatedTime: 2,
          filePath: `${basePath}/${minimalName}`,
          fileName: minimalName,
          fileContent: child.content,
          fileLanguage: child.language || this.getLanguageFromFileName(child.name),
          dependencies: [`${itemIdBase}_dir`],
          canAutoExecute: true,
          autoExecuteConditions: ['directory_exists', 'no_conflicts']
        });
      }
    });
  }

  private async generateDependencyTodoItems(content: string, filePath: string): Promise<CreationTodoItem[]> {
    const items: CreationTodoItem[] = [];
    const imports = this.extractImports(content);
    const itemIdBase = `dep_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;

    for (let i = 0; i < imports.length; i++) {
      const importPath = imports[i];
      const resolved = await this.resolveImport(importPath, filePath);
      
      if (!resolved.exists && resolved.isExternal) {
        items.push({
          id: `${itemIdBase}_${i}`,
          title: `Install dependency: ${importPath}`,
          description: `Install the external dependency "${importPath}"`,
          type: 'dependency_install',
          status: 'pending',
          priority: 'medium',
          estimatedTime: 2,
          canAutoExecute: false, // External dependencies usually require manual review
          validationRules: [
            {
              type: 'imports_resolved',
              description: `Verify ${importPath} is available`,
              isRequired: true
            }
          ]
        });
      } else if (!resolved.exists && !resolved.isExternal) {
        items.push({
          id: `${itemIdBase}_${i}`,
          title: `Create missing file: ${importPath}`,
          description: `Create the missing local dependency file "${importPath}"`,
          type: 'file_creation',
          status: 'pending',
          priority: 'high',
          estimatedTime: 5,
          filePath: importPath,
          canAutoExecute: false, // Missing local files need manual creation
          validationRules: [
            {
              type: 'file_exists',
              description: `Verify ${importPath} exists`,
              isRequired: true
            }
          ]
        });
      }
    }

    return items;
  }

  private generateValidationTodoItems(type: 'file' | 'directory', filePath: string, content?: string): CreationTodoItem[] {
    const items: CreationTodoItem[] = [];
    const itemIdBase = `val_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;

    // Basic validation for all types
    items.push({
      id: `${itemIdBase}_basic`,
      title: 'Basic validation checks',
      description: `Verify ${type} was created successfully and is accessible`,
      type: 'testing',
      status: 'pending',
      priority: 'medium',
      estimatedTime: 1,
      canAutoExecute: true,
      autoExecuteConditions: ['file_exists'],
      validationRules: [
        {
          type: 'file_exists',
          description: `${type} should exist at the specified path`,
          isRequired: true
        }
      ]
    });

    // Code-specific validation
    if (content && type === 'file') {
      const language = this.getLanguageFromPath(filePath);
      
      items.push({
        id: `${itemIdBase}_syntax`,
        title: 'Syntax validation',
        description: 'Validate code syntax and basic structure',
        type: 'testing',
        status: 'pending',
        priority: 'high',
        estimatedTime: 2,
        canAutoExecute: true,
        validationRules: [
          {
            type: 'syntax_valid',
            description: 'Code should have valid syntax',
            isRequired: true
          }
        ]
      });

      // Language-specific validations
      if (language === 'typescript' || language === 'javascript') {
        items.push({
          id: `${itemIdBase}_imports`,
          title: 'Import validation',
          description: 'Verify all imports can be resolved',
          type: 'testing',
          status: 'pending',
          priority: 'medium',
          estimatedTime: 3,
          canAutoExecute: true,
          validationRules: [
            {
              type: 'imports_resolved',
              description: 'All imports should be resolvable',
              isRequired: false
            }
          ]
        });
      }
    }

    return items;
  }

  private determineTodoListPriority(items: CreationTodoItem[], content?: string, structure?: any): 'low' | 'medium' | 'high' {
    // Count high priority items
    const highPriorityCount = items.filter(item => item.priority === 'high').length;
    const totalItems = items.length;
    
    // Check for complex content or structure
    const hasComplexContent = content && content.length > 5000;
    const hasComplexStructure = structure && this.countStructureItems(structure) > 10;
    
    // Check for external dependencies
    const hasExternalDeps = content && this.extractImports(content).some(imp => 
      !imp.startsWith('.') && !imp.startsWith('/')
    );

    // Determine overall priority
    if (highPriorityCount > 3 || hasComplexContent || hasComplexStructure || hasExternalDeps) {
      return 'high';
    } else if (highPriorityCount > 1 || totalItems > 5) {
      return 'medium';
    } else {
      return 'low';
    }
  }

  private generateMinimalFileName(originalName: string): string {
    // Generate a minimal but descriptive filename
    const parts = originalName.split('.');
    const extension = parts.length > 1 ? parts.pop() : '';
    let baseName = parts.join('.');
    
    // Remove common prefixes/suffixes and make more minimal
    baseName = baseName
      .replace(/^(new|create|add|make)[-_]?/i, '')
      .replace(/[-_]?(new|create|add|make)$/i, '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');
    
    // If name is too short, use first 3-5 chars of original
    if (baseName.length < 3) {
      baseName = originalName.replace(/[^a-zA-Z0-9]/g, '').substring(0, 5).toLowerCase();
    }
    
    // If still too short, use 'file' as fallback
    if (baseName.length < 3) {
      baseName = 'file';
    }
    
    return extension ? `${baseName}.${extension}` : baseName;
  }
}

export const creationAnalysisEngine = CreationAnalysisEngine.getInstance();
