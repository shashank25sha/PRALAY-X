import { useEffect, useRef } from 'react';
import { useTheme } from '../theme';

/**
 * Vanta.js "NET" animated background (three.js) for the intro page.
 * Scripts are pinned to exact versions and loaded from the CDNs on demand.
 * If they cannot load (offline / blocked) or the user prefers reduced motion,
 * nothing happens and the original blue intro background stays visible.
 */
const THREE_URL = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r134/three.min.js';
const VANTA_URL = 'https://cdn.jsdelivr.net/npm/vanta@0.5.24/dist/vanta.net.min.js';

function loadScript(src: string) {
  return new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[data-src="${src}"]`);
    if (existing) {
      if (existing.dataset.loaded) return resolve();
      existing.addEventListener('load', () => resolve()); existing.addEventListener('error', () => reject(new Error(src)));
      return;
    }
    const s = document.createElement('script');
    s.src = src; s.async = true; s.crossOrigin = 'anonymous'; s.dataset.src = src;
    s.onload = () => { s.dataset.loaded = '1'; resolve(); };
    s.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.head.appendChild(s);
  });
}

export default function VantaNet() {
  const ref = useRef<HTMLDivElement>(null);
  const [theme] = useTheme();

  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    let cancelled = false; let effect: { destroy?: () => void } | null = null;
    const host = ref.current?.parentElement;
    loadScript(THREE_URL).then(() => loadScript(VANTA_URL)).then(() => {
      const V = (window as any).VANTA;
      if (cancelled || !ref.current || !V?.NET) return;
      effect = V.NET({
        el: ref.current,
        mouseControls: true, touchControls: true, gyroControls: false,
        minHeight: 200.0, minWidth: 200.0, scale: 1.0, scaleMobile: 1.0,
        color: theme === 'light' ? 0x2f6fe0 : 0x3f40ff, backgroundColor: theme === 'light' ? 0xeaf1fb : 0x0e0d10,
        points: 13.0, maxDistance: 18.0, spacing: 13.0,
      });
      host?.classList.add('vanta-on');
    }).catch(() => { /* keep the original blue background */ });
    return () => { cancelled = true; try { effect?.destroy?.(); } catch { /* ignore */ } host?.classList.remove('vanta-on'); };
  }, [theme]);

  return <div ref={ref} className="vanta-net" aria-hidden="true" />;
}
