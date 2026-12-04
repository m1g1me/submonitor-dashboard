import { copyFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';

const destination = process.argv[2];
if (!destination) throw new Error('Usage: node web/export-cat.mjs <new-directory>');

const output = resolve(destination);
await mkdir(output);
await mkdir(resolve(output, 'widgets'));

for (const file of ['index.html', 'cat.css', 'cat.js']) {
  await copyFile(new URL('cat/' + file, import.meta.url), resolve(output, file));
}

for (const file of [
  'minute-clock.js', 'weather-pet-seasons.js', 'weather-pet.js',
  'weather.js', 'weather.css', 'weather-pet.css'
]) {
  await copyFile(new URL('../widgets/' + file, import.meta.url), resolve(output, 'widgets', file));
}
