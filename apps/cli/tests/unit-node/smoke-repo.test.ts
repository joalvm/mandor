import { cp, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { runMandor } from '../../src/cli/run-mandor.js';
import { type CliFixture, startCliFixture } from './support/cli-fixture.js';
import { testIo } from './support/test-io.js';

/** The repo the smoke of the build runs, on the oldest node the CLI accepts. */
const SMOKE_REPO = join(import.meta.dirname, '..', '..', '..', '..', 'tools', 'cli', 'smoke-repo');

let fixture: CliFixture;
let repo: string;

beforeEach(async () => {
    fixture = await startCliFixture();
    repo = await mkdtemp(join(tmpdir(), 'mandor-smoke-repo-'));
    await cp(SMOKE_REPO, repo, { recursive: true });
});

afterEach(async () => {
    await fixture.stop();
    await rm(repo, { recursive: true, force: true, maxRetries: 5 });
});

/**
 * The smoke reads a repo written once and kept in the tree. A change of the format on disk that
 * leaves it behind fails here, in every verify, and not only in the job that runs the build.
 */
describe('the example repo of the smoke', () => {
    it('runs from the sources: Ping, then Echo with what Ping saw, every test passing', async () => {
        const { io, out } = testIo([
            'run',
            'Demo/Health',
            '--repo',
            repo,
            '--var',
            `baseUrl=${fixture.origin}`,
        ]);

        await expect(runMandor(io)).resolves.toBe(0);
        expect(fixture.received.map(({ url, headers }) => [url, headers['x-seen']])).toEqual([
            ['/ping', undefined],
            ['/echo', '/ping'],
        ]);
        expect(out.text()).toContain('  Requests  2 passed  0 failed  2 total\n');
        expect(out.text()).toContain('     Tests  2 passed  0 failed  2 total\n');
        expect(out.text()).toMatch(/\n✓ Passed\n$/u);
    });
});
