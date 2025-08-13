import { describe, it, expect, beforeEach, vi } from 'vitest';
import { initializeBuffer, ensureBufferReady, validateBuffer } from '../utils/bufferPolyfill';

// Mock DOM methods
Object.defineProperty(document, 'createElement', {
  value: vi.fn(),
  writable: true,
});

Object.defineProperty(document.head, 'appendChild', {
  value: vi.fn(),
  writable: true,
});

describe('Enhanced Buffer Polyfill', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Clear any existing Buffer
    delete (window as any).Buffer;
    delete (window as any).buffer;
  });

  describe('validateBuffer', () => {
    it('should validate Buffer with all required methods', () => {
      const mockBuffer = vi.fn();
      mockBuffer.isBuffer = vi.fn();
      mockBuffer.concat = vi.fn();
      mockBuffer.alloc = vi.fn(() => ({
        toString: vi.fn(),
        slice: vi.fn(),
        copy: vi.fn(),
      }));
      mockBuffer.from = vi.fn();

      expect(validateBuffer(mockBuffer)).toBe(true);
    });

    it('should reject Buffer missing static methods', () => {
      const mockBuffer = vi.fn();
      mockBuffer.isBuffer = vi.fn();
      // Missing concat, alloc, from

      expect(validateBuffer(mockBuffer)).toBe(false);
    });

    it('should reject Buffer missing instance methods', () => {
      const mockBuffer = vi.fn();
      mockBuffer.isBuffer = vi.fn();
      mockBuffer.concat = vi.fn();
      mockBuffer.alloc = vi.fn(() => ({
        toString: vi.fn(),
        // Missing slice and copy
      }));
      mockBuffer.from = vi.fn();

      expect(validateBuffer(mockBuffer)).toBe(false);
    });
  });

  describe('initializeBuffer', () => {
    it('should resolve immediately if Buffer is already properly initialized', async () => {
      // Mock properly initialized Buffer
      (window as any).Buffer = {
        isBuffer: vi.fn(),
        concat: vi.fn(),
        alloc: vi.fn(() => ({
          toString: vi.fn(),
          slice: vi.fn(),
          copy: vi.fn(),
        })),
        from: vi.fn(),
      };

      await expect(initializeBuffer()).resolves.toBeUndefined();
    });

    it('should load Buffer polyfill if not available', async () => {
      const mockScript = {
        onload: null as any,
        onerror: null as any,
        src: '',
      };

      vi.mocked(document.createElement).mockReturnValue(mockScript as any);

      const initPromise = initializeBuffer();

      // Mock successful Buffer load
      (window as any).buffer = {
        Buffer: {
          isBuffer: vi.fn(),
          concat: vi.fn(),
          alloc: vi.fn(() => ({
            toString: vi.fn(),
            slice: vi.fn(),
            copy: vi.fn(),
          })),
          from: vi.fn(),
        }
      };

      // Trigger onload
      mockScript.onload();

      await expect(initPromise).resolves.toBeUndefined();
      expect((window as any).Buffer).toBeDefined();
    });

    it('should create minimal Buffer implementation on CDN failure', async () => {
      const mockScript = {
        onload: null as any,
        onerror: null as any,
        src: '',
      };

      vi.mocked(document.createElement).mockReturnValue(mockScript as any);

      const initPromise = initializeBuffer();

      // Trigger onerror to activate fallback
      mockScript.onerror();

      await expect(initPromise).resolves.toBeUndefined();
      
      // Verify minimal Buffer was created
      expect((window as any).Buffer).toBeDefined();
      expect(typeof (window as any).Buffer.isBuffer).toBe('function');
      expect(typeof (window as any).Buffer.concat).toBe('function');
      expect(typeof (window as any).Buffer.alloc).toBe('function');
      expect(typeof (window as any).Buffer.from).toBe('function');
    });

    it('should handle validation failure after loading', async () => {
      const mockScript = {
        onload: null as any,
        onerror: null as any,
        src: '',
      };

      vi.mocked(document.createElement).mockReturnValue(mockScript as any);

      const initPromise = initializeBuffer();

      // Mock Buffer load but with missing methods
      (window as any).buffer = {
        Buffer: {
          isBuffer: vi.fn(),
          // Missing other required methods
        }
      };

      // Trigger onload
      mockScript.onload();

      await expect(initPromise).rejects.toThrow('Buffer loaded but missing required methods');
    });
  });

  describe('ensureBufferReady', () => {
    it('should initialize Buffer if not ready', async () => {
      const mockScript = {
        onload: null as any,
        onerror: null as any,
        src: '',
      };

      vi.mocked(document.createElement).mockReturnValue(mockScript as any);

      const readyPromise = ensureBufferReady();

      // Mock successful Buffer load
      (window as any).buffer = {
        Buffer: {
          isBuffer: vi.fn(),
          concat: vi.fn(),
          alloc: vi.fn(() => ({
            toString: vi.fn(),
            slice: vi.fn(),
            copy: vi.fn(),
          })),
          from: vi.fn(),
        }
      };

      // Trigger onload
      mockScript.onload();

      await expect(readyPromise).resolves.toBeUndefined();
    });

    it('should resolve immediately if Buffer is already ready', async () => {
      (window as any).Buffer = {
        isBuffer: vi.fn(),
        concat: vi.fn(),
        alloc: vi.fn(() => ({
          toString: vi.fn(),
          slice: vi.fn(),
          copy: vi.fn(),
        })),
        from: vi.fn(),
      };

      await expect(ensureBufferReady()).resolves.toBeUndefined();
    });

    it('should throw error if validation fails after initialization', async () => {
      const mockScript = {
        onload: null as any,
        onerror: null as any,
        src: '',
      };

      vi.mocked(document.createElement).mockReturnValue(mockScript as any);

      const readyPromise = ensureBufferReady();

      // Mock Buffer load but validation will fail
      (window as any).buffer = {
        Buffer: {
          // Missing required methods
        }
      };

      // Trigger onload
      mockScript.onload();

      await expect(readyPromise).rejects.toThrow('Buffer initialization completed but validation failed');
    });
  });

  describe('Minimal Buffer Implementation', () => {
    it('should create working minimal Buffer when CDN fails', async () => {
      const mockScript = {
        onload: null as any,
        onerror: null as any,
        src: '',
      };

      vi.mocked(document.createElement).mockReturnValue(mockScript as any);

      const initPromise = initializeBuffer();

      // Trigger onerror to create minimal Buffer
      mockScript.onerror();

      await initPromise;

      const Buffer = (window as any).Buffer;
      
      // Test Buffer creation
      const buf1 = Buffer.alloc(5);
      expect(buf1.length).toBe(5);
      
      const buf2 = Buffer.from('hello');
      expect(buf2.toString()).toBe('hello');
      
      // Test Buffer.isBuffer
      expect(Buffer.isBuffer(buf1)).toBe(true);
      expect(Buffer.isBuffer({})).toBe(false);
      
      // Test Buffer.concat
      const concatenated = Buffer.concat([buf1, buf2]);
      expect(concatenated.length).toBe(buf1.length + buf2.length);
    });
  });
});