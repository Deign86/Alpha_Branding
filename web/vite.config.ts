import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import vercel from './vercel.json' with { type: 'json' };

// Each build has a name: the commit it is made of where the host or GitHub says it, else the time. It is in the page
// and in version.json, which a page left open asks for to know whether a newer one is out (src/update.ts).
const commit = process.env.VERCEL_GIT_COMMIT_SHA ?? process.env.GITHUB_SHA;
const build = commit ? commit.slice(0, 7) : Date.now().toString(36);

// The preview the end-to-end tests run on answers with the headers the site is published with.
const everywhere = vercel.headers.find((rule) => rule.source === '/(.*)')?.headers ?? [];

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'version',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build }) });
      },
    },
  ],
  define: { __BUILD__: JSON.stringify(build) },
  // The logo, the template and the typeface are the desktop apps' own files, one folder up.
  server: { fs: { allow: ['..'] } },
  preview: { headers: Object.fromEntries(everywhere.map(({ key, value }) => [key, value])) },
  build: { target: 'es2022', assetsInlineLimit: 0 },
  worker: { format: 'es' },
  test: { include: ['test/**/*.test.ts'] },
});
