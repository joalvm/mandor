import { describe, expect, it } from 'vitest';

import { graphOf, parseSnapshot } from '../../e2e/support/heap-snapshot.js';
import { snapshotOf } from './snapshot-of.js';

describe('the heap snapshot a window hands over', () => {
    it('reads the kind, the name, the own size and the edges of each node', () => {
        const graph = graphOf(
            snapshotOf([
                {
                    edges: [
                        { name: 'shared', to: 1 },
                        { name: '3', to: 1, type: 'element' },
                    ],
                    name: 'run',
                    size: 32,
                    type: 'closure',
                },
                { name: 'Map', size: 48, type: 'object' },
            ]),
        );

        expect(graph.count).toBe(2);
        expect([graph.type(0), graph.name(0), graph.size(0)]).toEqual(['closure', 'run', 32]);
        expect([graph.type(1), graph.name(1), graph.size(1)]).toEqual(['object', 'Map', 48]);
        expect(graph.edgesOf(0)).toEqual([
            { name: 'shared', to: 1 },
            { name: '3', to: 1 },
        ]);
        expect(graph.edgesOf(1)).toEqual([]);
    });

    it('parses the text of a snapshot, and names what a text that is not one lacks', () => {
        const snapshot = snapshotOf([{ name: 'Map', size: 8, type: 'object' }]);

        expect(parseSnapshot(JSON.stringify(snapshot))).toEqual(snapshot);
        expect(() => parseSnapshot('{"nodes":[],"edges":[],"strings":[]}')).toThrow(
            /not a V8 heap snapshot/,
        );
        expect(() => parseSnapshot('[]')).toThrow(/not a V8 heap snapshot/);
    });

    it('fails by name when the meta of the snapshot lacks a field it needs', () => {
        const snapshot = snapshotOf([{ name: 'Map', size: 8, type: 'object' }]);

        snapshot.snapshot.meta.node_fields = ['type', 'name', 'id'];

        expect(() => graphOf(snapshot)).toThrow(/no "self_size" field/);
    });
});
