// gitClient.ts
// Utility for in-browser git operations using isomorphic-git and browserfs

import * as git from 'isomorphic-git';
import http from 'isomorphic-git/http/web';
import { getFS, listFiles, readFile } from './fsUtils';
import { ensureBufferReady } from './bufferPolyfill';

// Debug logging utility
function debugLog(message: string, data?: any) {
  console.log(`[Git Debug] ${message}`, data || '');
}

// Performance timing utility
function timeLog(label: string) {
  console.time(`[Git Timing] ${label}`);
  return () => console.timeEnd(`[Git Timing] ${label}`);
}

const DIR = '/repo';

// Clear corrupted git state completely
export async function clearGitState(): Promise<void> {
  const endTimer = timeLog('Clear git state');
  debugLog('Completely clearing corrupted git state and filesystem...');
  const fs = await getFS();
  
  try {
    // Remove entire /repo directory to ensure no corruption persists
    debugLog('Removing entire /repo directory...');
    try {
      async function removeRecursive(path: string) {
        try {
          const stat = await fs.promises.stat(path);
          if (stat.isDirectory()) {
            const entries = await fs.promises.readdir(path);
            for (const entry of entries) {
              await removeRecursive(path + '/' + entry);
            }
            await fs.promises.rmdir(path);
          } else {
            await fs.promises.unlink(path);
          }
        } catch (e) {
          debugLog(`Error removing ${path}:`, e);
        }
      }
      await removeRecursive(DIR);
      debugLog('Removed entire /repo directory');
    } catch (err) {
      debugLog('Directory removal failed or directory did not exist:', err);
    }
    
    // Recreate the /repo directory
    try {
      await fs.promises.mkdir(DIR, { recursive: true });
      debugLog('Recreated /repo directory');
    } catch (mkdirErr) {
      debugLog('Error recreating /repo directory:', mkdirErr);
    }
    
    endTimer();
  } catch (err) {
    debugLog('Error clearing git state:', err);
    endTimer();
    throw err;
  }
}

// Initialize a fresh git repository with proper index handling
export async function initRepo(writeInitialFiles = false): Promise<void> {
  const endTimer = timeLog('Initialize repository');
  debugLog(`Initializing fresh git repository${writeInitialFiles ? ' and writing initial files' : ''}...`);
  
  let fs: any;
  try {
    fs = await getFS();
    debugLog('Filesystem obtained for repository initialization');
  } catch (fsError) {
    debugLog('Failed to get filesystem for init:', fsError);
    throw new Error(`Repository initialization failed: ${fsError}. Please refresh the page and try again.`);
  }
  
  try {
    // Ensure Buffer is ready before any git operations
    await ensureBufferReady();
    debugLog('Buffer verified for git operations');
    
    // Ensure directory exists
    try {
      await fs.promises.mkdir(DIR, { recursive: true });
    } catch (mkdirErr) {
      debugLog('Directory already exists or creation failed:', mkdirErr);
    }
    
    // Write initial files if requested
    if (writeInitialFiles) {
      debugLog('Writing initial code files...');
      const { getInitialCode } = await import('./initialCode');
      const files = getInitialCode();
      
      for (const [path, content] of Object.entries(files)) {
        const fullPath = DIR + '/' + path.replace(/^\/+/, '');
        debugLog(`Writing file: ${fullPath}`);
        try {
          // Ensure directory exists for file
          const dirPath = fullPath.substring(0, fullPath.lastIndexOf('/'));
          if (dirPath && dirPath !== DIR) {
            await fs.promises.mkdir(dirPath, { recursive: true });
          }
          await fs.promises.writeFile(fullPath, content, { encoding: 'utf8' });
        } catch (writeErr) {
          debugLog(`Error writing file ${fullPath}:`, writeErr);
        }
      }
      debugLog('Initial files written successfully');
    }
    
    // Initialize git with proper configuration
    await git.init({ 
      fs, 
      dir: DIR, 
      defaultBranch: 'main',
      bare: false
    });
    debugLog('Git repository initialized successfully');
    
    // Configure git user if not set
    try {
      await git.setConfig({ fs, dir: DIR, path: 'user.name', value: 'Multi-Agent System' });
      await git.setConfig({ fs, dir: DIR, path: 'user.email', value: 'agents@multiagent.local' });
      debugLog('Git user configuration set');
    } catch (configErr) {
      debugLog('Git config warning (continuing):', configErr);
    }
    
    if (writeInitialFiles) {
      debugLog('Adding initial files to git with proper staging...');
      try {
        // Add files one by one to avoid index corruption
        const files = await fs.promises.readdir(DIR);
        for (const file of files) {
          if (!file.startsWith('.')) {
            await git.add({ fs, dir: DIR, filepath: file });
            debugLog(`Added file to staging: ${file}`);
          }
        }
        debugLog('Initial files staged successfully');
      } catch (addError) {
        debugLog('Error adding initial files to git:', addError);
        throw addError;
      }
    }
    
    endTimer();
  } catch (err) {
    debugLog('Failed to initialize git repository:', err);
    endTimer();
    throw err;
  }
}

// Get current branch name
export async function getCurrentBranch(): Promise<string> {
  try {
    const fs = await getFS();
    const branch = await git.currentBranch({ fs, dir: DIR });
    return branch || 'main';
  } catch (err) {
    debugLog('Error getting current branch:', err);
    return 'main';
  }
}

// Clone a repo into the virtual FS with enhanced error handling
export async function cloneRepo({ url, token, branch }: { url: string; token: string; branch?: string }) {
  const endTimer = timeLog(`Clone ${url}`);
  debugLog(`Starting clone: ${url} (branch: ${branch || 'default'})`);
  
  let fs: any;
  try {
    fs = await getFS();
    debugLog('Filesystem obtained for cloning');
  } catch (fsError) {
    debugLog('Failed to get filesystem for clone:', fsError);
    throw new Error(`Clone failed due to filesystem issues: ${fsError}`);
  }
  
  try {
    // Ensure Buffer is ready
    await ensureBufferReady();
    
    const cloneOptions: any = {
      fs,
      http,
      dir: DIR,
      url,
      singleBranch: false,
      depth: 1,
      remote: 'origin',
      onAuth: () => {
        debugLog('Git auth requested');
        return { username: token, password: '' };
      },
      onMessage: (message: string) => {
        debugLog(`Clone message: ${message}`);
      },
      onProgress: (progress: any) => {
        debugLog(`Clone progress:`, progress);
      },
    };
    
    // Only specify branch if provided
    if (branch) {
      cloneOptions.ref = branch;
      cloneOptions.singleBranch = true;
    }
    
    debugLog('Calling git.clone with options:', cloneOptions);
    await git.clone(cloneOptions);
    debugLog('Clone completed successfully');
    
    // Verify remote is set up correctly
    try {
      const remotes = await git.listRemotes({ fs, dir: DIR });
      debugLog('Available remotes after clone:', remotes);
      if (remotes.length === 0) {
        debugLog('No remotes found, adding origin manually');
        await git.addRemote({ fs, dir: DIR, remote: 'origin', url });
      }
    } catch (remoteErr) {
      debugLog('Error checking/setting remotes:', remoteErr);
      try {
        await git.addRemote({ fs, dir: DIR, remote: 'origin', url });
        debugLog('Origin remote added manually');
      } catch (addErr) {
        debugLog('Failed to add origin remote:', addErr);
      }
    }
    
    endTimer();
  } catch (err) {
    debugLog('Clone failed:', err);
    endTimer();
    throw err;
  }
}

// Checkout or create a branch with enhanced handling
export async function checkoutBranch(branch: string) {
  const endTimer = timeLog(`Checkout branch ${branch}`);
  debugLog(`Checking out branch: ${branch}`);
  
  let fs: any;
  try {
    fs = await getFS();
    debugLog('Filesystem obtained for branch checkout');
  } catch (fsError) {
    debugLog('Failed to get filesystem for checkout:', fsError);
    throw new Error(`Branch checkout failed due to filesystem issues: ${fsError}`);
  }
  
  try {
    // Ensure Buffer is ready
    await ensureBufferReady();
    
    // First check if branch exists locally
    const branches = await git.listBranches({ fs, dir: DIR });
    debugLog(`Available local branches: ${branches.join(', ')}`);
    
    if (!branches.includes(branch)) {
      debugLog(`Branch ${branch} not found locally, creating new branch...`);
      try {
        // Create new branch from current HEAD
        debugLog(`Creating new branch ${branch} from current HEAD`);
        await git.branch({ fs, dir: DIR, ref: branch, checkout: true });
        debugLog(`Successfully created and checked out branch: ${branch}`);
      } catch (createErr) {
        debugLog(`Failed to create branch ${branch}:`, createErr);
        throw createErr;
      }
    } else {
      debugLog('Checking out existing local branch...');
      await git.checkout({ fs, dir: DIR, ref: branch });
      debugLog(`Successfully checked out existing branch: ${branch}`);
    }
    
    endTimer();
  } catch (err) {
    debugLog(`Branch checkout/creation failed for ${branch}:`, err);
    endTimer();
    throw err;
  }
}

// Enhanced commit function with proper index handling
export async function commitAll({ message, author, agentId }: { message: string; author: { name: string; email: string }; agentId?: string }) {
  const endTimer = timeLog(`Commit: ${message}`);
  debugLog(`Starting commit with message: "${message}"`);
  debugLog(`Author:`, author);
  if (agentId) debugLog(`Agent ID: ${agentId}`);
  
  let fs: any;
  try {
    fs = await getFS();
    debugLog('Filesystem obtained successfully');
  } catch (fsError) {
    debugLog('Failed to get filesystem:', fsError);
    throw new Error(`Filesystem initialization failed: ${fsError}. Please refresh the page and try again.`);
  }
  
  try {
    // Enhanced Buffer initialization with comprehensive error handling
    await ensureBufferReady();
    debugLog('Buffer verification passed');
    
    // Additional validation to ensure all required methods are available
    const Buffer = (window as any).Buffer;
    if (!Buffer || typeof Buffer.isBuffer !== 'function' || typeof Buffer.concat !== 'function') {
      throw new Error('Buffer methods validation failed after initialization');
    }
    debugLog('Buffer methods validation successful');
    
    // Test crypto compatibility to prevent index corruption
    try {
      const testBuffer = Buffer.alloc(32);
      
      // Test if it's a proper ArrayBufferView
      const isArrayBufferView = testBuffer.buffer instanceof ArrayBuffer &&
                               typeof testBuffer.byteOffset === 'number' &&
                               typeof testBuffer.byteLength === 'number';
      
      if (!isArrayBufferView) {
        throw new Error('Buffer is not a proper ArrayBufferView');
      }
      
      // Test with SubtleCrypto to ensure compatibility
      if (typeof crypto !== 'undefined' && crypto.subtle) {
        await crypto.subtle.digest('SHA-1', testBuffer);
        debugLog('Buffer SubtleCrypto compatibility verified');
      }
      
    } catch (cryptoTestError) {
      debugLog('Buffer crypto test failed:', cryptoTestError);
      throw new Error(`Buffer crypto compatibility failed: ${cryptoTestError}`);
    }
  } catch (bufferError) {
    debugLog('Buffer initialization failed:', bufferError);
    throw new Error(`Buffer initialization failed: ${bufferError}. This may be due to network issues or browser compatibility. Please refresh the page and try again.`);
  }
  
  try {
    // Check for git index corruption and fix it
    try {
      // Try to read the current branch to test if git state is valid
      await git.currentBranch({ fs, dir: DIR });
      debugLog('Git state appears valid');
    } catch (gitStateError: any) {
      if (gitStateError.message && gitStateError.message.includes('Invalid dircache magic')) {
        debugLog('Detected git index corruption, clearing and reinitializing...');
        await clearGitState();
        await initRepo(true);
        debugLog('Git state cleared and reinitialized');
      } else {
        debugLog('Git state check failed with different error:', gitStateError);
      }
    }
    
    // Create agent branch if this is an agent commit
    if (agentId && agentId !== 'orchestrator') {
      const currentBranch = await getCurrentBranch();
      const expectedAgentBranch = `${agentId}-branch`;
      
      if (currentBranch !== expectedAgentBranch) {
        debugLog(`Creating/switching to agent branch: ${expectedAgentBranch}`);
        try {
          await createAgentBranch(agentId, agentId);
        } catch (branchError) {
          debugLog('Agent branch creation failed, continuing with current branch:', branchError);
        }
      }
    }
    
    debugLog('Adding all files to staging with enhanced method...');
    const addTimer = timeLog('Add files to staging');
    
    try {
      // Enhanced staging: check if directory exists first
      let files: string[] = [];
      try {
        // Use callback-style readdir to avoid promises issues
        files = await new Promise<string[]>((resolve, reject) => {
          fs.readdir(DIR, (err: any, fileList: string[]) => {
            if (err) {
              debugLog('Error reading directory:', err);
              reject(err);
            } else {
              resolve(fileList || []);
            }
          });
        });
      } catch (readdirError) {
        debugLog('Directory read failed, checking if directory exists:', readdirError);
        // Try to create directory if it doesn't exist
        try {
          await new Promise<void>((resolve, reject) => {
            fs.mkdir(DIR, { recursive: true }, (err: any) => {
              if (err && err.code !== 'EEXIST') {
                reject(err);
              } else {
                resolve();
              }
            });
          });
          // Try reading again after creating directory
          files = await new Promise<string[]>((resolve, reject) => {
            fs.readdir(DIR, (err: any, fileList: string[]) => {
              if (err) reject(err);
              else resolve(fileList || []);
            });
          });
        } catch (mkdirError) {
          debugLog('Failed to create directory:', mkdirError);
          throw new Error(`Repository directory not accessible: ${mkdirError}`);
        }
      }
      
      const filesToAdd = files.filter(file => !file.startsWith('.git') && !file.startsWith('.'));
      
      debugLog(`Found ${filesToAdd.length} files to stage:`, filesToAdd);
      
      for (const file of filesToAdd) {
        try {
          await git.add({ fs, dir: DIR, filepath: file });
          debugLog(`Successfully staged: ${file}`);
        } catch (fileAddError) {
          debugLog(`Failed to stage ${file}:`, fileAddError);
          // Continue with other files
        }
      }
      
      // Also try to add all files at once as backup
      try {
        await git.add({ fs, dir: DIR, filepath: '.' });
        debugLog('Bulk add completed successfully');
      } catch (bulkAddError) {
        debugLog('Bulk add failed, but individual files were staged:', bulkAddError);
      }
      
    } catch (addError: any) {
      if (addError.message && addError.message.includes('Invalid dircache magic')) {
        debugLog('Git add failed due to index corruption, clearing and retrying...');
        await clearGitState();
        await initRepo(true);
        debugLog('Files re-added after clearing corruption');
      } else {
        throw addError;
      }
    }
    
    addTimer();
    debugLog('Files staged successfully');
    
    debugLog('Creating commit...');
    const commitTimer = timeLog('Create commit');
    
    let sha;
    try {
      sha = await git.commit({ 
        fs, 
        dir: DIR, 
        message, 
        author: {
          name: author.name,
          email: author.email,
          timestamp: Math.floor(Date.now() / 1000),
          timezoneOffset: new Date().getTimezoneOffset()
        }
      });
    } catch (commitError: any) {
      if (commitError.message && commitError.message.includes('Invalid dircache magic')) {
        debugLog('Commit failed due to index corruption, clearing and retrying...');
        await clearGitState();
        await initRepo(true);
        
        sha = await git.commit({ 
          fs, 
          dir: DIR, 
          message, 
          author: {
            name: author.name,
            email: author.email,
            timestamp: Math.floor(Date.now() / 1000),
            timezoneOffset: new Date().getTimezoneOffset()
          }
        });
        debugLog('Commit completed after clearing corruption');
      } else {
        throw commitError;
      }
    }
    
    commitTimer();
    debugLog(`Commit created successfully with SHA: ${sha}`);
    endTimer();
    return sha;
  } catch (err) {
    debugLog('Commit failed:', err);
    endTimer();
    throw err;
  }
}

// Enhanced push function
export async function pushBranch({ branch, token, url, agentId }: { branch: string; token: string; url?: string; agentId?: string }) {
  const endTimer = timeLog(`Push branch ${branch}`);
  debugLog(`Starting push for branch: ${branch}`);
  if (agentId) debugLog(`Agent ID: ${agentId}`);
  
  // Use server-side Git proxy instead of direct browser Git operations
  try {
    if (!url) {
      throw new Error('Repository URL is required for push operation');
    }
    
    debugLog('Using server-side Git proxy for push operation');
    
    // Get current files from filesystem to push
    const fs = await getFS();
    const files: { [path: string]: string } = {};
    
    try {
      const filePaths = await listFiles();
      debugLog(`Found ${filePaths.length} files to push:`, filePaths);
      
      for (const filePath of filePaths) {
        try {
          const content = await readFile(filePath);
          // Convert absolute path to relative path for GitHub
          const relativePath = filePath.replace('/repo/', '');
          files[relativePath] = content;
          debugLog(`Prepared file for push: ${relativePath} (${content.length} chars)`);
        } catch (fileError) {
          debugLog(`Failed to read file ${filePath}:`, fileError);
        }
      }
    } catch (listError) {
      debugLog('Failed to list files, using empty commit:', listError);
    }
    
    // Get commit message from recent commit or use default
    let commitMessage = `${agentId || 'System'}: Update ${branch} branch`;
    try {
      const commits = await git.log({ fs, dir: DIR, depth: 1 });
      if (commits.length > 0) {
        commitMessage = commits[0].commit.message;
      }
    } catch (logError) {
      debugLog('Could not get recent commit message, using default:', logError);
    }
    
    // Get author info
    let author = { name: 'Multi-Agent System', email: 'agents@multiagent.local' };
    try {
      const authorName = await git.getConfig({ fs, dir: DIR, path: 'user.name' });
      const authorEmail = await git.getConfig({ fs, dir: DIR, path: 'user.email' });
      if (authorName && authorEmail) {
        author = { name: authorName, email: authorEmail };
      }
    } catch (configError) {
      debugLog('Could not get git config, using default author:', configError);
    }
    
    // Prepare commit data
    const commitData = {
      message: commitMessage,
      files: files
    };
    
    debugLog('Sending push request to server proxy...', {
      repoUrl: url,
      branch,
      filesCount: Object.keys(files).length,
      commitMessage
    });
    
    // Use server-side proxy to push to GitHub
    const response = await fetch('/api/git/push', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        repoUrl: url,
        branch,
        token,
        commits: [commitData],
        author
      })
    });
    
    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.details || errorData.error || 'Push request failed');
    }
    
    const result = await response.json();
    debugLog('Push completed successfully via server proxy:', result);
    
    if (!result.success) {
      throw new Error(result.message || 'Push failed on server');
    }
    
    endTimer();
    return result;
    
  } catch (err) {
    debugLog('Push failed:', err);
    endTimer();
    throw err;
  }
}

// Fallback: Direct Git push (for when server proxy is not available)
export async function pushBranchDirect({ branch, token, url, agentId }: { branch: string; token: string; url?: string; agentId?: string }) {
  const endTimer = timeLog(`Direct push branch ${branch}`);
  debugLog(`Starting direct push for branch: ${branch} (fallback method)`);
  if (agentId) debugLog(`Agent ID: ${agentId}`);
  
  let fs: any;
  try {
    fs = await getFS();
    debugLog('Filesystem obtained for push operation');
  } catch (fsError) {
    debugLog('Failed to get filesystem for push:', fsError);
    throw new Error(`Push failed due to filesystem issues: ${fsError}`);
  }
  
  try {
    // Enhanced Buffer check for push operations
    await ensureBufferReady();
    debugLog('Buffer ready for push operation');
  } catch (bufferError) {
    debugLog('Buffer initialization failed for push:', bufferError);
    throw new Error(`Push failed due to Buffer initialization: ${bufferError}`);
  }
  
  try {
    // Ensure we have remotes configured
    const remotes = await git.listRemotes({ fs, dir: DIR });
    debugLog(`Available remotes before push: ${remotes.map(r => `${r.remote}: ${r.url}`).join(', ')}`);
    
    if (remotes.length === 0 && url) {
      debugLog('No remotes found, adding origin');
      await git.addRemote({ fs, dir: DIR, remote: 'origin', url });
    }
    
    // This will likely fail due to CORS, but we keep it as fallback
    const result = await git.push({
      fs,
      http,
      dir: DIR,
      remote: 'origin',
      ref: branch,
      onAuth: () => ({ username: token, password: '' })
    });
    
    debugLog('Direct push completed successfully:', result);
    endTimer();
    return result;
    
  } catch (err) {
    debugLog('Direct push failed (expected due to CORS):', err);
    endTimer();
    throw new Error('Direct push failed due to browser CORS restrictions. Server proxy is required.');
  }
}

// Create agent branch from Orchestrator branch
export async function createAgentBranch(agentId: string, agentRole: string): Promise<string> {
  const branchName = `${agentId}-branch`;
  const endTimer = timeLog(`Create agent branch ${branchName}`);
  debugLog(`Creating agent branch: ${branchName} from Orchestrator`);
  
  let fs: any;
  try {
    fs = await getFS();
    debugLog('Filesystem obtained for branch creation');
  } catch (fsError) {
    debugLog('Failed to get filesystem for branch creation:', fsError);
    throw new Error(`Branch creation failed due to filesystem issues: ${fsError}`);
  }
  
  try {
    // Enhanced Buffer check before branch operations
    await ensureBufferReady();
    
    // Ensure we're on Orchestrator branch first
    try {
      await checkoutBranch('Orchestrator');
      debugLog('Checked out Orchestrator branch');
    } catch (checkoutError) {
      debugLog('Failed to checkout Orchestrator, trying main:', checkoutError);
      try {
        await checkoutBranch('main');
        debugLog('Checked out main branch as fallback');
      } catch (mainError) {
        debugLog('Failed to checkout main, continuing with current branch:', mainError);
      }
    }
    
    // Check if branch already exists
    const branches = await git.listBranches({ fs, dir: DIR });
    if (branches.includes(branchName)) {
      debugLog(`Branch ${branchName} already exists, checking out...`);
      await git.checkout({ fs, dir: DIR, ref: branchName });
    } else {
      debugLog(`Creating new branch ${branchName}...`);
      await git.branch({ fs, dir: DIR, ref: branchName, checkout: true });
    }
    
    debugLog(`Successfully created and checked out agent branch: ${branchName}`);
    
    endTimer();
    return branchName;
  } catch (err) {
    debugLog(`Agent branch creation failed for ${branchName}:`, err);
    endTimer();
    throw err;
  }
}

// Get list of all branches
export async function listBranches(): Promise<string[]> {
  try {
    const fs = await getFS();
    const branches = await git.listBranches({ fs, dir: DIR });
    debugLog('Available branches:', branches);
    return branches;
  } catch (err) {
    debugLog('Error listing branches:', err);
    return [];
  }
}