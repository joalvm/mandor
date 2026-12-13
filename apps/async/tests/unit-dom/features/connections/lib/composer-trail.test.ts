import type { CollectionNode } from '@mandor/schema';
import { describe, expect, it } from 'vitest';

import { composerTrail } from '../../../../../src/renderer/features/connections/lib/composer-trail.js';

const TICK = 'mandor://demo/payments/item/live/tick';

function folder(name: string, path: string, children: CollectionNode[]): CollectionNode {
    return { children, kind: 'folder', name, path };
}

describe('the trail a composer writes over what it holds', () => {
    it('lists the folders the file hangs from, outermost first, and ends in its name', () => {
        const nodes = [folder('Live', 'live', [])];

        expect(composerTrail(TICK, 'Tick', nodes)).toEqual(['Live', 'Tick']);
    });

    it('is shorter while the tree is still coming, and has no more than the name', () => {
        expect(composerTrail(TICK, 'Tick', [])).toEqual(['Tick']);
    });

    /** Free text has no file behind it, and so nowhere it is filed. */
    it('is empty for what has no file behind it', () => {
        expect(composerTrail('', 'Tick', [])).toEqual([]);
    });
});
