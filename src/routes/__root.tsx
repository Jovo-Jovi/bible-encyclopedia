import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import { PreviewHostBridge } from "@/components/preview-host-bridge";
import { Splash } from "@/components/splash";
import { shareImage } from "@/lib/share-image";
import { BAR_COLOR } from "@/lib/theme-colors";
import appCss from "../styles.css?url";

const APP_NAME = "موسوعة الكتاب المقدس";
const DESCRIPTION =
  "فهرس عربي لموسوعة الكتاب المقدس. ابحث في العناوين، وافتح القسم، واقرأ النص حين يكون مرفوعاً.";

/**
 * Runs in <head> before the first paint: applies the reader's saved theme
 * (stored by src/lib/reading.ts) so a night reader never sees a day flash,
 * and the start-up screen opens in the right colours.
 */
const THEME_BOOT = `(function(){try{var s=JSON.parse(localStorage.getItem("encyclopedia-reading")||"{}");if(s&&s.state&&s.state.theme==="night"){document.documentElement.dataset.theme="night";document.querySelectorAll('meta[name="theme-color"]').forEach(function(m){m.content="${BAR_COLOR.night}"})}}catch(e){}})();`;

export const Route = createRootRoute({
  head: () => {
    const image = shareImage();
    return {
      meta: [
        { charSet: "utf-8" },
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        { title: APP_NAME },
        { name: "description", content: DESCRIPTION },
        { name: "theme-color", content: BAR_COLOR.day },
        { property: "og:type", content: "website" },
        { property: "og:locale", content: "ar_AR" },
        { property: "og:title", content: APP_NAME },
        { property: "og:description", content: DESCRIPTION },
        { property: "og:image", content: image },
        { property: "og:image:width", content: "1200" },
        { property: "og:image:height", content: "630" },
        { property: "og:image:type", content: "image/jpeg" },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: APP_NAME },
        { name: "twitter:description", content: DESCRIPTION },
        { name: "twitter:image", content: image },
      ],
      links: [
        { rel: "icon", type: "image/png", sizes: "32x32", href: "/favicon-32.png" },
        { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
        { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
        { rel: "stylesheet", href: appCss },
        { rel: "manifest", href: "/__grok/manifest.webmanifest" },
        // The start-up screen's logo, fetched alongside the stylesheet. CSS
        // masks load in CORS mode, so the preload does too or it goes unused.
        { rel: "preload", href: "/art/cross.png", as: "image", crossOrigin: "anonymous" },
      ],
      scripts: [{ children: THEME_BOOT }],
    };
  },
  component: () => (
    <html lang="ar" dir="rtl" className="antialiased" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        <Splash />
        <PreviewHostBridge />
        <Outlet />
        <Scripts />
      </body>
    </html>
  ),
});
