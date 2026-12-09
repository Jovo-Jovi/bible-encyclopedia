import { useEffect, useState } from "react";

/** How long the fade-out runs; matches `.splash` in styles.css. */
const FADE_MS = 500;

/**
 * Shortest time the screen stays up, counted from when the page started
 * loading, so the logo is seen even when the app starts instantly. A slow
 * start that already took longer gets no extra wait.
 */
const MIN_SHOW_MS = 1800;

/**
 * Full-screen start-up screen: the cross mark and the site name on the
 * parchment background, shown from the first paint until the app is running
 * in the browser, then faded out and removed.
 *
 * It is server-rendered, so it shows before any script runs. If scripts never
 * run, a CSS fallback in styles.css hides it after a few seconds and the
 * server-rendered page underneath stays readable.
 */
export function Splash() {
  const [phase, setPhase] = useState<"shown" | "leaving" | "gone">("shown");

  useEffect(() => {
    // Stay up until the minimum time has passed, then wait one frame so the
    // fade starts on a settled page, not a jump.
    let frame = 0;
    const wait = Math.max(0, MIN_SHOW_MS - performance.now());
    const timer = window.setTimeout(() => {
      frame = requestAnimationFrame(() => setPhase("leaving"));
    }, wait);
    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    if (phase !== "leaving") return;
    const timer = window.setTimeout(() => setPhase("gone"), FADE_MS);
    return () => window.clearTimeout(timer);
  }, [phase]);

  if (phase === "gone") return null;
  return (
    <div className={phase === "leaving" ? "splash splash-leaving" : "splash"} aria-hidden="true">
      <div className="splash-inner">
        <span className="splash-mark" />
        <span className="splash-title">موسوعة الكتاب المقدس</span>
        <span className="flourish splash-flourish" />
      </div>
    </div>
  );
}
