/**
 * The browser bar colour per theme: each theme's --color-parchment from
 * styles.css, the colour of the site's own header bar. Keep in step with
 * styles.css and APP_THEME_COLOR in scripts/grok-pwa-shared.mjs.
 */
export const BAR_COLOR = { day: "#e4d8c8", night: "#12100e" } as const;

/** Sets every theme-color meta tag to the given theme's bar colour. */
export function paintBarColor(theme: "day" | "night"): void {
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
    meta.content = BAR_COLOR[theme];
  });
}
