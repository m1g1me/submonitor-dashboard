import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const destination = process.argv[2];
if (!destination) throw new Error('Usage: node web/export-orsay.mjs <new-directory>');
const output = resolve(destination);
const source = path => new URL('../' + path, import.meta.url);

await mkdir(output);
await mkdir(resolve(output, '.github/workflows'), { recursive: true });

for (const file of ['index.html', 'mobile.css', 'app.js', 'refresh-feed.mjs', '.github/workflows/pages.yml']) {
  await copyFile(source('web/orsay/' + file), resolve(output, file));
}
await copyFile(source('widgets/orsay-crowd.css'), resolve(output, 'orsay-crowd.css'));

async function browserModule(input, target, convert) {
  const original = await readFile(source(input), 'utf8');
  const converted = convert(original);
  if (/\brequire\s*\(|\bmodule\.exports\b/.test(converted)) {
    throw new Error('Browser export needs updating for ' + input);
  }
  await writeFile(resolve(output, target), converted);
}

await browserModule('services/orsay-prediction.js', 'orsay-prediction.js', code =>
  code.replace(/^module\.exports = .*;$/m, 'export { predictOrsaySchedule };'));
await browserModule('services/orsay-crowd.js', 'orsay-crowd.js', code =>
  code.replace(/^module\.exports = .*;$/m, 'export { summarizeOrsayCrowd };')
    .replace("const { predictOrsaySchedule } = require('./orsay-prediction');",
      "import { predictOrsaySchedule } from './orsay-prediction.js';"));
await browserModule('widgets/orsay-crowd.js', 'view.js', code =>
  code.replace(/^function createOrsayCrowdView/m, 'export function createOrsayCrowdView'));
