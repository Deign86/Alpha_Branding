# The web version

Alpha Branding Studio in an ordinary browser, on a computer, a tablet or a phone. It does what the Windows and Mac apps do, by the same rules: photos and videos in, 1200 × 1000 branded files out.

Everything happens on the device. There is no server and no sign-in, and no photo is ever sent anywhere: `public/_headers` forbids the page to talk to any other address, and `e2e/page.e2e.ts` checks it.

## What is different from the desktop apps

- **Files go to the browser's downloads.** EXPORT FILES asks for a folder in Chrome and Edge on a computer. Elsewhere each file is a download.
- **Videos need a browser that can make them** (WebCodecs): a current Chrome, Edge, Safari or Firefox. Where the browser can't read a clip, or can't make H.264, the page says so or uses another format. Keep the page open while it works.
- **HEIC photos** open by themselves in Safari. The other browsers fetch a decoder (2 MB) the first time.
- **Imported templates are kept in this browser.** Clearing its site data removes them.
- **Closing the page ends the session.** It asks first when something would be lost.

## What is where

```
web/
  src/engine/          the rules, as in macos/Sources and src/Alpha.Branding/Services
    framing.ts         where a photo lands in its frame
    planner.ts         which photos share a frame
    names.ts           file names
    render.ts          the branded picture, and pixelate marks
    video.ts           the branded video
    photo.ts, heic.worker.ts  opening photos
    templates.ts       the built-in template and imported ones
  src/studio.ts        what the page knows and does
  src/App.tsx, CropEditor.tsx, Preview.tsx, QuestionDialog.tsx  the screens
  src/update.ts        offers a newer version to an open page
  test/                the rules' tests
  e2e/                 end-to-end tests, in Chromium
  public/_headers      what the site answers with, such as its content policy
  wrangler.jsonc       how Cloudflare hosts it
```

The logo, template and typeface are the desktop apps' own files in `src/Alpha.Branding`.

Besides React it uses `fflate` (MIT) for the ZIP, `mediabunny` (MPL-2.0) for video files, and `libheif-js` (LGPL-3.0) for HEIC, each unchanged from npm.

## Build and test

Needs Node 22.

```bash
cd web
npm ci
npm run dev          # the page, while working on it
npm run typecheck
npm test
npm run build
npm run test:e2e     # on the built page
```

The first time, `npx @e2e-dev/web install chromium`. One file: `npx e2e run e2e/editor.e2e.ts`. After a failure, read `.e2e/results/<test>/trace.md`.

## Publishing

It is hosted on Cloudflare, as a Worker named `apg-branding-studio` that only serves files. Cloudflare builds and publishes it from this repository by itself, so no key is kept here. Set up once:

1. On Cloudflare, under **Workers & Pages**, create a Worker with that name from the Hello World template.
2. On the Worker, under **Settings → Build**, connect this repository: branch `main`, root directory `web`, build command `npm run build`, deploy command `npx wrangler deploy`. Turn off builds for other branches, and add the build variable `NODE_VERSION` with the value `22`.
3. Merge something to `main`. Connecting alone publishes nothing.
4. On the Worker, under **Settings → Domains & Routes**, add the site's own address as a custom domain.

From then on it updates itself with each merge to `main`. **Cloudflare does not wait for the tests**, so merge only when **Web tests** has passed on the pull request. Each build, and what went wrong in one, is on the Worker under **Deployments**. To go back to an earlier version, choose it there and roll back.

A page already open looks for a newer version when it opens and every four hours, and offers it: **Later**, or **Update and restart**. It never restarts by itself.

A merge that changes only `web/` publishes no desktop release (`.github/workflows/release.yml`).
