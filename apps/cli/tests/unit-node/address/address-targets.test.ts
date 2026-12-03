import { createWorkspace } from '@mandor/schema';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { idAddress, nameAddress } from '../../../src/address/address.js';
import { addressTargets } from '../../../src/address/address-targets.js';
import { type CliFixture, seedOrders, startCliFixture } from '../support/cli-fixture.js';

let fixture: CliFixture;

beforeEach(async () => {
    fixture = await startCliFixture();
    await seedOrders(fixture);
});

afterEach(async () => {
    await fixture.stop();
});

function found() {
    const repo = { origin: 'Local', id: 'local', root: fixture.root, commits: true };

    return [
        { repo, workspace: createWorkspace({ id: 'payments', name: 'Payments', kind: 'sync' }) },
        { repo, workspace: createWorkspace({ id: 'other', name: 'Other', kind: 'sync' }) },
    ];
}

describe('the places an address reaches', () => {
    it('reads the tree of each workspace the address holds and finds its places there', async () => {
        const targets = await addressTargets(found(), nameAddress('Payments/Orders/List'));

        expect(targets).toMatchObject([
            {
                found: { workspace: { id: 'payments' } },
                places: [{ path: 'orders/list', nodes: [{ name: 'List', kind: 'item' }] }],
                warnings: [],
            },
        ]);
    });

    it('reads no tree of a workspace the address does not hold', async () => {
        await expect(addressTargets(found(), idAddress('elsewhere/orders'))).resolves.toEqual([]);
    });

    it('carries what the tree could not read', async () => {
        await fixture.file('orders/broken.yaml', 'kind: [unclosed\n');

        const [target] = await addressTargets(found(), nameAddress('Payments'));

        expect(target?.warnings).not.toEqual([]);
    });
});
