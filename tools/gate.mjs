import { spawnSync } from 'node:child_process';

const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const npxCmd = process.platform === 'win32' ? 'npx.cmd' : 'npx';

const steps = [
  ['TypeScript check', npxCmd, ['tsc', '--noEmit']],
  ['Data validation', npmCmd, ['run', 'validate:data']],
  ['Vitest rules suite', npmCmd, ['test']],
  ['Headless invariant sim (20 games)', npxCmd, ['tsx', 'tools/sim.ts', '--games', '20']],
  ['Look & hygiene gate', npmCmd, ['run', 'check:look']],
  ['Art manifest check', npmCmd, ['run', 'check:art']],
];

for (const [label, cmd, args] of steps) {
  console.log(`\n=== GATE: ${label} ===`);
  const res = spawnSync(cmd, args, { stdio: 'inherit', shell: process.platform === 'win32' });
  if (res.status !== 0) {
    console.error(`\nGATE FAILED at: ${label}`);
    process.exit(res.status || 1);
  }
}

console.log('\nALL GATES PASSED!');
