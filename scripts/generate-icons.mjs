// Regenerate the app icons from public/logo.svg.
// Run with: bun run icons
//
// The logo is a square SVG, so "plain" icons are just resizes. The maskable
// icon and the iOS icon need a solid #0A0A0A background, because phones may
// crop the edges of the maskable icon and iOS does not use transparency.

import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const LOGO = fileURLToPath(new URL("../public/logo.svg", import.meta.url));
const ICONS_DIR = fileURLToPath(new URL("../public/icons/", import.meta.url));
const APPLE_ICON = fileURLToPath(
  new URL("../public/apple-touch-icon.png", import.meta.url),
);

// Must match theme_color and background_color in the manifest.
const BACKGROUND = { r: 10, g: 10, b: 10, alpha: 1 };

async function logoAt(size) {
  return sharp(LOGO).resize(size, size).png().toBuffer();
}

async function iconOnBackground(size, logoSize, path) {
  const left = Math.round((size - logoSize) / 2);
  await sharp({
    create: { width: size, height: size, channels: 4, background: BACKGROUND },
  })
    .composite([{ input: await logoAt(logoSize), left, top: left }])
    .png()
    .toFile(path);
}

await mkdir(ICONS_DIR, { recursive: true });

// Standard icons: the logo fills the square and keeps its own rounded corners.
await sharp(LOGO).resize(192, 192).png().toFile(`${ICONS_DIR}/icon-192.png`);
await sharp(LOGO).resize(512, 512).png().toFile(`${ICONS_DIR}/icon-512.png`);

// Maskable icon: logo in the safe zone (about 56% of the canvas) on a full
// background, so a round or squircle crop never cuts the logo.
await iconOnBackground(512, 288, `${ICONS_DIR}/icon-maskable-512.png`);

// iOS home screen icon: no transparency, square, iOS adds its own corners.
await iconOnBackground(180, 180, APPLE_ICON);

console.log("Icons written to public/icons/ and public/apple-touch-icon.png");
