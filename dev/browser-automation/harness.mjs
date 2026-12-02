import { readFile, mkdir, mkdtemp } from 'node:fs/promises';
import { appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = fileURLToPath(new URL('../../', import.meta.url));
export async function readExtensionManifest(directory) {
  let manifest;
  try {
    manifest = JSON.parse(await readFile(join(directory, 'manifest.json'), 'utf8'));
  } catch (cause) {
    throw new Error('Extension build unavailable. Run npm run build first.', { cause });
  }
  const hasServiceWorker = typeof manifest.background?.service_worker === 'string';
  const supported = manifest.manifest_version === 3 && hasServiceWorker;
  if (!supported) throw new Error('Expected a Manifest V3 service worker build.');
  return manifest;
}
export function diagnosticUrl(value) {
  try {
    const url = new URL(value);
    const allowed = ['http:', 'https:', 'chrome-extension:'].includes(url.protocol);
    if (!allowed) return '[omitted]';
    return `${url.protocol}//${url.host}${url.pathname}`;
  } catch {
    return '[omitted]';
  }
}

/** Fresh profiles only: never attach to a personal browser or reuse wallet state. */
export async function launchExtension({ headless = true, handleSignals = true } = {}) {
  const extensionDirectory = join(projectRoot, '.output/chrome-mv3');
  await readExtensionManifest(extensionDirectory);
  process.env.PLAYWRIGHT_BROWSERS_PATH = join(projectRoot, '.local/playwright-browsers');
  const { chromium } = await import('@playwright/test');
  const artifactsRoot = join(projectRoot, '.local/browser-automation');
  await mkdir(artifactsRoot, { recursive: true, mode: 0o700 });
  const artifacts = await mkdtemp(join(artifactsRoot, 'run-'));
  const profile = join(artifacts, 'profile');
  const log = join(artifacts, 'events.jsonl');
  let eventCount = 0;
  const pageErrors = [];
  function record(event) {
    if (eventCount >= 500) return;
    eventCount++;
    appendFileSync(log, `${JSON.stringify({ at: new Date().toISOString(), ...event })}\n`, {
      mode: 0o600,
    });
  }
  function observePage(page) {
    // Metadata only: console arguments and response bodies can contain wallet secrets.
    page.on('console', (message) =>
      record({
        kind: 'console',
        level: message.type(),
        url: diagnosticUrl(message.location().url),
        line: message.location().lineNumber,
      }),
    );
    page.on('pageerror', (error) => {
      pageErrors.push(error.name);
      record({ kind: 'pageerror', name: error.name });
    });
    page.on('requestfailed', (request) =>
      record({
        kind: 'requestfailed',
        method: request.method(),
        url: diagnosticUrl(request.url()),
      }),
    );
  }
  let context;
  try {
    context = await chromium.launchPersistentContext(profile, {
      channel: 'chromium',
      headless,
      handleSIGINT: handleSignals,
      handleSIGTERM: handleSignals,
      viewport: { width: 400, height: 600 },
      args: [
        `--disable-extensions-except=${extensionDirectory}`,
        `--load-extension=${extensionDirectory}`,
      ],
    });
    context.setDefaultTimeout(15000);
    context.on('page', observePage);
    context.pages().forEach(observePage);
    const worker =
      context.serviceWorkers()[0] ??
      (await context.waitForEvent('serviceworker', { timeout: 15000 }));
    const extensionId = new URL(worker.url()).host;
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/popup.html`);
    record({ kind: 'started', extensionId });
    async function screenshot(name) {
      if (!/^[a-z0-9][a-z0-9-]*$/.test(name))
        throw new Error(
          'Screenshot name must contain only lowercase letters, digits and hyphens.',
        );
      const path = join(artifacts, `${name}.png`);
      await page.screenshot({ path, fullPage: true });
      return path;
    }
    return { context, page, extensionId, artifacts, profile, log, pageErrors, screenshot };
  } catch (error) {
    await context?.close();
    throw error;
  }
}
