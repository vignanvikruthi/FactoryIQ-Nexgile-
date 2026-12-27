const { spawn } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

const procs = [
  { name: 'BACKEND', color: '\x1b[36m', cwd: path.join(root, 'backend'), args: ['run', 'dev'] },
  { name: 'FRONTEND', color: '\x1b[35m', cwd: path.join(root, 'frontend'), args: ['run', 'dev'] },
];

const children = procs.map((p) => {
  const child = spawn(npmCmd, p.args, {
    cwd: p.cwd,
    shell: isWin,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const prefix = `${p.color}[${p.name}]\x1b[0m `;
  child.stdout.on('data', (d) => process.stdout.write(d.toString().replace(/^/gm, prefix)));
  child.stderr.on('data', (d) => process.stderr.write(d.toString().replace(/^/gm, prefix)));
  return child;
});

function shutdown() {
  for (const c of children) {
    try { c.kill(); } catch (_) {}
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
