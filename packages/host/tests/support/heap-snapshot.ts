/** A V8 heap snapshot as `HeapProfiler.takeHeapSnapshot` streams it, reduced to what is read. */
export type HeapSnapshot = {
    edges: number[];
    nodes: number[];
    snapshot: {
        meta: {
            edge_fields: string[];
            edge_types: unknown[];
            node_fields: string[];
            node_types: unknown[];
        };
    };
    strings: string[];
};

type Edge = { name: string; to: number };

/** The nodes of a snapshot and the edges that leave each, read by the number of the node. */
export type Graph = {
    count: number;
    edgesOf: (node: number) => Edge[];
    name: (node: number) => string;
    size: (node: number) => number;
    type: (node: number) => string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null;
}

function isStrings(value: unknown): value is string[] {
    return Array.isArray(value) && value.every((one) => typeof one === 'string');
}

function isNumbers(value: unknown): value is number[] {
    return Array.isArray(value) && value.every((one) => typeof one === 'number');
}

function hasMeta(value: Record<string, unknown>): boolean {
    const { snapshot } = value;
    const meta = isRecord(snapshot) ? snapshot['meta'] : undefined;

    return (
        isRecord(meta) &&
        isStrings(meta['node_fields']) &&
        isStrings(meta['edge_fields']) &&
        Array.isArray(meta['node_types']) &&
        Array.isArray(meta['edge_types'])
    );
}

function isSnapshot(value: unknown): value is HeapSnapshot {
    return (
        isRecord(value) &&
        hasMeta(value) &&
        isNumbers(value['nodes']) &&
        isNumbers(value['edges']) &&
        isStrings(value['strings'])
    );
}

/** The snapshot a text holds, or a failure that says what it lacked. */
export function parseSnapshot(text: string): HeapSnapshot {
    const parsed: unknown = JSON.parse(text);

    if (!isSnapshot(parsed)) {
        throw new Error(
            'The text is not a V8 heap snapshot: it lacks its nodes, edges, strings or the fields of its meta.',
        );
    }

    return parsed;
}

function fieldOf(fields: string[], name: string): number {
    const at = fields.indexOf(name);

    if (at < 0) {
        throw new Error(`The heap snapshot has no "${name}" field, only ${fields.join(', ')}.`);
    }

    return at;
}

/** The names a kind of node or edge goes by, in the order its number counts them. */
function kindsOf(types: unknown[]): string[] {
    const [names] = types;

    return isStrings(names) ? names : [];
}

/** Where the edges of each node start in the list of edges: the nodes list them in order. */
function startsOf(snapshot: HeapSnapshot, count: number): Uint32Array {
    const { node_fields: fields } = snapshot.snapshot.meta;
    const edgeCount = fieldOf(fields, 'edge_count');
    const starts = new Uint32Array(count + 1);

    for (let node = 0; node < count; node += 1) {
        const held = snapshot.nodes[node * fields.length + edgeCount] ?? 0;

        starts[node + 1] = (starts[node] ?? 0) + held;
    }

    return starts;
}

/** The nodes and edges of a snapshot. An edge by element or hidden is named by its number. */
export function graphOf(snapshot: HeapSnapshot): Graph {
    const { meta } = snapshot.snapshot;
    const nodeWidth = meta.node_fields.length;
    const edgeWidth = meta.edge_fields.length;
    const nodeType = fieldOf(meta.node_fields, 'type');
    const nodeName = fieldOf(meta.node_fields, 'name');
    const nodeSize = fieldOf(meta.node_fields, 'self_size');
    const edgeType = fieldOf(meta.edge_fields, 'type');
    const edgeName = fieldOf(meta.edge_fields, 'name_or_index');
    const edgeTo = fieldOf(meta.edge_fields, 'to_node');
    const nodeKinds = kindsOf(meta.node_types);
    const edgeKinds = kindsOf(meta.edge_types);
    const count = snapshot.nodes.length / nodeWidth;
    const starts = startsOf(snapshot, count);

    function node(at: number, field: number): number {
        return snapshot.nodes[at * nodeWidth + field] ?? 0;
    }

    function edge(at: number, field: number): number {
        return snapshot.edges[at * edgeWidth + field] ?? 0;
    }

    function edgeOf(at: number): Edge {
        const kind = edgeKinds[edge(at, edgeType)];
        const label = edge(at, edgeName);

        return {
            name:
                kind === 'element' || kind === 'hidden'
                    ? String(label)
                    : (snapshot.strings[label] ?? ''),
            to: edge(at, edgeTo) / nodeWidth,
        };
    }

    return {
        count,
        edgesOf: (at) =>
            Array.from({ length: (starts[at + 1] ?? 0) - (starts[at] ?? 0) }, (_, each) =>
                edgeOf((starts[at] ?? 0) + each),
            ),
        name: (at) => snapshot.strings[node(at, nodeName)] ?? '',
        size: (at) => node(at, nodeSize),
        type: (at) => nodeKinds[node(at, nodeType)] ?? '',
    };
}
