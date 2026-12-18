import { spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';

import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

const { jobs } = parse(await readFile('.github/workflows/ci.yml', 'utf8'));

/**
 * Windows keeps focus and clipboard apart per app; a hosted Mac runs both apps in a row past the
 * common ceiling. Either way each app opens on its own runner, and `gate` reads each one.
 */
const SYSTEMS = ['windows', 'macos'];

/** What `gate` says of a run in which every job passed but one. */
function gateAnswer(job, result) {
    const step = jobs.gate.steps.find((each) => each.run !== undefined);
    const script = step.run.match(/^node -e "([\s\S]+)"\s*$/u)?.[1];
    const needs = Object.fromEntries(
        jobs.gate.needs.map((id) => [id, { result: id === job ? result : 'success', outputs: {} }]),
    );

    return spawnSync(process.execPath, ['-e', script], {
        env: { ...process.env, NEEDS: JSON.stringify(needs) },
        encoding: 'utf8',
    });
}

describe.each(SYSTEMS)('%s apps on independent e2e runners', (system) => {
    it('keeps each app on its own desktop after Linux passes, when the queue or the label asks', () => {
        for (const app of ['async', 'sync']) {
            const job = jobs[`e2e-${system}-${app}`];

            expect(job.name).toBe(`e2e ${app} (${system}-latest)`);
            expect(job.needs).toEqual(['checks-linux', 'tests-linux']);
            expect(job.if).toBe(
                `needs.tests-linux.outputs.e2e-${system}-${app} == 'true' && (github.event_name == 'merge_group' || needs.tests-linux.outputs.full == 'true')`,
            );
            expect(job['runs-on']).toBe(`${system}-latest`);
            expect(job).not.toHaveProperty('continue-on-error');
            expect(job.steps).toEqual([
                {
                    uses: expect.stringMatching(/^actions\/checkout@[0-9a-f]{40}$/u),
                    with: { 'persist-credentials': false },
                },
                { uses: '$/.github/actions/e2e', with: { app } },
            ]);
        }
    });

    /** No aggregator in the middle: `gate` reads each app, and a job left out counts as passed. */
    it('leaves the result of each app to the gate, with no aggregator of its own', () => {
        expect(jobs).not.toHaveProperty(`e2e-${system}`);
        expect(jobs.gate.needs).toEqual(
            expect.arrayContaining([`e2e-${system}-async`, `e2e-${system}-sync`]),
        );
    });

    it.each([
        ['success', 0],
        ['skipped', 0],
        ['failure', 1],
        ['cancelled', 1],
    ])('answers the gate with %s from either app by exit %i', (result, status) => {
        for (const app of ['async', 'sync']) {
            const id = `e2e-${system}-${app}`;
            const run = gateAnswer(id, result);

            expect(run.status, run.stderr).toBe(status);
            expect(run.stderr.includes(`${id}: ${result}`)).toBe(status !== 0);
        }
    });
});
