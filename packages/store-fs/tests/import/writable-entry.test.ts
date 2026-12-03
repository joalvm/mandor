import { describe, expect, it } from 'vitest';

import type { ImportPlanEntry } from '@mandor/interop-core';

import { isWritable } from '../../src/import/writable-entry.js';

const ENTRY: ImportPlanEntry = {
    class: 'add',
    place: 'doc',
    route: 'readme',
    name: 'Readme',
    selected: true,
    resource: {
        place: 'doc',
        itemKind: null,
        route: 'readme',
        name: 'Readme',
        fields: { text: '# Readme' },
        origin: { kind: 'postman', sourceId: 'c:1' },
        degradations: [],
    },
};

describe('an entry the plan can write', () => {
    it('is one that carries what it writes', () => {
        expect(isWritable(ENTRY)).toBe(true);
    });

    /** A conflict holds a route someone else wrote: it carries nothing to write over it. */
    it('is not one that carries nothing', () => {
        expect(isWritable({ ...ENTRY, class: 'conflict', resource: null })).toBe(false);
    });
});
