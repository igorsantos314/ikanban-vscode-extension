import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { resolve } from 'node:path';

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

const steps = [
  { label: 'Clean build outputs', script: 'clean' },
  { label: 'Types, lint and unit tests', script: 'check' },
  { label: 'Extension and webview build + integration tests', script: 'test:integration' },
  { label: 'Package VSIX', script: 'package' },
];

function fail(message) {
  console.error(`\n✖ ${message}`);
  process.exit(1);
}

for (const [index, step] of steps.entries()) {
  console.log(`\n▶ [${index + 1}/${steps.length}] ${step.label}`);
  const result = spawnSync(npm, ['run', step.script], {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  if (result.error) {
    fail(`${step.label} failed: ${result.error.message}`);
  }
  if (result.status !== 0) {
    fail(`${step.label} failed with exit code ${result.status ?? 'unknown'}.`);
  }
}

const packageJson = JSON.parse(readFileSync(resolve('package.json'), 'utf8'));
const version = packageJson.version;
const vsix = resolve(`ikanban-${version}.vsix`);

if (!existsSync(vsix)) {
  fail(`Expected release artifact was not created: ${vsix}`);
}

const size = statSync(vsix).size;
const hash = createHash('sha256').update(readFileSync(vsix)).digest('hex');
const sizeLabel = `${(size / (1024 * 1024)).toFixed(2)} MB`;
const releasedAt = new Date().toISOString();
const fileName = `ikanban-${version}.vsix`;
const downloadsDirectory = resolve('web', 'downloads');
const webVsix = resolve(downloadsDirectory, fileName);
const checksumFile = `${webVsix}.sha256`;

mkdirSync(downloadsDirectory, { recursive: true });
for (const entry of readdirSync(downloadsDirectory)) {
  if (entry.endsWith('.vsix') || entry.endsWith('.vsix.sha256')) {
    rmSync(resolve(downloadsDirectory, entry), { force: true });
  }
}
copyFileSync(vsix, webVsix);
writeFileSync(checksumFile, `${hash}  ${fileName}\n`);

const release = {
  name: packageJson.name,
  displayName: packageJson.displayName,
  version,
  file: fileName,
  downloadUrl: `downloads/${fileName}`,
  checksumUrl: `downloads/${fileName}.sha256`,
  sha256: hash,
  size,
  sizeLabel,
  releasedAt,
};
writeFileSync(resolve('web', 'release.json'), `${JSON.stringify(release, null, 2)}\n`);

const indexFile = resolve('web', 'index.html');
let indexHtml = readFileSync(indexFile, 'utf8');
const releaseHtml = buildReleaseHtml(release);
const indent = '              ';
const indentedReleaseHtml = releaseHtml
  .split('\n')
  .map((line) => `${indent}${line}`)
  .join('\n');
const startMarker = '<!-- release:start -->';
const endMarker = '<!-- release:end -->';
const start = indexHtml.indexOf(startMarker);
const end = indexHtml.indexOf(endMarker);
if (start === -1 || end === -1 || end < start) {
  fail('web/index.html is missing the release:start / release:end markers.');
}
indexHtml =
  indexHtml.slice(0, start + startMarker.length) +
  `\n${indentedReleaseHtml}\n${indent}` +
  indexHtml.slice(end);
writeFileSync(indexFile, indexHtml);

console.log('\n✔ Release artifact ready');
console.log(`  Version: ${version}`);
console.log(`  File:    ${vsix}`);
console.log(`  Size:    ${sizeLabel}`);
console.log(`  SHA256:  ${hash}`);
console.log(`  Web:     web/downloads/${fileName}`);
console.log(`  Checksum: web/downloads/${fileName}.sha256`);
console.log(`  Metadata: web/release.json`);

function buildReleaseHtml(releaseInfo) {
  const safeVersion = escapeHtml(releaseInfo.version);
  const safeFile = escapeHtml(releaseInfo.file);
  const safeHash = escapeHtml(releaseInfo.sha256);
  const safeSize = escapeHtml(releaseInfo.sizeLabel);
  const safeDownloadUrl = escapeHtml(releaseInfo.downloadUrl);
  const safeChecksumUrl = escapeHtml(releaseInfo.checksumUrl);
  return `<div class="release-download" data-release>
  <div class="release-download-head">
    <div>
      <p class="release-kicker">Latest release · v${safeVersion}</p>
      <p class="release-file"><code>${safeFile}</code> · ${safeSize}</p>
    </div>
    <a class="btn btn-primary" href="${safeDownloadUrl}" download>
      <svg class="icon" aria-hidden="true"><use href="#i-download"></use></svg>
      Download VSIX
    </a>
  </div>
  <div class="release-hash">
    <span>SHA256</span>
    <code id="release-sha256">${safeHash}</code>
  </div>
  <p class="release-verify">
    Verify the download with <code>sha256sum ${safeFile}</code> or
    <a href="${safeChecksumUrl}" download>download the checksum file</a>.
  </p>
</div>`;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
