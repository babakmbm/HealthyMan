/* The page loads Barlow Condensed and Inter from Google Fonts. Screenshots are
   taken offline, so the same faces are fetched once from npm (@fontsource/*)
   and served to the browser in place of the Google stylesheet. Without this
   every screenshot renders in a fallback face and misrepresents the app. */
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const DIR = resolve(process.env.FONT_DIR || "/home/claude/_fonts");

const FACES = [
  ["Barlow Condensed", 600, "x-fontsource-barlow-condensed-6.0.0/package/files/barlow-condensed-latin-600-normal.woff2"],
  ["Barlow Condensed", 700, "x-fontsource-barlow-condensed-6.0.0/package/files/barlow-condensed-latin-700-normal.woff2"],
  ["Inter", 400, "x-fontsource-inter-6.0.0/package/files/inter-latin-400-normal.woff2"],
  ["Inter", 500, "x-fontsource-inter-6.0.0/package/files/inter-latin-500-normal.woff2"],
  ["Inter", 600, "x-fontsource-inter-6.0.0/package/files/inter-latin-600-normal.woff2"]
];

export function fontCss() {
  const out = [];
  for (const [family, weight, rel] of FACES) {
    const path = resolve(DIR, rel);
    if (!existsSync(path)) continue;
    const b64 = readFileSync(path).toString("base64");
    out.push(
      `@font-face{font-family:'${family}';font-style:normal;font-weight:${weight};` +
      `font-display:swap;src:url(data:font/woff2;base64,${b64}) format('woff2')}`
    );
  }
  return out.join("\n");
}

/* Intercept the Google Fonts stylesheet and answer it locally. */
export async function serveFonts(page) {
  const css = fontCss();
  if (!css) {
    console.warn("  ! no local fonts found; screenshots will use fallbacks");
    return false;
  }
  await page.route("https://fonts.googleapis.com/**", (route) =>
    route.fulfill({ status: 200, contentType: "text/css", body: css })
  );
  return true;
}
