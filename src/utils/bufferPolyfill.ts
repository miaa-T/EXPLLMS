// Enhanced Buffer polyfill with comprehensive initialization and error handling
// This addresses Enhancement 1: Repository Configuration Error Resolution

// Global flag to track initialization state
let isInitializing = false;
let initializationPromise: Promise<void> | null = null;

export function initializeBuffer(): Promise<void> {
  // Prevent multiple simultaneous initializations
  if (isInitializing && initializationPromise) {
    return initializationPromise;
  }
  
  isInitializing = true;
  initializationPromise = performInitialization();
  
  return initializationPromise.finally(() => {
    isInitializing = false;
    initializationPromise = null;
  });
}

function performInitialization(): Promise<void> {
  return new Promise((resolve, reject) => {
    try {
      // Check if Buffer is already properly initialized
      if (typeof window !== 'undefined' && window.Buffer && validateBuffer(window.Buffer)) {
        console.log('[Buffer] Already properly initialized');
        resolve();
        return;
      }

      console.log('[Buffer] Initializing Buffer polyfill...');

      // Method 1: Try to use existing buffer package if available
      if (typeof window !== 'undefined' && (window as any).buffer?.Buffer) {
        const BufferLib = (window as any).buffer.Buffer;
        if (validateBuffer(BufferLib)) {
          (window as any).Buffer = BufferLib;
          console.log('[Buffer] Initialized from existing buffer package');
          resolve();
          return;
        }
      }

      // Method 2: Load buffer polyfill dynamically
      const script = document.createElement('script');
      script.src = 'https://unpkg.com/buffer@6.0.3/index.js';
      
      script.onload = () => {
        try {
          // Try multiple ways to get Buffer
          let BufferLib = null;
          
          // Try window.buffer.Buffer first
          if ((window as any).buffer?.Buffer) {
            BufferLib = (window as any).buffer.Buffer;
            console.log('[Buffer] Found Buffer at window.buffer.Buffer');
          }
          // Try window.Buffer
          else if ((window as any).Buffer) {
            BufferLib = (window as any).Buffer;
            console.log('[Buffer] Found Buffer at window.Buffer');
          }
          // Try require if available
          else if (typeof require !== 'undefined') {
            try {
              BufferLib = require('buffer').Buffer;
              console.log('[Buffer] Found Buffer via require');
            } catch (e) {
              console.log('[Buffer] Require method failed:', e);
            }
          }

          if (BufferLib && validateBuffer(BufferLib)) {
            // Set as global Buffer
            (window as any).Buffer = BufferLib;
            
            // Also ensure it's available as buffer.Buffer for compatibility
            if (!(window as any).buffer) {
              (window as any).buffer = { Buffer: BufferLib };
            }
            
            console.log('[Buffer] Successfully initialized with all required methods');
            resolve();
          } else {
            console.log('[Buffer] Buffer loaded but validation failed, creating minimal implementation');
            createMinimalBuffer();
            resolve();
          }
        } catch (error) {
          console.log('[Buffer] Error setting up Buffer, creating minimal implementation:', error);
          try {
            createMinimalBuffer();
            resolve();
          } catch (fallbackError) {
            reject(new Error(`Failed to load Buffer polyfill and fallback failed: ${fallbackError}`));
          }
        }
      };
      
      script.onerror = () => {
        // Fallback: Create minimal Buffer implementation
        console.log('[Buffer] CDN failed, creating minimal Buffer implementation');
        try {
          createMinimalBuffer();
          resolve();
        } catch (fallbackError) {
          reject(new Error(`Failed to load Buffer polyfill and fallback failed: ${fallbackError}`));
        }
      };
      
      document.head.appendChild(script);
    } catch (error) {
      reject(new Error(`Buffer initialization failed: ${error}`));
    }
  });
}

// Validate that Buffer has all required methods
function validateBuffer(BufferConstructor: any): boolean {
  if (!BufferConstructor || typeof BufferConstructor !== 'function') {
    console.log('[Buffer] BufferConstructor is not a function:', typeof BufferConstructor);
    return false;
  }

  const requiredMethods = ['isBuffer', 'concat', 'alloc', 'from'];
  const requiredInstanceMethods = ['toString', 'slice'];

  // Check static methods
  for (const method of requiredMethods) {
    if (typeof BufferConstructor[method] !== 'function') {
      console.log(`[Buffer] Missing static method: ${method}`);
      return false;
    }
  }

  // Check instance methods by creating a test buffer
  try {
    const testBuffer = BufferConstructor.alloc(1);
    if (!testBuffer) {
      console.log('[Buffer] Failed to create test buffer');
      return false;
    }
    for (const method of requiredInstanceMethods) {
      if (typeof testBuffer[method] !== 'function') {
        console.log(`[Buffer] Missing instance method: ${method}`);
        return false;
      }
    }
  } catch (e) {
    console.log('[Buffer] Failed to create test buffer:', e);
    return false;
  }

  return true;
}

// Create minimal Buffer implementation as fallback
function createMinimalBuffer() {
  // Create a proper Buffer constructor that extends Uint8Array
  function MinimalBuffer(data: any, encoding?: string): any {
    let uint8Array: Uint8Array;
    
    if (typeof data === 'string') {
      uint8Array = new TextEncoder().encode(data);
    } else if (data instanceof ArrayBuffer) {
      uint8Array = new Uint8Array(data);
    } else if (data instanceof Uint8Array) {
      uint8Array = new Uint8Array(data);
    } else if (typeof data === 'number') {
      uint8Array = new Uint8Array(data);
    } else if (Array.isArray(data)) {
      uint8Array = new Uint8Array(data);
    } else {
      uint8Array = new Uint8Array(0);
    }
    
    // Create a new Uint8Array that will serve as our Buffer
    const buffer = new Uint8Array(uint8Array);
    
    // Add Buffer-specific methods directly to the Uint8Array instance
    Object.setPrototypeOf(buffer, MinimalBuffer.prototype);
    
    return buffer;
  }
  
  // Set up prototype chain: MinimalBuffer -> Uint8Array -> Object
  MinimalBuffer.prototype = Object.create(Uint8Array.prototype);
  MinimalBuffer.prototype.constructor = MinimalBuffer;
  
  // Add Symbol.toStringTag to prototype
  Object.defineProperty(MinimalBuffer.prototype, Symbol.toStringTag, {
    value: 'Uint8Array',
    configurable: false
  });

  MinimalBuffer.isBuffer = (obj: any) => obj instanceof MinimalBuffer;
  
  MinimalBuffer.concat = (list: any[]) => {
    const totalLength = list.reduce((sum, buf) => sum + buf.length, 0);
    const result = new MinimalBuffer(totalLength);
    let offset = 0;
    for (const buf of list) {
      result.set(buf, offset);
      offset += buf.length;
    }
    return result;
  };
  
  MinimalBuffer.alloc = (size: number) => new MinimalBuffer(size);
  
  MinimalBuffer.from = (data: any, encoding?: string) => new MinimalBuffer(data, encoding);

  MinimalBuffer.prototype.toString = function(encoding = 'utf8') {
    return new TextDecoder().decode(this);
  };

  MinimalBuffer.prototype.slice = function(start = 0, end = this.length) {
    const sliced = Uint8Array.prototype.slice.call(this, start, end);
    return new MinimalBuffer(sliced);
  };

  MinimalBuffer.prototype.write = function(string, offset = 0, length, encoding = 'utf8') {
    const bytes = new TextEncoder().encode(string);
    const writeLength = Math.min(bytes.length, this.length - offset);
    this.set(bytes.slice(0, writeLength), offset);
    return writeLength;
  };

  MinimalBuffer.prototype.copy = function(target, targetStart = 0, sourceStart = 0, sourceEnd = this.length) {
    const sourceData = this.slice(sourceStart, sourceEnd);
    if (target.set) {
      target.set(sourceData, targetStart);
    }
    return sourceData.length;
  };

  MinimalBuffer.prototype.writeUInt32BE = function(value, offset = 0) {
    const view = new DataView(this.buffer, this.byteOffset, this.byteLength);
    view.setUint32(offset, value, false); // false = big endian
    return offset + 4;
  };

  MinimalBuffer.prototype.writeUInt32LE = function(value, offset = 0) {
    const view = new DataView(this.buffer, this.byteOffset, this.byteLength);
    view.setUint32(offset, value, true); // true = little endian
    return offset + 4;
  };

  MinimalBuffer.prototype.readUInt32BE = function(offset = 0) {
    const view = new DataView(this.buffer, this.byteOffset, this.byteLength);
    return view.getUint32(offset, false); // false = big endian
  };

  MinimalBuffer.prototype.readUInt32LE = function(offset = 0) {
    const view = new DataView(this.buffer, this.byteOffset, this.byteLength);
    return view.getUint32(offset, true); // true = little endian
  };

  MinimalBuffer.prototype.writeUInt16BE = function(value, offset = 0) {
    const view = new DataView(this.buffer, this.byteOffset, this.byteLength);
    view.setUint16(offset, value, false); // false = big endian
    return offset + 2;
  };

  MinimalBuffer.prototype.writeUInt16LE = function(value, offset = 0) {
    const view = new DataView(this.buffer, this.byteOffset, this.byteLength);
    view.setUint16(offset, value, true); // true = little endian
    return offset + 2;
  };

  MinimalBuffer.prototype.readUInt16BE = function(offset = 0) {
    const view = new DataView(this.buffer, this.byteOffset, this.byteLength);
    return view.getUint16(offset, false); // false = big endian
  };

  MinimalBuffer.prototype.readUInt16LE = function(offset = 0) {
    const view = new DataView(this.buffer, this.byteOffset, this.byteLength);
    return view.getUint16(offset, true); // true = little endian
  };

  MinimalBuffer.prototype.writeUInt8 = function(value, offset = 0) {
    this[offset] = value & 0xFF;
    return offset + 1;
  };

  MinimalBuffer.prototype.readUInt8 = function(offset = 0) {
    return this[offset];
  };
  
  // Add additional methods for git compatibility
  MinimalBuffer.prototype.writeInt32BE = function(value, offset = 0) {
    const view = new DataView(this.buffer, this.byteOffset, this.byteLength);
    view.setInt32(offset, value, false); // false = big endian
    return offset + 4;
  };

  MinimalBuffer.prototype.writeInt32LE = function(value, offset = 0) {
    const view = new DataView(this.buffer, this.byteOffset, this.byteLength);
    view.setInt32(offset, value, true); // true = little endian
    return offset + 4;
  };

  MinimalBuffer.prototype.readInt32BE = function(offset = 0) {
    const view = new DataView(this.buffer, this.byteOffset, this.byteLength);
    return view.getInt32(offset, false); // false = big endian
  };

  MinimalBuffer.prototype.readInt32LE = function(offset = 0) {
    const view = new DataView(this.buffer, this.byteOffset, this.byteLength);
    return view.getInt32(offset, true); // true = little endian
  };

  MinimalBuffer.prototype.fill = function(value, offset = 0, end = this.length) {
    const fillValue = typeof value === 'string' ? value.charCodeAt(0) : value;
    for (let i = offset; i < end && i < this.length; i++) {
      this[i] = fillValue & 0xFF;
    }
    return this;
  };

  MinimalBuffer.prototype.indexOf = function(value, byteOffset = 0) {
    const searchValue = typeof value === 'string' ? value.charCodeAt(0) : value;
    for (let i = byteOffset; i < this.length; i++) {
      if (this[i] === searchValue) {
        return i;
      }
    }
    return -1;
  };

  MinimalBuffer.prototype.includes = function(value, byteOffset = 0) {
    return this.indexOf(value, byteOffset) !== -1;
  };

  // Override subarray to return MinimalBuffer instances
  MinimalBuffer.prototype.subarray = function(start = 0, end = this.length) {
    const subarr = Uint8Array.prototype.subarray.call(this, start, end);
    return new MinimalBuffer(subarr);
  };
  
  (window as any).Buffer = MinimalBuffer;
  (window as any).buffer = { Buffer: MinimalBuffer };
  
  console.log('[Buffer] Minimal Buffer implementation created');
}

// Ensure Buffer is available before any git operations
export async function ensureBufferReady(): Promise<void> {
  if (typeof window !== 'undefined') {
    const buffer = (window as any).Buffer;
    if (!buffer || !validateBuffer(buffer)) {
      console.log('[Buffer] Not ready, initializing...');
      await initializeBuffer();
      
      // Double-check after initialization
      const newBuffer = (window as any).Buffer;
      if (!newBuffer || !validateBuffer(newBuffer)) {
        throw new Error('Buffer initialization completed but validation failed');
      }
    } else {
      console.log('[Buffer] Already ready and validated');
    }
  }
}

// Export validation function for testing
export { validateBuffer };