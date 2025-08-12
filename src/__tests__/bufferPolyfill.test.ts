import { describe, it, expect, beforeEach, vi } from 'vitest';
import { initializeBuffer, ensureBufferReady } from '../utils/bufferPolyfill';

// Mock DOM methods
Object.defineProperty(document, 'createElement', {
  value: vi.fn(),
  writable: true,
});

Object.defineProperty(document.head, 'appendChild', {
  value: vi.fn(),
  writable: true,
});

describe('Buffer Polyfill', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Clear any existing Buffer
    delete (window as any).Buffer;
    delete (window as any).buffer;
  });

  describe('initializeBuffer', () => {
    it('should resolve immediately if Buffer is already available', async () => {
      // Mock Buffer as already available
      (window as any).Buffer = {
        isBuffer: vi.fn(),
        concat: vi.fn(),
        alloc: vi.fn(),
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
          alloc: vi.fn(),
          from: vi.fn(),
        }
      };

      // Trigger onload
      mockScript.onload();

      await expect(initPromise).resolves.toBeUndefined();
      expect((window as any).Buffer).toBeDefined();
    });

    it('should reject if Buffer loading fails', async () => {
      const mockScript = {
        onload: null as any,
        onerror: null as any,
        src: '',
      };

      vi.mocked(document.createElement).mockReturnValue(mockScript as any);

      const initPromise = initializeBuffer();

      // Trigger onerror
      mockScript.onerror();

      await expect(initPromise).rejects.toThrow('Failed to load Buffer polyfill');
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
          alloc: vi.fn(),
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
        alloc: vi.fn(),
        from: vi.fn(),
      };

      await expect(ensureBufferReady()).resolves.toBeUndefined();
    });
  });
});