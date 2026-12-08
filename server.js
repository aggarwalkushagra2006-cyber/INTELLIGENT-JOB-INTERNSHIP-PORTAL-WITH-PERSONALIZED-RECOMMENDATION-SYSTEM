/**
 * Compatibility entry point that delegates to the full-stack Express + API server (server.ts).
 * Prevents accidentally starting a static-only server that returns HTML for /api/* routes.
 */
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverTsPath = path.join(__dirname, 'server.ts');

try {
  await import('./server.ts');
} catch {
  // Fallback for Node versions older than 22.6 without native TypeScript stripping
  const bin = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  const child = spawn(bin, ['tsx', serverTsPath, ...process.argv.slice(2)], {
    stdio: 'inherit',
    env: process.env,
  });
  child.on('exit', (code) => process.exit(code ?? 0));
}
