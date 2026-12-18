#!/usr/bin/env node
/**
 * The coverage gate: the node tests of the pure core, measured with V8 coverage and held to the
 * thresholds of `vitest.config.ts`. It starts Node with the flags of `coverage-node-flags.mjs`,
 * which a package script cannot do for the threads of the test runner.
 *
 * Usage: `npm test` runs it after the other projects; alone, `node tools/coverage.mjs [vitest args]`.
 */

import { spawn } from 'node:child_process';

import { coverageNodeFlags } from './workspace/coverage-node-flags.mjs';

const VITEST = 'node_modules/vitest/vitest.mjs';

const child = spawn(
    process.execPath,
    [
        ...coverageNodeFlags,
        VITEST,
        'run',
        '--coverage',
        '--project=node-core*',
        ...process.argv.slice(2),
    ],
    { stdio: 'inherit' },
);

child.once('error', (error) => {
    console.error(String(error));
    process.exitCode = 1;
});
child.once('close', (code) => {
    process.exitCode = code ?? 1;
});
