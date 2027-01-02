import { useEffect, useState } from 'react';

// A newer version of this page. Each one published has its name in version.json (vite.config.ts). A page left open since
// before is offered the new one, never made to take it, so a batch half done is safe.

const FOUR_HOURS = 4 * 60 * 60 * 1000;

export function useNewerVersion(): { readonly ready: boolean; readonly later: () => void } {
  const [published, setPublished] = useState(__BUILD__);
  const [later, setLater] = useState('');

  useEffect(() => {
    const look = async () => {
      try {
        const answer = await fetch('/version.json', { cache: 'no-store' });
        const { build }: { build?: unknown } = answer.ok ? await answer.json() : {};
        if (typeof build === 'string') setPublished(build);
      } catch {
        // No network, or not an answer of ours: the next look asks again.
      }
    };
    const first = setTimeout(look, 4_000);
    const every = setInterval(look, FOUR_HOURS);
    return () => {
      clearTimeout(first);
      clearInterval(every);
    };
  }, []);

  return { ready: published !== __BUILD__ && published !== later, later: () => setLater(published) };
}
