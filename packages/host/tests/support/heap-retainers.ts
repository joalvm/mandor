import { graphOf, parseSnapshot, type Graph, type HeapSnapshot } from './heap-snapshot.js';

/** What one name holds: how many nodes, and the bytes of their own, in KB. */
type Retainer = { count: number; name: string; sizeKb: number };

type HeapRetainers = {
    /** The constructors that hold the most; what is not an object is named by its kind. */
    constructors: Retainer[];
    /** The scripts whose functions, bytecode and source hold the most, by URL. */
    scripts: Retainer[];
    totalMb: number;
};

type Tally = Map<string, { count: number; size: number }>;
type Owned = { size: number; url: string };

/** How many names each list keeps. */
const TOP = 20;
/** The kinds of node that carry the name of what they are; every other kind is named by itself. */
const NAMED_KINDS = new Set(['native', 'object', 'synthetic']);
/** How V8 names a script in a snapshot: its kind, then the URL it was loaded from. */
const SCRIPT_PREFIX = 'system / Script / ';
/** What a script keeps beside its functions: its source, its lines and the infos of its functions. */
const SCRIPT_PARTS = ['source', 'line_ends', 'infos', 'compiled_lazy_function_positions'];
/** What a shared function keeps of its own: its bytecode. */
const FUNCTION_PARTS = ['trusted_function_data'];

function add(tally: Tally, name: string, size: number): void {
    const held = tally.get(name) ?? { count: 0, size: 0 };

    tally.set(name, { count: held.count + 1, size: held.size + size });
}

function tenth(value: number): number {
    return Math.round(value * 10) / 10;
}

function top(tally: Tally, limit: number): Retainer[] {
    return [...tally]
        .map(([name, { count, size }]) => ({ count, name, sizeKb: tenth(size / 1024) }))
        .sort((a, b) => b.sizeKb - a.sizeKb || a.name.localeCompare(b.name))
        .slice(0, limit);
}

function tallyConstructors(graph: Graph): Tally {
    const tally: Tally = new Map();

    for (let node = 0; node < graph.count; node += 1) {
        const kind = graph.type(node);

        add(tally, NAMED_KINDS.has(kind) ? graph.name(node) : `(${kind})`, graph.size(node));
    }

    return tally;
}

/** The first node an edge of the given names leads to. */
function behind(graph: Graph, node: number, names: string[]): number | undefined {
    return graph.edgesOf(node).find((edge) => names.includes(edge.name))?.to;
}

/** The URL a script node carries in its name, if the node is a script that has one. */
function scriptUrl(graph: Graph, node: number): string | undefined {
    const name = graph.name(node);
    const url = name.startsWith(SCRIPT_PREFIX) ? name.slice(SCRIPT_PREFIX.length) : '';

    return url.length > 0 ? url : undefined;
}

/** The URL of the script a shared function came from. */
function functionUrl(graph: Graph, shared: number): string | undefined {
    const script = behind(graph, shared, ['script']);

    return script === undefined ? undefined : scriptUrl(graph, script);
}

/** What the edges of the given names lead to, together. */
function partsOf(graph: Graph, node: number, names: string[]): number {
    return graph
        .edgesOf(node)
        .filter((edge) => names.includes(edge.name))
        .reduce((sum, edge) => sum + graph.size(edge.to), 0);
}

/** A function as the window holds it: it weighs its own, and its code is the shared part's. */
function ownedByClosure(graph: Graph, node: number): Owned | undefined {
    const shared = behind(graph, node, ['shared']);
    const url = shared === undefined ? undefined : functionUrl(graph, shared);

    return url === undefined ? undefined : { size: graph.size(node), url };
}

/** A script weighs its own and its parts; a shared function, its own and its bytecode. */
function ownedByCode(graph: Graph, node: number): Owned | undefined {
    const own = scriptUrl(graph, node);

    if (own !== undefined) {
        return { size: graph.size(node) + partsOf(graph, node, SCRIPT_PARTS), url: own };
    }

    const url = functionUrl(graph, node);

    return url === undefined
        ? undefined
        : { size: graph.size(node) + partsOf(graph, node, FUNCTION_PARTS), url };
}

const OWNERS: Record<string, (graph: Graph, node: number) => Owned | undefined> = {
    closure: ownedByClosure,
    code: ownedByCode,
};

function tallyScripts(graph: Graph): Tally {
    const tally: Tally = new Map();

    for (let node = 0; node < graph.count; node += 1) {
        const owned = OWNERS[graph.type(node)]?.(graph, node);

        if (owned !== undefined) {
            add(tally, owned.url, owned.size);
        }
    }

    return tally;
}

/**
 * Who holds the memory of a heap snapshot: the constructors and the scripts that hold the most.
 * The sizes are each node's own, as the Summary of the browser's tools shows them, not what would
 * go free with it: that needs the dominator tree, and the question here is which names to look at.
 */
export function retainersOf(snapshot: HeapSnapshot, limit: number = TOP): HeapRetainers {
    const graph = graphOf(snapshot);
    let total = 0;

    for (let node = 0; node < graph.count; node += 1) {
        total += graph.size(node);
    }

    return {
        constructors: top(tallyConstructors(graph), limit),
        scripts: top(tallyScripts(graph), limit),
        totalMb: tenth(total / 1024 / 1024),
    };
}

/** What the sampler needs of a Chrome DevTools session: to listen, to ask and to let go. */
type SnapshotSession = {
    detach: () => Promise<void>;
    on: (
        event: 'HeapProfiler.addHeapSnapshotChunk',
        listener: (payload: { chunk: string }) => void,
    ) => unknown;
    send: (
        method: 'HeapProfiler.takeHeapSnapshot',
        params: { reportProgress: false },
    ) => Promise<unknown>;
};

/** What it needs of the window: to open a session on itself. */
export type SnapshotPage<Self> = {
    context: () => { newCDPSession: (page: Self) => Promise<SnapshotSession> };
};

/** The retainers of a window at rest: one snapshot of its heap, taken and let go. */
export async function heapRetainers<Page extends SnapshotPage<Page>>(
    page: Page,
): Promise<HeapRetainers> {
    const session = await page.context().newCDPSession(page);
    const chunks: string[] = [];

    session.on('HeapProfiler.addHeapSnapshotChunk', ({ chunk }) => {
        chunks.push(chunk);
    });

    try {
        await session.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false });
    } finally {
        await session.detach();
    }

    return retainersOf(parseSnapshot(chunks.join('')));
}

function rowsOf(title: string, retainers: Retainer[]): string[] {
    return [
        title,
        ...retainers.map(
            ({ count, name, sizeKb }) => `  ${String(sizeKb)} KB  ${String(count)}x  ${name}`,
        ),
    ];
}

/** The retainers as a text for the report of the test: one line each, the biggest first. */
export function describeRetainers({ constructors, scripts, totalMb }: HeapRetainers): string {
    return [
        `heap of the snapshot: ${String(totalMb)} MB (the size of each node itself)`,
        ...rowsOf('constructors', constructors),
        ...rowsOf('scripts', scripts),
    ].join('\n');
}
