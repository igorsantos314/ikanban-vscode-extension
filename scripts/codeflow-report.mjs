import { readFileSync } from 'node:fs';

const matrix = readFileSync('docs/code-flow/qa-matrix.md', 'utf8');
const statuses = ['PASSED', 'FAILED', 'BLOCKED', 'PENDING HUMAN REVIEW'];
const counts = Object.fromEntries(statuses.map((status) => [status, 0]));
const rows = matrix
  .split('\n')
  .filter((line) => line.startsWith('| ') && !line.includes('---'));

for (const row of rows) {
  const cells = row.split('|').map((cell) => cell.trim());
  if (cells.length < 3) {
    continue;
  }
  const id = cells[1] ?? '';
  if (!/^(PE|SN|CE|SR|IR|PF|UX|E2E|AC)-/.test(id)) {
    continue;
  }
  const status = cells[cells.length - 2] ?? '';
  if (status in counts) {
    counts[status] += 1;
  } else {
    console.warn(`Unclassified matrix row: ${id} (${status || 'empty'})`);
  }
}

console.log('Code Flow QA matrix summary');
for (const status of statuses) {
  console.log(`  ${status}: ${counts[status]}`);
}
const total = statuses.reduce((sum, status) => sum + counts[status], 0);
console.log(`  TOTAL: ${total}`);
if (counts.FAILED > 0) {
  process.exitCode = 1;
}
