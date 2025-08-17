import express from 'express';
import path from 'path';
import fs from 'fs/promises';

const router = express.Router();

// Base directory for projects (in production, this would be user-specific)
const PROJECTS_BASE = process.env.PROJECTS_PATH || './projects';

// Ensure projects directory exists
async function ensureProjectsDir() {
  try {
    await fs.access(PROJECTS_BASE);
  } catch {
    await fs.mkdir(PROJECTS_BASE, { recursive: true });
  }
}

// Initialize
ensureProjectsDir();

// Utility functions
function sanitizePath(filePath) {
  // Remove any path traversal attempts
  return path.normalize(filePath).replace(/^(\.\.[\/\\])+/, '');
}

function getProjectPath(projectId, filePath = '') {
  const sanitizedProject = sanitizePath(projectId);
  const sanitizedFile = sanitizePath(filePath);
  return path.join(PROJECTS_BASE, sanitizedProject, sanitizedFile);
}

async function getFileStats(filePath) {
  try {
    const stats = await fs.stat(filePath);
    return {
      size: stats.size,
      lastModified: stats.mtime,
      isDirectory: stats.isDirectory(),
      isFile: stats.isFile(),
    };
  } catch {
    return null;
  }
}

// Get project file tree
router.get('/projects/:projectId/files', async (req, res) => {
  try {
    const { projectId } = req.params;
    const projectPath = getProjectPath(projectId);
    
    async function buildFileTree(dirPath, relativePath = '') {
      const stats = await getFileStats(dirPath);
      if (!stats) return null;

      const name = path.basename(dirPath);
      const node = {
        id: relativePath || '/',
        name: name || projectId,
        path: relativePath || '/',
        type: stats.isDirectory ? 'directory' : 'file',
        size: stats.size,
        lastModified: stats.lastModified,
        children: stats.isDirectory ? [] : undefined,
      };

      if (stats.isDirectory) {
        try {
          const entries = await fs.readdir(dirPath);
          
          for (const entry of entries) {
            // Skip hidden files and node_modules
            if (entry.startsWith('.') || entry === 'node_modules') continue;
            
            const entryPath = path.join(dirPath, entry);
            const entryRelativePath = relativePath ? `${relativePath}/${entry}` : entry;
            
            const childNode = await buildFileTree(entryPath, entryRelativePath);
            if (childNode) {
              node.children.push(childNode);
            }
          }

          // Sort children: directories first, then files, both alphabetically
          node.children.sort((a, b) => {
            if (a.type !== b.type) {
              return a.type === 'directory' ? -1 : 1;
            }
            return a.name.localeCompare(b.name);
          });
        } catch (error) {
          console.error(`Error reading directory ${dirPath}:`, error);
        }
      }

      return node;
    }

    const fileTree = await buildFileTree(projectPath);
    
    if (!fileTree) {
      return res.status(404).json({ error: 'Project not found' });
    }

    res.json(fileTree);
  } catch (error) {
    console.error('Error getting file tree:', error);
    res.status(500).json({ error: 'Failed to get file tree' });
  }
});

// Get file content - using a more specific route pattern
router.get('/projects/:projectId/file', async (req, res) => {
  try {
    const { projectId } = req.params;
    const filePath = req.query.path; // Get file path from query parameter
    
    if (!filePath) {
      return res.status(400).json({ error: 'File path is required as query parameter' });
    }
    
    const fullPath = getProjectPath(projectId, filePath);
    
    const stats = await getFileStats(fullPath);
    if (!stats || !stats.isFile) {
      return res.status(404).json({ error: 'File not found' });
    }

    const content = await fs.readFile(fullPath, 'utf8');
    
    res.json({
      path: filePath,
      content,
      size: stats.size,
      lastModified: stats.lastModified,
      language: getLanguageFromExtension(path.extname(filePath)),
    });
  } catch (error) {
    console.error('Error reading file:', error);
    res.status(500).json({ error: 'Failed to read file' });
  }
});

// Create file
router.post('/projects/:projectId/files', async (req, res) => {
  try {
    const { projectId } = req.params;
    const { path: filePath, content = '', type = 'file' } = req.body;
    
    if (!filePath) {
      return res.status(400).json({ error: 'File path is required' });
    }

    const fullPath = getProjectPath(projectId, filePath);
    const dirPath = path.dirname(fullPath);
    
    // Ensure directory exists
    await fs.mkdir(dirPath, { recursive: true });
    
    if (type === 'directory') {
      await fs.mkdir(fullPath, { recursive: true });
    } else {
      // Check if file already exists
      const exists = await getFileStats(fullPath);
      if (exists) {
        return res.status(409).json({ error: 'File already exists' });
      }
      
      await fs.writeFile(fullPath, content, 'utf8');
    }

    const stats = await getFileStats(fullPath);
    
    res.status(201).json({
      id: filePath,
      name: path.basename(filePath),
      path: filePath,
      type,
      size: stats?.size || 0,
      lastModified: stats?.lastModified || new Date(),
      language: type === 'file' ? getLanguageFromExtension(path.extname(filePath)) : undefined,
    });
  } catch (error) {
    console.error('Error creating file:', error);
    res.status(500).json({ error: 'Failed to create file' });
  }
});

// Update file content - using query parameter for file path
router.put('/projects/:projectId/file', async (req, res) => {
  try {
    const { projectId } = req.params;
    const filePath = req.query.path; // Get file path from query parameter
    const { content } = req.body;
    
    if (!filePath) {
      return res.status(400).json({ error: 'File path is required as query parameter' });
    }
    
    if (content === undefined) {
      return res.status(400).json({ error: 'Content is required' });
    }

    const fullPath = getProjectPath(projectId, filePath);
    
    const stats = await getFileStats(fullPath);
    if (!stats || !stats.isFile) {
      return res.status(404).json({ error: 'File not found' });
    }

    await fs.writeFile(fullPath, content, 'utf8');
    
    const newStats = await getFileStats(fullPath);
    
    res.json({
      path: filePath,
      size: newStats?.size || 0,
      lastModified: newStats?.lastModified || new Date(),
    });
  } catch (error) {
    console.error('Error updating file:', error);
    res.status(500).json({ error: 'Failed to update file' });
  }
});

// Delete file or directory - using query parameter for file path
router.delete('/projects/:projectId/file', async (req, res) => {
  try {
    const { projectId } = req.params;
    const filePath = req.query.path; // Get file path from query parameter
    
    if (!filePath) {
      return res.status(400).json({ error: 'File path is required as query parameter' });
    }
    
    const fullPath = getProjectPath(projectId, filePath);
    
    const stats = await getFileStats(fullPath);
    if (!stats) {
      return res.status(404).json({ error: 'File or directory not found' });
    }

    if (stats.isDirectory) {
      await fs.rmdir(fullPath, { recursive: true });
    } else {
      await fs.unlink(fullPath);
    }

    res.json({ message: 'File deleted successfully' });
  } catch (error) {
    console.error('Error deleting file:', error);
    res.status(500).json({ error: 'Failed to delete file' });
  }
});

// Move/rename file - using query parameters
router.patch('/projects/:projectId/file', async (req, res) => {
  try {
    const { projectId } = req.params;
    const sourcePath = req.query.source; // Get source path from query parameter
    const { targetPath } = req.body;
    
    if (!sourcePath) {
      return res.status(400).json({ error: 'Source path is required as query parameter' });
    }
    
    if (!targetPath) {
      return res.status(400).json({ error: 'Target path is required' });
    }

    const sourceFullPath = getProjectPath(projectId, sourcePath);
    const targetFullPath = getProjectPath(projectId, targetPath);
    
    const sourceStats = await getFileStats(sourceFullPath);
    if (!sourceStats) {
      return res.status(404).json({ error: 'Source file not found' });
    }

    // Ensure target directory exists
    const targetDir = path.dirname(targetFullPath);
    await fs.mkdir(targetDir, { recursive: true });
    
    await fs.rename(sourceFullPath, targetFullPath);
    
    const newStats = await getFileStats(targetFullPath);
    
    res.json({
      id: targetPath,
      name: path.basename(targetPath),
      path: targetPath,
      type: sourceStats.isDirectory ? 'directory' : 'file',
      size: newStats?.size || 0,
      lastModified: newStats?.lastModified || new Date(),
      language: sourceStats.isFile ? getLanguageFromExtension(path.extname(targetPath)) : undefined,
    });
  } catch (error) {
    console.error('Error moving file:', error);
    res.status(500).json({ error: 'Failed to move file' });
  }
});

// Search files
router.get('/projects/:projectId/search', async (req, res) => {
  try {
    const { projectId } = req.params;
    const { query, filePattern, includeContent = false } = req.query;
    
    if (!query) {
      return res.status(400).json({ error: 'Search query is required' });
    }

    const projectPath = getProjectPath(projectId);
    const results = [];

    async function searchInDirectory(dirPath, relativePath = '') {
      try {
        const entries = await fs.readdir(dirPath);
        
        for (const entry of entries) {
          if (entry.startsWith('.') || entry === 'node_modules') continue;
          
          const entryPath = path.join(dirPath, entry);
          const entryRelativePath = relativePath ? `${relativePath}/${entry}` : entry;
          const stats = await getFileStats(entryPath);
          
          if (!stats) continue;

          // Check filename match
          if (entry.toLowerCase().includes(query.toLowerCase())) {
            results.push({
              path: entryRelativePath,
              name: entry,
              type: stats.isDirectory ? 'directory' : 'file',
              matchType: 'filename',
              size: stats.size,
              lastModified: stats.lastModified,
            });
          }

          if (stats.isDirectory) {
            await searchInDirectory(entryPath, entryRelativePath);
          } else if (includeContent === 'true' && stats.isFile) {
            // Search file content for text files
            const ext = path.extname(entry).toLowerCase();
            const textExtensions = ['.js', '.jsx', '.ts', '.tsx', '.py', '.css', '.html', '.json', '.md', '.txt'];
            
            if (textExtensions.includes(ext)) {
              try {
                const content = await fs.readFile(entryPath, 'utf8');
                const lines = content.split('\n');
                
                for (let i = 0; i < lines.length; i++) {
                  if (lines[i].toLowerCase().includes(query.toLowerCase())) {
                    results.push({
                      path: entryRelativePath,
                      name: entry,
                      type: 'file',
                      matchType: 'content',
                      lineNumber: i + 1,
                      lineContent: lines[i].trim(),
                      size: stats.size,
                      lastModified: stats.lastModified,
                    });
                  }
                }
              } catch (error) {
                // Skip files that can't be read as text
              }
            }
          }
        }
      } catch (error) {
        console.error(`Error searching directory ${dirPath}:`, error);
      }
    }

    await searchInDirectory(projectPath);
    
    res.json({
      query,
      results: results.slice(0, 100), // Limit results
      totalCount: results.length,
    });
  } catch (error) {
    console.error('Error searching files:', error);
    res.status(500).json({ error: 'Failed to search files' });
  }
});

// Validate project (check for broken imports, etc.)
router.get('/projects/:projectId/validate', async (req, res) => {
  try {
    const { projectId } = req.params;
    const projectPath = getProjectPath(projectId);
    
    const errors = [];
    const warnings = [];
    
    async function validateDirectory(dirPath, relativePath = '') {
      try {
        const entries = await fs.readdir(dirPath);
        
        for (const entry of entries) {
          if (entry.startsWith('.') || entry === 'node_modules') continue;
          
          const entryPath = path.join(dirPath, entry);
          const entryRelativePath = relativePath ? `${relativePath}/${entry}` : entry;
          const stats = await getFileStats(entryPath);
          
          if (!stats) continue;

          if (stats.isDirectory) {
            await validateDirectory(entryPath, entryRelativePath);
          } else if (stats.isFile) {
            await validateFile(entryPath, entryRelativePath);
          }
        }
      } catch (error) {
        errors.push(`Error validating directory ${relativePath}: ${error.message}`);
      }
    }

    async function validateFile(filePath, relativePath) {
      try {
        const ext = path.extname(filePath).toLowerCase();
        
        if (['.js', '.jsx', '.ts', '.tsx'].includes(ext)) {
          const content = await fs.readFile(filePath, 'utf8');
          
          // Check for common import patterns
          const importRegex = /import\s+.*?from\s+['"`]([^'"`]+)['"`]/g;
          const requireRegex = /require\s*\(\s*['"`]([^'"`]+)['"`]\s*\)/g;
          
          let match;
          
          // Check ES6 imports
          while ((match = importRegex.exec(content)) !== null) {
            const importPath = match[1];
            if (importPath.startsWith('./') || importPath.startsWith('../')) {
              const resolvedPath = path.resolve(path.dirname(filePath), importPath);
              const exists = await checkImportExists(resolvedPath);
              if (!exists) {
                errors.push(`Broken import in ${relativePath}: ${importPath}`);
              }
            }
          }
          
          // Check CommonJS requires
          while ((match = requireRegex.exec(content)) !== null) {
            const requirePath = match[1];
            if (requirePath.startsWith('./') || requirePath.startsWith('../')) {
              const resolvedPath = path.resolve(path.dirname(filePath), requirePath);
              const exists = await checkImportExists(resolvedPath);
              if (!exists) {
                errors.push(`Broken require in ${relativePath}: ${requirePath}`);
              }
            }
          }
        } else if (ext === '.json') {
          const content = await fs.readFile(filePath, 'utf8');
          try {
            JSON.parse(content);
          } catch (jsonError) {
            errors.push(`Invalid JSON in ${relativePath}: ${jsonError.message}`);
          }
        }
      } catch (error) {
        errors.push(`Error validating file ${relativePath}: ${error.message}`);
      }
    }

    async function checkImportExists(importPath) {
      // Check various extensions
      const extensions = ['', '.js', '.jsx', '.ts', '.tsx', '.json'];
      
      for (const ext of extensions) {
        const fullPath = importPath + ext;
        const stats = await getFileStats(fullPath);
        if (stats && stats.isFile) return true;
      }
      
      // Check if it's a directory with index file
      const indexExtensions = ['/index.js', '/index.jsx', '/index.ts', '/index.tsx'];
      for (const indexExt of indexExtensions) {
        const indexPath = importPath + indexExt;
        const stats = await getFileStats(indexPath);
        if (stats && stats.isFile) return true;
      }
      
      return false;
    }

    await validateDirectory(projectPath);
    
    res.json({
      valid: errors.length === 0,
      errors,
      warnings,
      summary: {
        errorCount: errors.length,
        warningCount: warnings.length,
      },
    });
  } catch (error) {
    console.error('Error validating project:', error);
    res.status(500).json({ error: 'Failed to validate project' });
  }
});

// Utility function to get language from file extension
function getLanguageFromExtension(ext) {
  const languageMap = {
    '.js': 'javascript',
    '.jsx': 'javascript',
    '.ts': 'typescript',
    '.tsx': 'typescript',
    '.py': 'python',
    '.css': 'css',
    '.scss': 'scss',
    '.sass': 'sass',
    '.html': 'html',
    '.json': 'json',
    '.md': 'markdown',
    '.yml': 'yaml',
    '.yaml': 'yaml',
    '.xml': 'xml',
    '.sql': 'sql',
  };
  
  return languageMap[ext.toLowerCase()] || 'plaintext';
}

export default router;