import { writeFile } from 'node:fs/promises';

import { environmentSecretKey, redactedText } from '@mandor/runner';
import { globalsFile, writeGlobals } from '@mandor/store-fs';
import { globalsSecretKey } from '@mandor/vars';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { repoWorkspaces } from '../../../src/repos/repo-workspaces.js';
import { runEnvironment } from '../../../src/run/run-environment.js';
import { runValues, type ValuesAsk } from '../../../src/run/run-values.js';
import { type CliFixture, startCliFixture, WORKSPACE } from '../support/cli-fixture.js';
import { SECRET } from '../support/runs.js';
import { captured } from '../support/test-io.js';

const TOKEN_KEY = environmentSecretKey(
    { repo: 'local', workspaceId: WORKSPACE, environmentId: 'local' },
    'token',
);

let fixture: CliFixture;

async function ask(fields: Partial<ValuesAsk>): Promise<ValuesAsk> {
    const [found] = await repoWorkspaces(
        [{ origin: 'Local', id: 'local', root: fixture.root, commits: true }],
        captured(),
    );

    if (found === undefined) {
        throw new Error('the fixture holds the workspace Payments');
    }

    const { environment } = await runEnvironment(found, null);

    return { found, environment, vars: [], env: {}, ...fields };
}

beforeEach(async () => {
    fixture = await startCliFixture();
});

afterEach(async () => {
    await fixture.stop();
});

describe('the values a run starts with', () => {
    it('are what --var and MANDOR_VAR_<NAME> hand it, for the names its environment declares', async () => {
        const env = { MANDOR_VAR_BASEURL: 'http://other.test', MANDOR_VAR_SHELL: 'bash' };
        const values = await runValues(await ask({ vars: ['region=eu'], env }));

        expect(values.handed).toEqual({ baseUrl: 'http://other.test', region: 'eu' });
        expect(values.variables).toEqual({});
    });

    /** An agent is no person: what it sets resolves as a script's, but a secret stays marked. */
    it('keep what an agent asks for apart, above what the person handed', async () => {
        const values = await runValues(
            await ask({
                vars: ['region=eu', 'tier=gold'],
                agent: { region: 'us', token: SECRET },
            }),
        );

        expect(values.handed).toEqual({ region: 'eu', tier: 'gold' });
        expect(values.variables).toEqual({ region: 'us' });
        await expect(values.readSecret(TOKEN_KEY)).resolves.toBe(SECRET);
    });

    /** A secret has no value on disk: the one handed answers for the key the app keeps it under. */
    it('answer a secret handed under its key, and hide it from then on', async () => {
        const values = await runValues(await ask({ vars: [`token=${SECRET}`] }));

        await expect(values.readSecret(TOKEN_KEY)).resolves.toBe(SECRET);
        expect(values.handed).toEqual({});
        expect(redactedText(`Bearer ${SECRET}`)).toBe('Bearer [redacted]');
    });

    it('read no value for a secret the run was not handed', async () => {
        const values = await runValues(await ask({}));

        await expect(values.readSecret(TOKEN_KEY)).resolves.toBeNull();
        expect(redactedText(SECRET)).toBe(SECRET);
    });

    it('learn a secret of the globals the same way, from the process', async () => {
        const secret = { name: 'apiKey', value: '', enabled: true, secret: true };

        await writeGlobals(fixture.root, { variables: [secret] });

        const values = await runValues(await ask({ env: { MANDOR_VAR_APIKEY: SECRET } }));

        await expect(values.readSecret(globalsSecretKey('local', 'apiKey'))).resolves.toBe(SECRET);
        expect(values.handed).toEqual({});
        expect(redactedText(SECRET)).toBe('[redacted]');
    });

    it('learn only the secrets of the globals when the run has no environment', async () => {
        const values = await runValues(await ask({ environment: null, vars: [`token=${SECRET}`] }));

        await expect(values.readSecret(TOKEN_KEY)).resolves.toBeNull();
        expect(values.handed).toEqual({ token: SECRET });
    });

    it('fail when the globals are there and cannot be read', async () => {
        await writeFile(globalsFile(fixture.root), 'variables: [unclosed\n');

        await expect(runValues(await ask({}))).rejects.toThrow();
    });
});
