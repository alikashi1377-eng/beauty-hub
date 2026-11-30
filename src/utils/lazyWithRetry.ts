import React from 'react';

const CHUNK_RELOAD_STORAGE_KEY = 'timeto_chunk_reload_ts';
const CHUNK_RELOAD_COOLDOWN_MS = 10_000;

export function isChunkLoadError(error: unknown): boolean {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : '';
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Loading chunk [\d]+ failed/i.test(
    message
  );
}

export async function importWithRetry<T>(
  importer: () => Promise<T>,
  retries = 1,
  retryDelayMs = 250
): Promise<T> {
  try {
    return await importer();
  } catch (error) {
    if (retries > 0 && isChunkLoadError(error)) {
      await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
      return importWithRetry(importer, retries - 1, retryDelayMs * 2);
    }

    if (typeof window !== 'undefined' && isChunkLoadError(error)) {
      try {
        const lastReloadRaw = window.sessionStorage.getItem(
          CHUNK_RELOAD_STORAGE_KEY
        );
        const lastReloadTs = lastReloadRaw ? Number(lastReloadRaw) : 0;
        const now = Date.now();
        if (!lastReloadTs || now - lastReloadTs > CHUNK_RELOAD_COOLDOWN_MS) {
          window.sessionStorage.setItem(CHUNK_RELOAD_STORAGE_KEY, String(now));
          window.location.reload();
          return new Promise<T>(() => {});
        }
      } catch {
        // Fallback: rethrow to ErrorBoundary if sessionStorage is unavailable
      }
    }

    throw error;
  }
}

export function lazyWithRetry<T extends React.ComponentType<any>>(
  importer: () => Promise<{ default: T }>
): React.LazyExoticComponent<T> {
  return React.lazy(() => importWithRetry(importer));
}
