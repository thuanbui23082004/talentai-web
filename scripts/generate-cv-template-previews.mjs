import { mkdir, readdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

// First run the cv-template E2E tests. Their clean screenshots use the shared
// renderer and bundled font, so catalog thumbnails match the actual document.
const resultsDirectory = path.resolve("test-results");
const outputDirectory = path.resolve("public/cv-templates");
const results = await readdir(resultsDirectory);
await mkdir(outputDirectory, { recursive: true });

const requestedTemplate = process.argv[2];
if (requestedTemplate && !/^modern-[1-6]$/.test(requestedTemplate))
  throw new Error("Choose a template from modern-1 to modern-6.");
const templateIds = requestedTemplate
  ? [requestedTemplate]
  : Array.from({ length: 6 }, (_, index) => `modern-${index + 1}`);

for (const templateId of templateIds) {
  const directory = results.find((name) => name.startsWith(`cv-template-${templateId}-keeps-`));
  if (!directory) throw new Error(`Run the reference layout test for ${templateId} first.`);
  const input = path.join(resultsDirectory, directory, `${templateId}.png`);
  const metadata = await sharp(input).metadata();
  const width = metadata.width;
  const height = Math.min(metadata.height, Math.round(width * 297 / 210));
  await sharp(input)
    .extract({ left: 0, top: 0, width, height })
    .resize({ width: 636 })
    .webp({ quality: 88 })
    .toFile(path.join(outputDirectory, `${templateId}.webp`));
  process.stdout.write(`${templateId}.webp\n`);
}
