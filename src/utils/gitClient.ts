// gitClient.ts
// Utility for in-browser git operations using isomorphic-git and browserfs

import * as git from 'isomorphic-git';
import http from 'isomorphic-git/http/web';
import { getFS } from './fsUtils';
import { ensureBufferReady } from './bufferPolyfill';
import { cleanRepoDir } from './cleanRepoDir';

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

// Clear corrupted git state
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

// Initialize a fresh git repository
export async function initRepo(writeInitialFiles = false): Promise<void> {
  const endTimer = timeLog('Initialize repository');
  debugLog(`Initializing fresh git repository${writeInitialFiles ? ' and writing initial files' : ''}...`);
  const fs = await getFS();
  
  try {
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
    
    await git.init({ fs, dir: DIR, defaultBranch: 'main' });
    debugLog('Git repository initialized successfully');
    
    if (writeInitialFiles) {
      debugLog('Adding initial files to git...');
      try {
        await git.add({ fs, dir: DIR, filepath: '.' });
        debugLog('Initial files added to git successfully');
      } catch (addError) {
        debugLog('Error adding initial files to git:', addError);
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
  const fs = await getFS();
  try {
    const branch = await git.currentBranch({ fs, dir: DIR });
    return branch || 'main';
  } catch (err) {
    debugLog('Error getting current branch:', err);
    return 'main';
  }
}

// Clone a repo into the virtual FS
export async function cloneRepo({ url, token, branch }: { url: string; token: string; branch?: string }) {
  const endTimer = timeLog(`Clone ${url}`);
  debugLog(`Starting clone: ${url} (branch: ${branch || 'default'})`);
  const fs = await getFS();
  try {
    const cloneOptions: any = {
      fs,
      http,
      dir: DIR,
      url,
      singleBranch: false, // Allow multiple branches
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
      // Try to add remote manually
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

// Checkout or create a branch
export async function checkoutBranch(branch: string) {
  const endTimer = timeLog(`Checkout branch ${branch}`);
  debugLog(`Checking out branch: ${branch}`);
  const fs = await getFS();
  try {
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

// Commit changes
export async function commitAll({ message, author, agentId }: { message: string; author: { name: string; email: string }; agentId?: string }) {
  const endTimer = timeLog(`Commit: ${message}`);
  debugLog(`Starting commit with message: "${message}"`);
  debugLog(`Author:`, author);
  if (agentId) debugLog(`Agent ID: ${agentId}`);
  const fs = await getFS();
  
  // Enhancement 1 & 4: Enhanced Buffer initialization with comprehensive error handling
  try {
    await ensureBufferReady();
    debugLog('Buffer verification passed');
    
    // Additional validation to ensure all required methods are available
    const Buffer = (window as any).Buffer;
    if (!Buffer || typeof Buffer.isBuffer !== 'function' || typeof Buffer.concat !== 'function') {
      throw new Error('Buffer methods validation failed after initialization');
    }
    debugLog('Buffer methods validation successful');
    
    // Test crypto compatibility
    try {
      const testBuffer = Buffer.alloc(32);
      
      // Test if it's a proper ArrayBufferView by checking required properties
      const isArrayBufferView = testBuffer.buffer instanceof ArrayBuffer &&
                               typeof testBuffer.byteOffset === 'number' &&
                               typeof testBuffer.byteLength === 'number';
      
      if (!isArrayBufferView) {
        throw new Error('Buffer is not a proper ArrayBufferView');
      }
      
      // Test with SubtleCrypto to ensure compatibility
      if (typeof crypto !== 'undefined' && crypto.subtle) {
        // This should not throw if Buffer is properly implemented
        await crypto.subtle.digest('SHA-1', testBuffer);
        debugLog('Buffer SubtleCrypto compatibility verified');
      } else {
        debugLog('SubtleCrypto not available, skipping crypto test');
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
        await initRepo(true); // Add files after init
        debugLog('Git state cleared and reinitialized');
      } else {
        debugLog('Git state check failed with different error:', gitStateError);
        // Continue anyway - might be a different issue
      }
    }
    
    // Enhancement 4: Create agent branch if this is an agent commit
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
    
    debugLog('Adding all files to staging...');
    const addTimer = timeLog('Add files to staging');
    
    // Add files individually to avoid index corruption
    try {
      await git.add({ fs, dir: DIR, filepath: '.' });
    } catch (addError: any) {
      if (addError.message && addError.message.includes('Invalid dircache magic')) {
        debugLog('Git add failed due to index corruption, clearing and retrying...');
        await clearGitState();
        await initRepo(true); // Add files after init
        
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
      sha = await git.commit({ fs, dir: DIR, message, author });
    } catch (commitError: any) {
      if (commitError.message && commitError.message.includes('Invalid dircache magic')) {
        debugLog('Commit failed due to index corruption, clearing and retrying...');
        await clearGitState();
        await initRepo(true); // Add files after init
        
        sha = await git.commit({ fs, dir: DIR, message, author });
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

// Push branch
export async function pushBranch({ branch, token, url, agentId }: { branch: string; token: string; url?: string; agentId?: string }) {
  const endTimer = timeLog(`Push branch ${branch}`);
  debugLog(`Starting push for branch: ${branch}`);
  if (agentId) debugLog(`Agent ID: ${agentId}`);
  const fs = await getFS();
  
  // Enhancement 4: Enhanced Buffer check for push operations
  try {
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
    
    // Check if branch exists on remote
    debugLog('Checking if branch exists on remote...');
    let branchExistsOnRemote = false;
    try {
      const remoteBranches = await git.listBranches({ fs, dir: DIR, remote: 'origin' });
      branchExistsOnRemote = remoteBranches.includes(branch);
      debugLog(`Branch ${branch} exists on remote: ${branchExistsOnRemote}`);
    } catch (remoteCheckError) {
      debugLog('Could not check remote branches, assuming first push:', remoteCheckError);
    }
    
    let pushOptions: any = {
      fs,
      http,
      dir: DIR,
      remote: 'origin',
      ref: branch,
      onAuth: () => {
        debugLog('Push auth requested');
        return { username: token, password: '' };
      },
      onMessage: (message: string) => {
        debugLog(`Push message: ${message}`);
      },
      onProgress: (progress: any) => {
        debugLog(`Push progress:`, progress);
      },
    };
    
    // Add URL as fallback if remote is not properly configured
    if (url && remotes.length === 0) {
      pushOptions.url = url;
      delete pushOptions.remote;
      debugLog('Using URL instead of remote for push');
    }
    
    // For new branches, we need to set upstream
    if (!branchExistsOnRemote) {
      debugLog('Branch does not exist on remote, setting upstream...');
      pushOptions.remoteRef = branch;
    }
    
    try {
      debugLog('Attempting normal push...');
      const result = await git.push(pushOptions);
      debugLog('Push completed successfully:', result);
      endTimer();
      return result;
    } catch (firstPushError: any) {
      debugLog('Push failed, trying alternative approaches:', firstPushError);
      
      // If it's a "Could not find" error, try with force and remoteRef
      if (firstPushError.message && firstPushError.message.includes('Could not find')) {
        debugLog('Branch not found on remote, trying with force and remoteRef...');
        pushOptions.force = true;
        pushOptions.remoteRef = branch;
        debugLog('Retrying push with force flag...');
        const result = await git.push(pushOptions);
        debugLog('Force push completed successfully:', result);
        endTimer();
        return result;
      } else {
        throw firstPushError;
      }
    }
  } catch (err) {
    debugLog('Push failed:', err);
    endTimer();
    throw err;
  }
}

// Create agent branch from Orchestrator branch
export async function createAgentBranch(agentId: string, agentRole: string): Promise<string> {
  // Simplified branch naming: just use agentId-branch
  const branchName = `${agentId}-branch`;
  const endTimer = timeLog(`Create agent branch ${branchName}`);
  debugLog(`Creating agent branch: ${branchName} from Orchestrator`);
  const fs = await getFS();
  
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
  const fs = await getFS();
  try {
    const branches = await git.listBranches({ fs, dir: DIR });
    debugLog('Available branches:', branches);
    return branches;
  } catch (err) {
    debugLog('Error listing branches:', err);
    return [];
  }
}

// No default export; use named exports only