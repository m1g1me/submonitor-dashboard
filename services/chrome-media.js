const { execFile } = require('node:child_process');
const { nativeImage } = require('electron');
const { readFile } = require('node:fs/promises');
const path = require('node:path');
const { promisify } = require('node:util');

const execFileAsync = promisify(execFile);
const probePath = path.join(__dirname, 'chrome-media.ps1');
let pending;

async function readChromeMedia() {
  if (process.platform !== 'win32') return { status: 'unavailable' };
  const powerShell = path.join(
    process.env.SystemRoot || 'C:\\Windows',
    'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'
  );

  try {
    // Evaluate only the bundled probe. No renderer or media data reaches the command.
    const script = await readFile(probePath, 'utf8');
    const { stdout } = await execFileAsync(powerShell, [
      '-NoProfile', '-NonInteractive', '-Command', script
    ], { timeout: 7000, windowsHide: true, maxBuffer: 2 * 1024 * 1024 });
    const { artwork, ...media } = JSON.parse(stdout);
    if (artwork) {
      try {
        const image = nativeImage.createFromBuffer(Buffer.from(artwork, 'base64'));
        if (!image.isEmpty()) {
          const size = image.getSize();
          const dimension = size.width >= size.height ? { width: 128 } : { height: 128 };
          const thumbnail = image.resize({ ...dimension, quality: 'good' });
          media.artwork = 'data:image/jpeg;base64,' + thumbnail.toJPEG(82).toString('base64');
        }
      } catch {
        // Keep title and artist if the thumbnail cannot be decoded.
      }
    }
    return media;
  } catch {
    return { status: 'unavailable' };
  }
}

function getChromeMedia() {
  if (!pending) {
    pending = readChromeMedia().finally(() => { pending = undefined; });
  }
  return pending;
}

module.exports = { getChromeMedia };
