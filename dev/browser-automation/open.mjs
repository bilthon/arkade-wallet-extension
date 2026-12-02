import { launchExtension } from './harness.mjs';

// This launcher owns signal cleanup; Playwright's default SIGINT handler exits with 130.
const session = await launchExtension({ headless: false, handleSignals: false });
let closing = false;
async function close() {
  if (closing) return;
  closing = true;
  await session.context.close();
}
process.once('SIGINT', close);
process.once('SIGTERM', close);
session.context.once('close', () => {
  process.removeListener('SIGINT', close);
  process.removeListener('SIGTERM', close);
});
try {
  await session.page.getByRole('heading', { name: 'Arkade Wallet', exact: true }).waitFor();
  console.log(`Screenshot: ${await session.screenshot('welcome')}`);
  console.log(`Diagnostics: ${session.log}`);
  console.log(
    'Isolated browser ready. Close its window or press Ctrl+C to stop. Use test wallets only.',
  );
} catch (error) {
  await close();
  throw error;
}
