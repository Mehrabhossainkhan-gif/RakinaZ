import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const iconDirectory = resolve(projectRoot, "icons");
const source = resolve(iconDirectory, "icon.svg");
const outputs = [
  { name: "icon-180.png", size: 180 },
  { name: "icon-192.png", size: 192 },
  { name: "icon-512.png", size: 512 },
  { name: "icon-maskable-512.png", size: 512 },
];

await mkdir(iconDirectory, { recursive: true });

await Promise.all(
  outputs.map(({ name, size }) =>
    sharp(source)
      .resize(size, size)
      .png()
      .toFile(resolve(iconDirectory, name)),
  ),
);

console.log(`Generated ${outputs.length} app icons in ${iconDirectory}`);
