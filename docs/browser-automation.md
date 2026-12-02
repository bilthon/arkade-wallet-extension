# Automate an isolated extension browser

Use Playwright's bundled Chromium to interact with a fresh extension profile and save screenshots. This tooling is independent of the grouped-exit feature. It never attaches to your personal Chrome profile.

## Quick path

From the repository root (macOS/Linux):

```sh
npm install
npm run browser:install
npm run build
npm run browser:test
```

The smoke test opens the welcome screen, clicks **Import an existing wallet**, enters the deliberately invalid text `not a seed`, verifies that import stays disabled, and returns to welcome. It reloads the page to confirm that no wallet was created. It does not submit an import, generate a wallet, fund anything, broadcast a transaction or mine blocks.

For a visible browser:

```sh
npm run browser:test -- --headed
npm run browser:open
```

`browser:open` prints its initial screenshot and diagnostics paths and leaves the isolated window open for interaction. Close that window or press Ctrl+C to stop it. Each invocation starts a **new** profile; it does not resume a previous test wallet.

## Build and artifacts

Run `npm run build` again after source changes. The harness loads `.output/chrome-mv3`; it does not rebuild automatically. WXT reads your existing local environment overrides during the build. Keep the intended `WXT_REGTEST_ARK_PORT`, `WXT_REGTEST_ESPLORA_PORT` and `WXT_REGTEST_DELEGATE_PORT` settings; this tooling does not change endpoints or start backend services.

| Path                                           | Contents                                                |
| ---------------------------------------------- | ------------------------------------------------------- |
| `.local/playwright-browsers/`                  | Project-local Chromium download                         |
| `.local/browser-automation/run-*/profile/`     | Fresh isolated browser storage                          |
| `.local/browser-automation/run-*/*.png`        | Screenshots, including a failure capture when possible  |
| `.local/browser-automation/run-*/events.jsonl` | Up to 500 console/error/request-failure metadata events |
| `.local/browser-automation/test-results/`      | Playwright attachments and test output                  |

These paths are ignored by Git. Profiles and screenshots are retained, not automatically deleted. Use disposable test data only: manually entered secrets can remain in the profile or screenshots. Diagnostics deliberately omit console arguments, error messages, network bodies, URL credentials, query strings and fragments; they are metadata, not a complete debugging trace. HTTP URL paths remain visible.

## Scripted interactions

The shared helper returns a real Playwright page/context for agent-driven navigation, clicks, inputs and screenshots:

```sh
PLAYWRIGHT_BROWSERS_PATH=.local/playwright-browsers node --input-type=module <<'JS'
import { launchExtension } from './dev/browser-automation/harness.mjs';
const session = await launchExtension({ headless: false });
try {
  await session.page.getByRole('heading', { name: 'Arkade Wallet', exact: true }).waitFor();
  console.log(await session.screenshot('welcome'));
} finally {
  await session.context.close();
}
JS
```

Set `PLAYWRIGHT_BROWSERS_PATH` before starting a Playwright process; the npm scripts do this. The helper is not a remote-control server and exposes no debugging port.

## Checks and boundaries

```sh
npm run browser:unit
npm run browser:test
npm run compile
```

Browser smoke tests live under `dev/browser-automation/*.spec.mjs`, outside the existing Vitest suite. `browser:unit` checks build validation and diagnostic URL filtering without launching Chromium. Playwright retries are disabled.

The smoke test proves browser startup and safe onboarding interactions only, not regtest transaction flows. Wallet creation, funding, exit approval, transaction publication and mining require separately scoped test authorization. Do not use a real wallet or a recovery phrase with real funds in this harness.

## Troubleshooting

- **Missing build:** run `npm run build` from the repository root.
- **Missing browser executable:** run `npm run browser:install`; do not substitute your personal Chrome binary.
- **Smoke failure:** inspect the printed run directory, screenshots and metadata log. No automatic retry resets the evidence.
- **Backend connection errors after manual onboarding:** check the build's endpoint overrides and running backend services separately.

[Playwright's extension guidance](https://playwright.dev/docs/chrome-extensions) requires a persistent context and bundled Chromium for extension loading. The harness uses the `chromium` channel so the same extension can run headless or visibly.
