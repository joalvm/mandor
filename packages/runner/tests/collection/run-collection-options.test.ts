import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { SyncTransport } from '../../src/request/sync-transport.js';
import { TRANSPORT } from '../request/support/send-fixture.js';
import { type RunFixture, startRunFixture } from './support/run-fixture.js';

let fixture: RunFixture;

beforeEach(async () => {
    fixture = await startRunFixture();
    await fixture.file('orders/collection.yaml', 'name: Orders\norder: [create, list, purge]\n');
    await fixture.request(
        'orders/create',
        { name: 'Create', url: '{{baseUrl}}/echo?step=create' },
        ['smoke'],
    );
    await fixture.request('orders/list', { name: 'List', url: '{{baseUrl}}/echo?step=list' }, [
        'smoke',
        'slow',
    ]);
    await fixture.request('orders/purge', { name: 'Purge', url: '{{baseUrl}}/echo?step=purge' });
});

afterEach(async () => {
    await fixture.stop();
});

function urls(): string[] {
    return fixture.server.received.map(({ url }) => url);
}

/** The transport of the fixture, with every request it is handed kept to be read. */
/** What each send's first hop leaves with: the request, dialed by its url as the transport does. */
function watchedTransport(): { transport: SyncTransport; sent: () => unknown[] } {
    const seen: unknown[] = [];
    const sendRequest: SyncTransport['sendRequest'] = async (request, signal) => {
        seen.push({ ...request, ...(await request.dial?.(request.url)) });

        return TRANSPORT.sendRequest(request, signal);
    };

    return { transport: { ...TRANSPORT, sendRequest }, sent: () => seen };
}

describe('the tags of a run', () => {
    it('sends only the requests that carry one of the tags it asks for', async () => {
        await fixture.run({ path: 'orders', tags: { include: ['smoke'], exclude: [] } });

        expect(urls()).toEqual(['/echo?step=create', '/echo?step=list']);
    });

    it('leaves out a request that carries a tag it excludes, though it carries one it asks for', async () => {
        await fixture.run({ path: 'orders', tags: { include: ['smoke'], exclude: ['slow'] } });

        expect(urls()).toEqual(['/echo?step=create']);
    });

    it('sends every request but those excluded when it asks for none', async () => {
        await fixture.run({ path: 'orders', tags: { include: [], exclude: ['smoke'] } });

        expect(urls()).toEqual(['/echo?step=purge']);
    });

    /** A tag written wrong must not leave a CI green having run nothing. */
    it('refuses tags that leave the target with no request, and sends nothing', async () => {
        const run = await fixture.run({ path: 'orders', tags: { include: ['smok'], exclude: [] } });

        expect(run).toMatchObject({ ok: false, error: { code: 'not-found' } });
        expect(urls()).toEqual([]);
    });
});

describe('the certificates a run trusts', () => {
    it('checks the certificate of every server by default', async () => {
        const { transport, sent } = watchedTransport();

        await fixture.run({ path: 'orders/create' }, { deps: { transport } });

        expect(sent()).toMatchObject([{ tls: { verify: true } }]);
    });

    it('checks none when the run is told to trust any', async () => {
        const { transport, sent } = watchedTransport();

        await fixture.run({ path: 'orders', insecure: true }, { deps: { transport } });

        expect(sent()).toMatchObject([
            { tls: { verify: false } },
            { tls: { verify: false } },
            { tls: { verify: false } },
        ]);
    });
});
