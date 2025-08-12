// Buffer polyfill to ensure proper initialization for git operations
// This addresses the "Buffer is not properly initialized" error

export function initializeBuffer(): Promise<void> {
  return new Promise((resolve, reject) => {
    try {
      // Check if Buffer is already available
      if (typeof window !== 'undefined' && window.Buffer) {
        console.log('[Buffer] Already initialized');
        resolve();
        return;
      }

      // Load buffer polyfill if not available
      const script = document.createElement('script');
      script.src = 'https://unpkg.com/buffer@6.0.3/index.js';
      script.onload = () => {
        try {
          // Get Buffer from the loaded package
          const BufferLib = (window as any).buffer?.Buffer || (window as any).Buffer;
          
          if (BufferLib) {
            // Set as global Buffer
            (window as any).Buffer = BufferLib;
            
            // Verify all required methods exist
            const hasIsBuffer = typeof BufferLib.isBuffer === 'function';
            const hasConcat = typeof BufferLib.concat === 'function';
            const hasAlloc = typeof BufferLib.alloc === 'function';
            const hasFrom = typeof BufferLib.from === 'function';
            
            console.log('[Buffer] Initialization complete:', {
              hasIsBuffer,
              hasConcat,
              hasAlloc,
              hasFrom,
              constructor: BufferLib.name
            });
            
            if (hasIsBuffer && hasConcat && hasAlloc && hasFrom) {
              resolve();
            } else {
              reject(new Error('Buffer is missing required methods'));
            }
          } else {
            reject(new Error('Buffer not found after package load'));
          }
        } catch (error) {
          reject(new Error(`Error setting up Buffer: ${error}`));
        }
      };
      
      script.onerror = () => {
        reject(new Error('Failed to load Buffer polyfill'));
      };
      
      document.head.appendChild(script);
    } catch (error) {
      reject(new Error(`Buffer initialization failed: ${error}`));
    }
  });
}

// Ensure Buffer is available before any git operations
export async function ensureBufferReady(): Promise<void> {
  if (typeof window !== 'undefined') {
    const buffer = (window as any).Buffer;
    if (!buffer || typeof buffer.isBuffer !== 'function' || typeof buffer.concat !== 'function') {
      console.log('[Buffer] Not ready, initializing...');
      await initializeBuffer();
    } else {
      console.log('[Buffer] Already ready');
    }
  }
}