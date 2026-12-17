import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../..');

const workflow = parse(await readFile(join(ROOT, '.github/workflows/flakes.yml'), 'utf8'));
const job = workflow.jobs['flakes'];
const runs = job.steps.filter((step) => step.run !== undefined).map((step) => step.run);

describe('the flakes workflow', () => {
    /** It hunts a failure that a pull request cannot show: nothing waits for it, nothing starts it. */
    it('starts by hand and on a push to a flakes branch, and on nothing else', () => {
        expect(Object.keys(workflow.on).sort()).toEqual(['push', 'workflow_dispatch']);
        expect(workflow.on.push).toEqual({ branches: ['flakes/**'] });
        expect(workflow.on.workflow_dispatch.inputs.spec.required).toBe(true);
        expect(workflow.on.workflow_dispatch.inputs.repeat.default).toBe('30');
    });

    it('reads, runs on Windows and has a ceiling', () => {
        expect(workflow.permissions).toEqual({ contents: 'read' });
        expect(job['runs-on']).toBe('windows-latest');
        expect(job['timeout-minutes']).toBeGreaterThan(0);
        expect(job.env).not.toHaveProperty('GH_TOKEN');
    });

    /** Deleting the branch at the end of a hunt is a push with no commit: it must start nothing. */
    it('does not start when a flakes branch is deleted', () => {
        expect(job.if).toBe('github.event.deleted != true');
    });

    /** What the person typed is a stranger's text to a shell. */
    it('hands what it was asked to the script through the environment, and checks it first', () => {
        const [checkout, target] = job.steps;

        expect(checkout.uses).toMatch(/^actions\/checkout@[0-9a-f]{40}$/u);
        expect(target.run).toBe('node tools/ci/flakes-target.mjs');
        expect(Object.keys(target.env).sort()).toEqual([
            'COMMIT_MESSAGE',
            'EVENT_NAME',
            'INPUT_REPEAT',
            'INPUT_SPEC',
        ]);

        const repeating = job.steps.findIndex((step) => /playwright|vitest/u.test(step.run ?? ''));

        expect(repeating).toBeGreaterThan(job.steps.indexOf(target));
    });

    it('never puts an expression inside a command', () => {
        for (const run of runs) {
            expect(run).not.toContain('${{');
        }
    });

    /** A retry would make a flaky run pass, which is the one thing this must not do. */
    it('repeats with no retry and keeps the trace of what failed', () => {
        const playwright = runs.find((run) => run.includes('playwright test'));

        expect(playwright).toContain('--repeat-each="$REPEAT"');
        expect(playwright).toContain('--retries=0');
        expect(playwright).toContain('--trace=retain-on-failure');

        const upload = job.steps.find((step) => step.uses?.startsWith('actions/upload-artifact'));

        expect(upload.if).toContain('failure()');
        expect(upload.with.path).toContain('test-results');
    });

    it('installs with the actions, at the versions, of the Windows job of the gate', async () => {
        const gate = parse(await readFile(join(ROOT, '.github/workflows/ci.yml'), 'utf8'));
        const used = (steps) => steps.map((step) => step.uses).filter(Boolean);
        const shared = used(gate.jobs['verify-windows'].steps).filter((uses) =>
            /^actions\/(?:checkout|setup-node)@/u.test(uses),
        );

        expect(shared).toHaveLength(2);

        expect(used(gate.jobs['verify-windows'].steps)).toEqual(
            expect.arrayContaining([...shared, './.github/actions/unscanned-workspace']),
        );
        expect(used(job.steps)).toEqual(
            expect.arrayContaining([...shared, './.github/actions/unscanned-workspace']),
        );
    });
});
