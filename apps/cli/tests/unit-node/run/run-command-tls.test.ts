import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:https';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { collectionRunSchema } from '@mandor/runner';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { runMandor } from '../../../src/cli/run-mandor.js';
import { type CliFixture, startCliFixture } from '../support/cli-fixture.js';
import { type TestIo, testIo } from '../support/test-io.js';

/** The self-signed pair of the tests: the server shows it, and no bundled authority signed it. */
const CERT = fileURLToPath(new URL('../support/tls/cert.pem', import.meta.url));
const KEY = fileURLToPath(new URL('../support/tls/key.pem', import.meta.url));

let fixture: CliFixture;
let server: Server;
let secure: string;
let answered: number;

beforeEach(async () => {
    fixture = await startCliFixture();
    answered = 0;
    server = createServer({ cert: readFileSync(CERT), key: readFileSync(KEY) }, (_, response) => {
        answered += 1;
        response.writeHead(200, { 'content-type': 'text/plain' });
        response.end('secure');
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    secure = `https://127.0.0.1:${String((server.address() as AddressInfo).port)}`;
    await fixture.file('secure/collection.yaml', 'name: Secure\norder: [ping]\n');
    await fixture.request('secure/ping', { name: 'Ping', url: '{{baseUrl}}/ping' });
});

afterEach(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    await fixture.stop();
});

function run(args: readonly string[]): TestIo {
    return testIo(['run', '--id', 'payments/secure/ping', '--var', `baseUrl=${secure}`, ...args], {
        appData: fixture.appData,
    });
}

function stepOf({ out }: TestIo) {
    return collectionRunSchema.parse(JSON.parse(out.text())).steps[0];
}

describe('mandor run against a server whose certificate no bundled authority signed', () => {
    it('fails the request, telling the certificate was refused', async () => {
        const ran = run(['--json']);

        await expect(runMandor(ran.io)).resolves.toBe(1);
        expect(stepOf(ran)).toMatchObject({ status: null, error: { code: 'request-tls' } });
    });

    it('sends without verifying the certificate with --insecure', async () => {
        const ran = run(['--json', '--insecure']);

        await expect(runMandor(ran.io)).resolves.toBe(0);
        expect(stepOf(ran)).toMatchObject({ status: 200, error: null });
    });

    it('trusts the authority of --cacert beside the bundled ones', async () => {
        const ran = run(['--json', '--cacert', CERT]);

        await expect(runMandor(ran.io)).resolves.toBe(0);
        expect(stepOf(ran)).toMatchObject({ status: 200, error: null });
    });

    it('exits 2 before sending when a file of --cacert cannot serve', async () => {
        const missing = run(['--cacert', join(fixture.root, 'missing.pem')]);
        const key = run(['--cacert', KEY]);

        await expect(runMandor(missing.io)).resolves.toBe(2);
        expect(missing.err.text()).toContain('--cacert cannot read');
        await expect(runMandor(key.io)).resolves.toBe(2);
        expect(key.err.text()).toContain('holds no certificate');
        expect(answered).toBe(0);
    });
});
