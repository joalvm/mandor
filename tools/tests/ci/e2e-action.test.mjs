import { spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';

import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

const action = parse(await readFile('.github/actions/e2e/action.yml', 'utf8'));
const steps = action.runs.steps;
const runs = steps.map((step) => step.run ?? '').join('\n');

/** The step that refuses a selection the commands below would not run, and what it is told. */
function validate(env) {
    const validation = steps.find((step) => step.env?.MANDOR_E2E_APP !== undefined);
    const script = validation.run.match(/^node -e "([\s\S]+)"\s*$/u)?.[1];

    return spawnSync(process.execPath, ['-e', script], {
        env: { ...process.env, MANDOR_E2E_APP: 'async', MANDOR_E2E_SHARD: '1/1', ...env },
        encoding: 'utf8',
    });
}

describe('the app and the part selected by the shared e2e action', () => {
    /** One app per runner, so the action has no "both" to fall back on and no default app. */
    it('opens the one app it is given, with a literal command, on the part it is given', () => {
        expect(action.inputs.app).not.toHaveProperty('default');
        expect(action.inputs.shard.default).toBe('1/1');

        for (const app of ['async', 'sync']) {
            for (const linux of [true, false]) {
                const prefix = linux ? 'xvfb-run -a ' : '';
                const step = steps.find(
                    (each) => each.run === `${prefix}npm run e2e -w apps/${app}`,
                );
                const operator = linux ? '==' : '!=';

                expect(step?.if).toBe(`runner.os ${operator} 'Linux' && inputs.app == '${app}'`);
                expect(step?.env).toEqual({ MANDOR_E2E_SHARD: '${{ inputs.shard }}' });
                expect(step).not.toHaveProperty('continue-on-error');
            }
        }

        expect(steps.filter((step) => step.run?.includes('npm run e2e -w'))).toHaveLength(4);
    });

    /** The part is the files `e2e-parts.mjs` deals to it: Playwright's own cut by tests would cut it again. */
    it('does not cut the part again with the --shard of Playwright', () => {
        expect(runs).not.toContain('--shard');
    });

    /** Invalid selection must fail before it can skip every test and leave a green action. */
    it.each([
        ['async', true],
        ['sync', true],
        ['both', false],
        ['unknown', false],
        ['', false],
        ["'; process.exit(0); //", false],
    ])('validates the selected app %j without interpolating it into code', (app, valid) => {
        const validation = steps.find((step) => step.env?.MANDOR_E2E_APP !== undefined);
        const result = validate({ MANDOR_E2E_APP: app });

        expect(validation.env.MANDOR_E2E_APP).toBe('${{ inputs.app }}');
        expect(validation).not.toHaveProperty('if');
        expect(validation).not.toHaveProperty('continue-on-error');
        expect(validation.run).not.toContain('${{');
        expect(result.status, result.stderr).toBe(valid ? 0 : 1);
        expect(steps.indexOf(validation)).toBeLessThan(
            steps.findIndex((step) => step.run?.startsWith('npm ci')),
        );
    });

    /** A part that Playwright would refuse, or read as another one, must fail before it installs. */
    it.each([
        ['1/1', true],
        ['1/2', true],
        ['2/2', true],
        ['10/12', true],
        ['', false],
        ['1', false],
        ['0/2', false],
        ['3/2', false],
        ['1/0', false],
        ['01/2', false],
        ['1e0/2', false],
        ['1/2/3', false],
        ['a/b', false],
        ['1/2; echo hi', false],
    ])('validates the selected part %j without interpolating it into code', (shard, valid) => {
        const validation = steps.find((step) => step.env?.MANDOR_E2E_APP !== undefined);
        const result = validate({ MANDOR_E2E_SHARD: shard });

        expect(validation.env.MANDOR_E2E_SHARD).toBe('${{ inputs.shard }}');
        expect(result.status, result.stderr).toBe(valid ? 0 : 1);
    });

    it('downloads the shared build instead of making another one', () => {
        const download = steps.find((step) => step.uses?.startsWith('actions/download-artifact'));

        expect(download.with).toEqual({ name: 'build', path: 'apps' });
        expect(runs).not.toContain('test:e2e');
        expect(runs).not.toContain('npm run build');
    });

    /** Both workspaces install the same Electron; their lifecycle scripts must be serialized. */
    it('installs Electron once and prints the context of a failure', () => {
        const installs = steps.filter((step) => step.run?.startsWith('npm ci'));
        const report = steps.find((step) => step.if === 'failure()');

        expect(installs.map((step) => step.run)).toEqual(['npm ci --foreground-scripts']);
        expect(report.run).toContain('error-context.md');
    });

    /**
     * The install downloads Electron, some hundred megabytes, on every runner of every run. It
     * reads the folder it keeps its downloads in from `electron_config_cache`, so the folder of
     * the cache and the one the install reads are one: the parts of an app on a system share it.
     */
    it('keeps the Electron the install downloads, per system and per lockfile', () => {
        const cache = steps.find((step) => step.uses?.startsWith('actions/cache@'));
        const install = steps.find((step) => step.run?.startsWith('npm ci'));

        expect(cache.with.path).toBe('${{ runner.temp }}/electron');
        expect(cache.with.key).toBe(
            "electron-${{ runner.os }}-${{ hashFiles('package-lock.json') }}",
        );
        expect(install.env).toEqual({ electron_config_cache: cache.with.path });
        expect(steps.indexOf(cache)).toBeLessThan(steps.indexOf(install));
    });
});
