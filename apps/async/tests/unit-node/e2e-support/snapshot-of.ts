import type { HeapSnapshot } from '../../e2e/support/heap-snapshot.js';

/** An edge of a node: where it goes, and its name (the number of an element or a hidden one). */
type EdgeSpec = { name: string; to: number; type?: string };

/** A node of a snapshot to build: its kind, its name, its own bytes and the edges that leave it. */
export type NodeSpec = { edges?: EdgeSpec[]; name: string; size: number; type: string };

const NODE_FIELDS = [
    'type',
    'name',
    'id',
    'self_size',
    'edge_count',
    'trace_node_id',
    'detachedness',
];
const NODE_TYPES = [
    'hidden',
    'array',
    'string',
    'object',
    'code',
    'closure',
    'regexp',
    'number',
    'native',
    'synthetic',
];
const EDGE_TYPES = ['context', 'element', 'property', 'internal', 'hidden', 'shortcut', 'weak'];

/** A heap snapshot the way V8 lays it out: flat lists of numbers and one table of strings. */
export function snapshotOf(specs: NodeSpec[]): HeapSnapshot {
    const strings: string[] = [];
    const nodes: number[] = [];
    const edges: number[] = [];

    function stringAt(text: string): number {
        const known = strings.indexOf(text);

        if (known >= 0) {
            return known;
        }

        strings.push(text);

        return strings.length - 1;
    }

    specs.forEach(({ edges: leaving = [], name, size, type }, ordinal) => {
        nodes.push(
            NODE_TYPES.indexOf(type),
            stringAt(name),
            ordinal + 1,
            size,
            leaving.length,
            0,
            0,
        );

        for (const { name: label, to, type: kind = 'internal' } of leaving) {
            const numbered = kind === 'element' || kind === 'hidden';

            edges.push(
                EDGE_TYPES.indexOf(kind),
                numbered ? Number(label) : stringAt(label),
                to * NODE_FIELDS.length,
            );
        }
    });

    return {
        edges,
        nodes,
        snapshot: {
            meta: {
                edge_fields: ['type', 'name_or_index', 'to_node'],
                edge_types: [EDGE_TYPES, 'string_or_number', 'node'],
                node_fields: NODE_FIELDS,
                node_types: [
                    NODE_TYPES,
                    'string',
                    'number',
                    'number',
                    'number',
                    'number',
                    'number',
                ],
            },
        },
        strings,
    };
}
