// Build the downloadable KasaneLIVE brand kit.
// Run with: bun run brandkit
//
// Inputs:  public/logo.svg, public/brand/logo/kasanelive-wordmark*.svg
// Outputs: PNG exports, mono marks, lockups, an OG card and the ZIP archive in
//          public/brand/. The markdown, palette and type files are hand-written.
//
// The outlined wordmarks come from scripts/wordmark-outlines.py (fontTools).
// This script only reads them, so it does not need Python or the font.

import { execFileSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const BRAND = root("public/brand");
const LOGO = root("public/logo.svg");
const LOGO_DIR = root("public/brand/logo");
const WEB_DIR = root("public/brand/web");

const INK = "#0A0A0A";
const BLUSH = "#E87484";

mkdirSync(LOGO_DIR, { recursive: true });
mkdirSync(WEB_DIR, { recursive: true });

const logoSvg = readFileSync(LOGO, "utf8");
const drillsOf = (svg) =>
  svg
    .replace(/^[\s\S]*?<svg[^>]*>/, "")
    .replace(/<\/svg>[\s\S]*$/, "")
    .replace(/<rect[^>]*\/>/g, "");

const drills = drillsOf(logoSvg);

// --- Mark -------------------------------------------------------------------

function monoMark(colour) {
  const art = drills.replaceAll("#FFFFFF", colour).replaceAll(BLUSH, colour);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="18 18 60 60" role="img" aria-label="KasaneLIVE">
  <title>KasaneLIVE</title>${art}
</svg>
`;
}

writeFileSync(`${LOGO_DIR}/kasanelive-mark.svg`, logoSvg);
writeFileSync(`${LOGO_DIR}/kasanelive-mark-black.svg`, monoMark(INK));
writeFileSync(`${LOGO_DIR}/kasanelive-mark-white.svg`, monoMark("#FFFFFF"));
writeFileSync(`${WEB_DIR}/favicon.svg`, logoSvg);

for (const size of [1024, 512, 256]) {
  await sharp(Buffer.from(logoSvg))
    .resize(size, size)
    .png()
    .toFile(`${LOGO_DIR}/kasanelive-mark-${size}.png`);
}

// --- Wordmark and lockup ----------------------------------------------------

function parseSvg(path, label) {
  const text = readFileSync(path, "utf8");
  const viewBox = text
    .match(/viewBox="([^"]+)"/)[1]
    .split(/\s+/)
    .map(Number);
  const inner = text
    .replace(/^[\s\S]*?<svg[^>]*>/, "")
    .replace(/<\/svg>[\s\S]*$/, "")
    .replace(/<title>[\s\S]*?<\/title>/, "");
  if (viewBox.length !== 4) throw new Error(`${label}: bad viewBox`);
  return { viewBox, inner };
}

const wordmark = parseSvg(
  `${LOGO_DIR}/kasanelive-wordmark.svg`,
  "wordmark",
);
const wordmarkLight = parseSvg(
  `${LOGO_DIR}/kasanelive-wordmark-light.svg`,
  "wordmark light",
);

function lockupSvg({ viewBox, inner }) {
  const mark = 96;
  const gap = 32; // one third of the mark
  const height = 34;
  const width = height * (viewBox[2] / viewBox[3]);
  const total = mark + gap + width;
  const y = (mark - height) / 2;
  return {
    viewBox: `0 0 ${total.toFixed(1)} ${mark}`,
    width: total,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(total * 2)}" height="${mark * 2}" viewBox="0 0 ${total.toFixed(1)} ${mark}" role="img" aria-label="KasaneLIVE">
  <title>KasaneLIVE</title>
  <rect width="${mark}" height="${mark}" rx="18" fill="${INK}"/>${drills}
  <svg x="${mark + gap}" y="${y.toFixed(1)}" width="${width.toFixed(1)}" height="${height}" viewBox="${viewBox.join(" ")}">${inner}</svg>
</svg>
`,
  };
}

const lockup = lockupSvg(wordmark);
const lockupLight = lockupSvg(wordmarkLight);
writeFileSync(`${LOGO_DIR}/kasanelive-lockup.svg`, lockup.svg);
writeFileSync(`${LOGO_DIR}/kasanelive-lockup-light.svg`, lockupLight.svg);

// Wordmark raster, 2400 px wide, with the light version on an ink panel so the
// white lettering is visible.
const wmWidth = 2400;
const wmHeight = Math.round(wmWidth * (wordmark.viewBox[3] / wordmark.viewBox[2]));
await sharp(Buffer.from(readFileSync(`${LOGO_DIR}/kasanelive-wordmark.svg`)))
  .resize(wmWidth, wmHeight)
  .png()
  .toFile(`${LOGO_DIR}/kasanelive-wordmark-2400.png`);

const lockupWidth = 2400;
const lockupHeight = Math.round((lockupWidth * 96) / lockup.width);
await sharp(Buffer.from(lockup.svg))
  .resize(lockupWidth, lockupHeight)
  .png()
  .toFile(`${LOGO_DIR}/kasanelive-lockup-2400.png`);

// --- Social card ------------------------------------------------------------

const ogWidth = 1200;
const ogHeight = 630;
const card = `<svg xmlns="http://www.w3.org/2000/svg" width="${ogWidth}" height="${ogHeight}" viewBox="0 0 ${ogWidth} ${ogHeight}">
  <defs>
    <linearGradient id="stripe" x1="0" x2="1">
      <stop offset="0" stop-color="#C8334F" stop-opacity="0.7"/>
      <stop offset="0.5" stop-color="${BLUSH}"/>
      <stop offset="1" stop-color="#C8334F" stop-opacity="0.7"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#C8334F" stop-opacity="0.28"/>
      <stop offset="1" stop-color="#C8334F" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${ogWidth}" height="${ogHeight}" fill="${INK}"/>
  <circle cx="1050" cy="70" r="330" fill="url(#glow)"/>
  <g transform="translate(1010 470) scale(2.2) rotate(-12 48 48)" opacity="0.07" fill="none" stroke="${BLUSH}" stroke-width="4.2" stroke-linecap="round">
    <circle cx="30" cy="48" r="11.5" stroke-dasharray="52 20"/>
    <circle cx="30" cy="48" r="6.2" stroke-dasharray="26 13" stroke-width="3.8" transform="rotate(140 30 48)"/>
    <circle cx="66" cy="48" r="11.5" stroke-dasharray="52 20"/>
    <circle cx="66" cy="48" r="6.2" stroke-dasharray="26 13" stroke-width="3.8" transform="rotate(220 66 48)"/>
  </g>
  <rect y="0" width="${ogWidth}" height="6" fill="url(#stripe)"/>
  <svg x="96" y="233" width="900" height="${(900 * 96) / lockupLight.width}" viewBox="${lockupLight.viewBox}">${lockupLight.svg.replace(/^[\s\S]*?<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "")}</svg>
</svg>
`;
await sharp(Buffer.from(card))
  .png()
  .toFile(`${WEB_DIR}/og-card.png`);

// --- ZIP --------------------------------------------------------------------

const staging = "/tmp/kasanelive-brandkit";
const zipFile = "/tmp/kasanelive-brandkit.zip";
rmSync(staging, { recursive: true, force: true });
rmSync(zipFile, { force: true });
cpSync(BRAND, staging, {
  recursive: true,
  filter: (src) => !src.endsWith(".zip"),
});
execFileSync("zip", ["-r", "-X", "-q", zipFile, "kasanelive-brandkit"], {
  cwd: "/tmp",
});
cpSync(zipFile, `${BRAND}/kasanelive-brandkit.zip`);

console.log("Brand kit written to public/brand/ (including the ZIP).");
