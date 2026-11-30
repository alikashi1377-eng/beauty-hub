import test from 'node:test';
import assert from 'node:assert/strict';
import { importWithRetry, isChunkLoadError } from './lazyWithRetry';

test('isChunkLoadError detects Vite dynamic import errors', () => {
  assert.equal(
    isChunkLoadError(
      new TypeError(
        'Failed to fetch dynamically imported module: https://example.com/src/components/navigation/BusinessSidebar.tsx'
      )
    ),
    true
  );
  assert.equal(
    isChunkLoadError(new Error('Importing a module script failed.')),
    true
  );
  assert.equal(isChunkLoadError(new Error('Normal validation error')), false);
});

test('importWithRetry retries once on transient dynamic import error and succeeds', async () => {
  let attempts = 0;
  const result = await importWithRetry(
    async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new TypeError(
          'Failed to fetch dynamically imported module: /src/Chunk.tsx'
        );
      }
      return { ok: true };
    },
    1,
    10
  );
  assert.equal(attempts, 2);
  assert.deepEqual(result, { ok: true });
});

test('importWithRetry does not retry non-chunk errors', async () => {
  let attempts = 0;
  await assert.rejects(
    () =>
      importWithRetry(
        async () => {
          attempts += 1;
          throw new Error('Syntax error');
        },
        2,
        10
      ),
    /Syntax error/
  );
  assert.equal(attempts, 1);
});
