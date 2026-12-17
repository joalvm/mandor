import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { EXIT_CODE } from '../../../src/cli/exit-code.js';
import { runMandor } from '../../../src/cli/run-mandor.js';
import { EXPORT_USAGE } from '../../../src/export/export-usage.js';
import { type CliFixture, startCliFixture } from '../support/cli-fixture.js';
import { seedChat, seedExportable } from '../support/export-seed.js';
import { type TestIo, testIo } from '../support/test-io.js';

let fixture: CliFixture;
let dir: string;

beforeEach(async () => {
    fixture = await startCliFixture();
    dir = await mkdtemp(join(tmpdir(), 'mandor-export-'));
    await seedExportable(fixture);
    await seedChat(fixture);
});

afterEach(async () => {
    await fixture.stop();
    await rm(dir, { recursive: true, force: true });
});

async function run(...argv: string[]): Promise<TestIo & { code: number }> {
    const ran = testIo(['export', ...argv], { appData: fixture.appData });

    return { ...ran, code: await runMandor(ran.io) };
}

describe('mandor export', () => {
    it('prints the document on stdout and nothing else, so it can be piped', async () => {
        const { code, out, err } = await run('Payments/Orders', '--format', 'openapi');

        expect(code).toBe(EXIT_CODE.passed);
        expect(out.text()).toMatch(/^openapi: /u);
        expect(out.text()).toContain('/orders/list');
        expect(err.text()).toBe('');
    });

    it('writes the file --out names, and tells on stderr where it went', async () => {
        const file = join(dir, 'contracts', 'orders.yaml');
        const { code, out, err } = await run(
            'Payments/Orders',
            '--format',
            'openapi',
            '--out',
            file,
        );

        expect(code).toBe(EXIT_CODE.passed);
        expect(out.text()).toBe('');
        expect(err.text()).toBe(`Wrote ${file}\n`);
        expect(await readFile(file, 'utf8')).toContain('/orders/list');
    });

    it('names the place by its id, as "mandor ls" prints it', async () => {
        const { code, out } = await run('--id', 'payments/orders/public', '--format', 'postman');

        expect(code).toBe(EXIT_CODE.passed);
        expect(out.text()).toContain('List');
        expect(out.text()).not.toContain('Create');
    });

    it('takes a workspace of Realtime whole, in the file of Mandor', async () => {
        const { code, out } = await run('Chat', '--format', 'mandor');

        expect(code).toBe(EXIT_CODE.passed);
        expect(out.text()).toContain('Join');
        expect(out.text()).toContain('Live');
    });

    it('reads a folder handed with --repo, as a CI job has no origins', async () => {
        const ran = testIo(['export', 'Payments', '--format', 'openapi', '--repo', fixture.root], {
            appData: dir,
        });

        expect(await runMandor(ran.io)).toBe(EXIT_CODE.passed);
        expect(ran.out.text()).toContain('/orders/list');
    });

    it('exits 2 for a format the app does not write, and writes nothing', async () => {
        const file = join(dir, 'har.json');
        const { code, out, err } = await run('Payments', '--format', 'har', '--out', file);

        expect(code).toBe(EXIT_CODE.usage);
        expect(out.text()).toBe('');
        expect(err.text()).toContain('Mandor Request writes no "har".');
        await expect(readFile(file)).rejects.toThrow();
    });

    it('exits 2 for an address that reaches nothing', async () => {
        const { code, err } = await run('Payments/Nope', '--format', 'openapi');

        expect(code).toBe(EXIT_CODE.usage);
        expect(err.text()).toContain('Nothing matches "Payments/Nope".');
    });

    it('exits 2 when no format, or no address, is written', async () => {
        const noFormat = await run('Payments');
        const noAddress = await run('--format', 'openapi');

        expect(noFormat.code).toBe(EXIT_CODE.usage);
        expect(noFormat.err.text()).toContain('--format');
        expect(noAddress.code).toBe(EXIT_CODE.usage);
        expect(noAddress.err.text()).toContain('Name what to export: an address, or --id.');
    });

    it('writes nothing and exits as cancelled when it was cut before it wrote', async () => {
        const file = join(dir, 'cut.yaml');
        const ran = testIo(['export', 'Payments', '--format', 'openapi', '--out', file], {
            appData: fixture.appData,
            signal: AbortSignal.abort(),
        });

        expect(await runMandor(ran.io)).toBe(EXIT_CODE.cancelled);
        await expect(readFile(file)).rejects.toThrow();
    });

    it('prints its help with --help, with no format asked', async () => {
        const { code, out } = await run('--help');

        expect(code).toBe(EXIT_CODE.passed);
        expect(out.text()).toBe(EXPORT_USAGE);
    });
});
