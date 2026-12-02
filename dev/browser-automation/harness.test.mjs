import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readExtensionManifest, diagnosticUrl } from './harness.mjs';

test('missing extension build reports the build command', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'extension-build-'));
  try {
    await assert.rejects(readExtensionManifest(directory), /npm run build/);
  } finally {
    await rm(directory, { recursive: true });
  }
});
test('only an MV3 build with a service worker is accepted', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'extension-manifest-'));
  try {
    for (const manifest of [{ manifest_version: 2 }, { manifest_version: 3 }]) {
      await writeFile(join(directory, 'manifest.json'), JSON.stringify(manifest));
      await assert.rejects(readExtensionManifest(directory), /Manifest V3 service worker/);
    }
    const manifest = { manifest_version: 3, background: { service_worker: 'background.js' } };
    await writeFile(join(directory, 'manifest.json'), JSON.stringify(manifest));
    assert.deepEqual(await readExtensionManifest(directory), manifest);
  } finally {
    await rm(directory, { recursive: true });
  }
});
test('diagnostic URLs omit credentials, query strings and fragments', () => {
  assert.equal(
    diagnosticUrl('https://user:password@example.test/path?token=secret#seed'),
    'https://example.test/path',
  );
  assert.equal(diagnosticUrl('data:text/plain,private'), '[omitted]');
  assert.equal(diagnosticUrl('not a URL'), '[omitted]');
});
