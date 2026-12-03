import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { CliIo } from '../../../src/cli/cli-io.js';
import { runMandor } from '../../../src/cli/run-mandor.js';
import { type CliFixture, onResponse, startCliFixture } from '../support/cli-fixture.js';
import { SECRET } from '../support/runs.js';
import { testIo } from '../support/test-io.js';

/** Puts what the server echoed, the secret in its url, in the name and the failure of a test. */
const ECHO_TEST = onResponse(
    'mandor.test(`echoes ${mandor.response.text()}`, () => { throw new Error(mandor.response.text()); });',
);

let fixture: CliFixture;

beforeEach(async () => {
    fixture = await startCliFixture();
    await fixture.file('orders/collection.yaml', 'name: Orders\norder: [me]\n');
    await fixture.request('orders/me', {
        name: 'Me',
        url: '{{baseUrl}}/me?token={{token}}',
        ...ECHO_TEST,
    });
});

afterEach(async () => {
    await fixture.stop();
});

/**
 * The promise of the CLI: a value marked secret reaches the server it is meant for and no report.
 * The script hands it back on purpose, in the name and the failure of a test, so every report
 * has it to print.
 */
describe('a secret handed to a run', () => {
    it.each<[string, readonly string[], Partial<CliIo>]>([
        ['--var', ['--var', `token=${SECRET}`], {}],
        ['MANDOR_VAR_TOKEN', [], { env: { MANDOR_VAR_TOKEN: SECRET } }],
    ])('by %s is sent, and no report prints it', async (_way, args, fields) => {
        const reports = join(fixture.root, 'reports');
        const argv = ['run', 'Payments/Orders', ...args, '--out', reports];
        const { io, out, err } = testIo(argv, { appData: fixture.appData, ...fields });

        await expect(runMandor(io)).resolves.toBe(1);
        expect(fixture.received.map(({ url }) => url)).toEqual([`/me?token=${SECRET}`]);

        const printed = [
            out.text(),
            err.text(),
            await readFile(join(reports, 'mandor-results.json'), 'utf8'),
            await readFile(join(reports, 'mandor-junit.xml'), 'utf8'),
        ];

        expect(printed.filter((text) => text.includes(SECRET))).toEqual([]);
        expect(
            printed
                .slice(0, 1)
                .concat(printed.slice(2))
                .every((text) => text.includes('[redacted]')),
        ).toBe(true);
    });
});
