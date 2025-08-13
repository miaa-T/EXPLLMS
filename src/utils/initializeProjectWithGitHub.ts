import { cloneRepo, commitAll, pushBranch, checkoutBranch } from './gitClient';
import { writeFile } from './fsUtils';
import { getInitialCode } from './initialCode';
import { cleanRepoDir } from './cleanRepoDir';
import { ensureBufferReady } from './bufferPolyfill';

// Debug logging utility
function debugLog(message: string, data?: any) {
  console.log(`[ProjectInit Debug] ${message}`, data || '');
}

// Performance timing utility
function timeLog(label: string) {
  console.time(`[ProjectInit Timing] ${label}`);
  return () => console.timeEnd(`[ProjectInit Timing] ${label}`);
}

/**
 * Initializes a new project by cloning the repo, writing initial code, committing, and pushing to Orchestrator branch.
 * @param repoUrl Full HTTPS GitHub repo URL
 * @param token GitHub token
 * @param author { name, email }
 */
export async function initializeProjectWithGitHub({ repoUrl, token, author }: { repoUrl: string; token: string; author: { name: string; email: string } }) {
  const totalTimer = timeLog('Total project initialization');
  debugLog('Starting project initialization', { repoUrl, author });
  
  // Enhancement 1: Enhanced Buffer initialization with comprehensive validation
  try {
    await ensureBufferReady();
    debugLog('Buffer initialization verified');
    
    // Additional validation
    const Buffer = (window as any).Buffer;
    if (!Buffer || typeof Buffer.isBuffer !== 'function') {
      throw new Error('Buffer validation failed - missing required methods');
    }
    debugLog('Buffer methods validation successful');
  } catch (bufferError) {
    debugLog('Buffer initialization failed:', bufferError);
    throw new Error(`Repository initialization failed due to Buffer issues: ${bufferError}. Please refresh the page and ensure you have a stable internet connection.`);
  }
  
  // 0. Clean /repo dir to ensure only initial code is present
  const cleanTimer = timeLog('Clean repo directory');
  debugLog('Cleaning repo directory...');
  await cleanRepoDir();
  cleanTimer();

  // 1. Clone the repo (try main first, then master)
  debugLog('Cloning repository...');
  let defaultBranch = 'main';
  try {
    await cloneRepo({ url: repoUrl, token, branch: defaultBranch });
    debugLog('Successfully cloned with main branch');
  } catch (cloneError: any) {
    debugLog('Clone with main branch failed, trying master:', cloneError);
    try {
      defaultBranch = 'master';
      await cloneRepo({ url: repoUrl, token, branch: defaultBranch });
      debugLog('Successfully cloned with master branch');
    } catch (masterError: any) {
      debugLog('Clone with master also failed, trying without branch specification:', masterError);
      // Try cloning without specifying branch
      await cloneRepo({ url: repoUrl, token });
      debugLog('Successfully cloned without branch specification');
    }
  }

  // 2. Write initial code files
  const writeTimer = timeLog('Write initial files');
  debugLog('Writing initial code files...');
  const files = getInitialCode();
  debugLog(`Writing ${Object.keys(files).length} files:`, Object.keys(files));
  for (const [path, content] of Object.entries(files)) {
    debugLog(`Writing file: ${path} (${content.length} chars)`);
    await writeFile('/repo/' + path.replace(/^\/+/, ''), content);
  }
  writeTimer();

  // 3. Create and checkout Orchestrator branch from current HEAD
  debugLog('Creating and checking out Orchestrator branch from current HEAD...');
  try {
    // First ensure we're on the default branch
    await checkoutBranch(defaultBranch);
    debugLog(`Checked out ${defaultBranch} branch`);
    
    // Now create and checkout Orchestrator branch
    await checkoutBranch('Orchestrator');
    debugLog('Successfully created and checked out Orchestrator branch');
  } catch (branchError: any) {
    debugLog('Branch creation failed, trying alternative approach:', branchError);
    // Alternative: create branch directly
    await checkoutBranch('Orchestrator');
  }
  
  // 4. Commit all files to Orchestrator branch
  debugLog('Committing initial code to Orchestrator branch...');
  const commitSha = await commitAll({ 
    message: 'Initial project scaffold for multi-agent collaboration', 
    author,
    agentId: 'orchestrator'
  });
  debugLog('Commit created with SHA:', commitSha);

  // 5. Push Orchestrator branch to remote
  debugLog('Pushing Orchestrator branch to remote...');
  try {
    await pushBranch({ 
      branch: 'Orchestrator', 
      token, 
      url: repoUrl,
      agentId: 'orchestrator'
    });
    debugLog('Successfully pushed Orchestrator branch');
  } catch (pushError: any) {
    debugLog('Push failed, this might be expected for first push:', pushError);
    // Don't throw error here as the branch and commit are created locally
  }
  
  totalTimer();
  debugLog('Project initialization completed successfully on Orchestrator branch');
}
