import type { E2EConfig } from 'e2e';
import { web } from '@e2e-dev/web';

// End-to-end tests of the web version in Chromium (npm run test:e2e), on the built page (npm run build first) as
// Cloudflare serves it, headers and all.
//
// No model is configured, so tests use exact locators and assertions only.
//
// E2E_CDP_ENDPOINT (for example http://127.0.0.1:9222) attaches to a Chromium that is already running instead of
// launching one: useful where the browser download is blocked.
const cdpEndpoint = process.env.E2E_CDP_ENDPOINT;

export default {
  tests: ['e2e/**/*.e2e.ts'],
  workers: 1,
  retries: 0,
  targets: [
    {
      engine: web({
        timezoneId: 'Asia/Manila',
        connect: cdpEndpoint ? { cdpEndpoint: () => cdpEndpoint } : undefined,
      }),
      app: {
        url: 'http://127.0.0.1:0',
        identity: 'apg-branding-studio-web',
        command: {
          executable: 'npx',
          args: ['wrangler', 'dev', '--ip', '127.0.0.1', '--port', '{port}', '--inspector-port', '0', '--show-interactive-dev-session=false'],
          log: '.e2e/logs/app.log',
        },
      },
    },
  ],
} satisfies E2EConfig;
