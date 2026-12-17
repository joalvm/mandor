import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { runMandor } from '../../../src/cli/run-mandor.js';
import { type CliFixture, startCliFixture } from '../support/cli-fixture.js';
import { testIo } from '../support/test-io.js';

const TEXT = '{"text":"gatos"}';

let fixture: CliFixture;

beforeEach(async () => {
    fixture = await startCliFixture();
    await fixture.file('search/collection.yaml', 'name: Search\norder: [find]\n');
    await fixture.request('search/find', {
        name: 'Find',
        method: 'QUERY',
        url: '{{baseUrl}}/echo?step=find',
        body: { type: 'json', content: TEXT },
    });
});

afterEach(async () => {
    await fixture.stop();
});

describe('a QUERY request in the CLI', () => {
    it('is sent as a QUERY with its body by `mandor run`, and reported by its method', async () => {
        const { io, out } = testIo(['run', 'Payments/Search'], { appData: fixture.appData });

        await expect(runMandor(io)).resolves.toBe(0);
        expect(fixture.received).toMatchObject([
            { method: 'QUERY', url: '/echo?step=find', body: TEXT },
        ]);
        expect(fixture.received[0]?.headers['content-type']).toBe('application/json');
        expect(out.text()).toMatch(/○ QUERY {3}Search › Find {2}200 OK/u);
    });

    it('is listed by `mandor ls` with its method', async () => {
        const { io, out } = testIo(['ls'], { appData: fixture.appData });

        await expect(runMandor(io)).resolves.toBe(0);
        expect(out.text()).toContain('QUERY Find  payments/search/find\n');
    });
});
