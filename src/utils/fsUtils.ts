// Export a function to get the BrowserFS-backed fs instance for isomorphic-git
import { ensureBufferReady } from './bufferPolyfill';

// fsUtils.ts
// Utilities for reading and writing files from the virtual git FS

// Clear BrowserFS IndexedDB storage completely
export async function clearBrowserFSStorage(): Promise<void> {
  debugLog('Clearing BrowserFS IndexedDB storage completely...');
  
  try {
    // First, close any existing BrowserFS instances
    if (fs) {
      try {
        // Try to unmount if method exists
        if (typeof (fs as any).unmount === 'function') {
          (fs as any).unmount();
        }
      } catch (unmountError) {
        debugLog('Error unmounting BrowserFS:', unmountError);
      }
    }
    
    // Reset the module-level variables
    fs = null;
    pfs = null;
    isInitialized = false;
    
    // Method 1: Clear IndexedDB databases
    if ('indexedDB' in window) {
      // Get all databases and delete them
      try {
        const databases = await indexedDB.databases();
        for (const db of databases) {
          if (db.name && (db.name.includes('BrowserFS') || db.name.includes('browserfs'))) {
            debugLog(`Deleting IndexedDB database: ${db.name}`);
            const deleteReq = indexedDB.deleteDatabase(db.name);
            await new Promise((resolve, reject) => {
              deleteReq.onsuccess = () => resolve(undefined);
              deleteReq.onerror = () => reject(deleteReq.error);
              deleteReq.onblocked = () => {
                debugLog(`Database ${db.name} deletion blocked, continuing anyway`);
                resolve(undefined);
              };
            });
          }
        }
      } catch (dbError) {
        debugLog('Error clearing IndexedDB databases:', dbError);
      }
    }
    
    // Method 2: Clear any cached data
    try {
      if ('caches' in window) {
        const cacheNames = await caches.keys();
        for (const cacheName of cacheNames) {
          if (cacheName.includes('browserfs') || cacheName.includes('BrowserFS')) {
            await caches.delete(cacheName);
            debugLog(`Cleared cache: ${cacheName}`);
          }
        }
      }
    } catch (cacheError) {
      debugLog('Error clearing caches:', cacheError);
    }
    
    debugLog('BrowserFS storage cleared, ready for re-initialization');
    
  } catch (error) {
    debugLog('Error during BrowserFS storage clear:', error);
    throw error;
  }
}
// Debug logging utility
function debugLog(message: string, data?: any) {
  console.log(`[FS Debug] ${message}`, data || '');
}

// Use BrowserFS from global window (CDN loaded in index.html)
const DIR = '/repo';

// Initialize BrowserFS with IndexedDB backend (persistent)
let fs: any;
let pfs: any;
let isInitialized = false;

async function ensureFSReady() {
  return new Promise<void>((resolve, reject) => {
    if (fs && pfs && isInitialized) return resolve();
    debugLog('Initializing BrowserFS...');
    const BrowserFS = (window as any).BrowserFS;
    if (!BrowserFS) return reject(new Error('BrowserFS is not loaded'));
    
    // Enhanced BrowserFS configuration with better error handling
    const config = {
      fs: "IndexedDB",
      options: {
        storeName: 'browserfs-store',
        cacheSize: 100
      }
    };
    
    BrowserFS.configure(config, function (err: any) {
      if (err) return reject(err);
      fs = BrowserFS.BFSRequire('fs');
      
      // Validate that fs has required methods
      if (!fs || !fs.readdir || !fs.stat || !fs.readFile || !fs.writeFile) {
        return reject(new Error('BrowserFS did not provide required filesystem methods'));
      }
      
      // Create promises wrapper manually if it doesn't exist
      if (!fs.promises) {
        pfs = {
          readdir: (path: string) => new Promise((resolve, reject) => {
            fs.readdir(path, (err: any, files: any) => err ? reject(err) : resolve(files));
          }),
          stat: (path: string) => new Promise((resolve, reject) => {
            fs.stat(path, (err: any, stats: any) => err ? reject(err) : resolve(stats));
          }),
          readFile: (path: string, options?: any) => new Promise((resolve, reject) => {
            fs.readFile(path, options, (err: any, data: any) => err ? reject(err) : resolve(data));
          }),
          writeFile: (path: string, data: any, options?: any) => new Promise((resolve, reject) => {
            fs.writeFile(path, data, options, (err: any) => err ? reject(err) : resolve(undefined));
          }),
          mkdir: (path: string, options?: any) => new Promise((resolve, reject) => {
            fs.mkdir(path, options, (err: any) => err ? reject(err) : resolve(undefined));
          }),
          unlink: (path: string) => new Promise((resolve, reject) => {
            fs.unlink(path, (err: any) => err ? reject(err) : resolve(undefined));
          }),
          rmdir: (path: string) => new Promise((resolve, reject) => {
            fs.rmdir(path, (err: any) => err ? reject(err) : resolve(undefined));
          }),
          exists: (path: string) => new Promise((resolve) => {
            fs.exists(path, (exists: boolean) => resolve(exists));
          }),
        };
      } else {
        pfs = fs.promises;
      }
      
      isInitialized = true;
      debugLog('BrowserFS initialized successfully');
      // Ensure repo root exists
      fs.mkdir(DIR, { recursive: true }, (err: any) => {
        if (err && err.code !== 'EEXIST') {
          debugLog('Error creating repo directory:', err);
        }
        debugLog('Repo directory created/verified');
        resolve();
      });
    });
  });
}

export async function getFS() {
  await ensureBufferReady();
  await ensureFSReady();
  
  // Double-check that fs is properly initialized
  if (!fs) {
    throw new Error('Filesystem failed to initialize');
  }
  
  // Ensure fs has the required methods
  if (!fs.readdir || !fs.stat || !fs.readFile || !fs.writeFile) {
    throw new Error('Filesystem is missing required methods');
  }
  
  return fs;
}

// Recursively list all files in a directory
export async function listFiles(dir = DIR): Promise<string[]> {
  await ensureFSReady();
  debugLog(`Listing files in directory: ${dir}`);
  let results: string[] = [];
  try {
    const entries = await pfs.readdir(dir);
    for (const entry of entries) {
      // Skip .git directory and other hidden files
      if (entry.startsWith('.')) continue;
      
      const fullPath = dir + '/' + entry;
      const stat = await pfs.stat(fullPath);
      if (stat.isFile()) {
        results.push(fullPath);
      } else if (stat.isDirectory()) {
        results = results.concat(await listFiles(fullPath));
      }
    }
    debugLog(`Found ${results.length} files in ${dir}`);
  } catch (err) {
    debugLog(`Error listing files in ${dir}:`, err);
  }
  return results;
}

// Read file content as string
export async function readFile(path: string): Promise<string> {
  await ensureFSReady();
  debugLog(`Reading file: ${path}`);
  const buf = await pfs.readFile(path, { encoding: 'utf8' });
  return typeof buf === 'string' ? buf : new TextDecoder().decode(buf);
}

// Write file content
export async function writeFile(path: string, content: string): Promise<void> {
  await ensureFSReady();
  debugLog(`Writing file: ${path} (${content.length} chars)`);
  // Ensure directory exists
  const dirPath = path.substring(0, path.lastIndexOf('/'));
  if (dirPath && dirPath !== DIR) {
    debugLog(`Creating directory: ${dirPath}`);
    await pfs.mkdir(dirPath, { recursive: true });
  }
  debugLog(`Writing content to: ${path}`);
  await pfs.writeFile(path, content, { encoding: 'utf8' });
  debugLog(`File written successfully: ${path}`);
}

export default {
  listFiles,
  readFile,
  writeFile,
};
