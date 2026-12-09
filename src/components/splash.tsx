import { useEffect, useState } from "react";

/** How long the fade-out runs; matches `.splash` in styles.css. */
const FADE_MS = 320;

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
    // Wait one frame so the first client paint is the page, not a jump.
    const frame = requestAnimationFrame(() => setPhase("leaving"));
    return () => cancelAnimationFrame(frame);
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
