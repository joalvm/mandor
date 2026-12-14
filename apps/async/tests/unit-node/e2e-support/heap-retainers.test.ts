import { describe, expect, it, vi } from 'vitest';

import { describeRetainers, heapRetainers, retainersOf } from '../../e2e/support/heap-retainers.js';
import { snapshotOf, type NodeSpec } from './snapshot-of.js';

const SCRIPT_URL = 'mandor://app/assets/index.js';
const SCRIPT = `system / Script / ${SCRIPT_URL}`;
const SCRIPT_PREFIX_ONLY = 'system / Script / ';

/** A script with its source, a function of it with its bytecode, and a closure of that function. */
const FUNCTION_OF_A_SCRIPT: NodeSpec[] = [
    { edges: [{ name: 'source', to: 1 }], name: SCRIPT, size: 100, type: 'code' },
    { name: 'the source', size: 2048, type: 'string' },
    {
        edges: [
            { name: 'script', to: 0 },
            { name: 'trusted_function_data', to: 3 },
        ],
        name: 'system / SharedFunctionInfo / run',
        size: 64,
        type: 'code',
    },
    { name: 'system / BytecodeArray', size: 512, type: 'code' },
    { edges: [{ name: 'shared', to: 2 }], name: 'run', size: 32, type: 'closure' },
];

describe('who holds the heap of a window', () => {
    it('names an object by its constructor and anything else by its kind, the biggest first', () => {
        const { constructors } = retainersOf(
            snapshotOf([
                { name: 'Map', size: 4096, type: 'object' },
                { name: 'Map', size: 2048, type: 'object' },
                { name: 'Thing', size: 1024, type: 'object' },
                { name: 'a text', size: 8192, type: 'string' },
                { name: 'run', size: 512, type: 'closure' },
            ]),
        );

        expect(constructors).toEqual([
            { count: 1, name: '(string)', sizeKb: 8 },
            { count: 2, name: 'Map', sizeKb: 6 },
            { count: 1, name: 'Thing', sizeKb: 1 },
            { count: 1, name: '(closure)', sizeKb: 0.5 },
        ]);
    });

    it('keeps as many names as it is told to, and the heap it read adds up', () => {
        const snapshot = snapshotOf([
            { name: 'Big', size: 1024 * 1024, type: 'object' },
            { name: 'Small', size: 1024, type: 'object' },
            { name: 'Bigger', size: 1024 * 1024, type: 'object' },
        ]);

        expect(retainersOf(snapshot, 1).constructors).toEqual([
            { count: 1, name: 'Big', sizeKb: 1024 },
        ]);
        expect(retainersOf(snapshot).totalMb).toBe(2);
    });

    it('gives the script its source, its functions, their bytecode and their closures', () => {
        const { scripts } = retainersOf(snapshotOf(FUNCTION_OF_A_SCRIPT));

        // 100 + 2048 of the script and its source, 64 + 512 of the function and its bytecode, 32 of the closure.
        expect(scripts).toEqual([{ count: 3, name: SCRIPT_URL, sizeKb: 2.7 }]);
    });

    it('gives the script what it keeps beside its source: its lines and the infos of its functions', () => {
        const { scripts } = retainersOf(
            snapshotOf([
                {
                    edges: [
                        { name: 'source', to: 1 },
                        { name: 'line_ends', to: 2 },
                        { name: 'infos', to: 3 },
                        { name: 'name', to: 4 },
                    ],
                    name: SCRIPT,
                    size: 256,
                    type: 'code',
                },
                { name: 'the source', size: 1024, type: 'string' },
                { name: '(script line ends)', size: 512, type: 'code' },
                { name: 'system / WeakFixedArray', size: 256, type: 'code' },
                { name: SCRIPT_URL, size: 4096, type: 'string' },
            ]),
        );

        // The name is a string the script shares with others: it stays out.
        expect(scripts).toEqual([{ count: 1, name: SCRIPT_URL, sizeKb: 2 }]);
    });

    it('leaves out what comes from no script: eval, a script without a URL, the internals of V8', () => {
        const { scripts } = retainersOf(
            snapshotOf([
                {
                    edges: [{ name: 'source', to: 1 }],
                    name: 'system / Script',
                    size: 100,
                    type: 'code',
                },
                { name: 'the source', size: 2048, type: 'string' },
                {
                    edges: [{ name: 'source', to: 1 }],
                    name: SCRIPT_PREFIX_ONLY,
                    size: 100,
                    type: 'code',
                },
                {
                    edges: [{ name: 'script', to: 0 }],
                    name: 'system / SharedFunctionInfo / run',
                    size: 64,
                    type: 'code',
                },
                {
                    edges: [{ name: 'script', to: 2 }],
                    name: 'system / SharedFunctionInfo / walk',
                    size: 64,
                    type: 'code',
                },
                { edges: [{ name: 'shared', to: 3 }], name: 'run', size: 32, type: 'closure' },
                { name: 'system / Context', size: 4096, type: 'hidden' },
            ]),
        );

        expect(scripts).toEqual([]);
    });

    it('writes each name on a line, the constructors and then the scripts', () => {
        const text = describeRetainers(retainersOf(snapshotOf(FUNCTION_OF_A_SCRIPT)));

        expect(text.split('\n')).toEqual([
            'heap of the snapshot: 0 MB (the size of each node itself)',
            'constructors',
            '  2 KB  1x  (string)',
            '  0.7 KB  3x  (code)',
            '  0 KB  1x  (closure)',
            'scripts',
            `  2.7 KB  3x  ${SCRIPT_URL}`,
        ]);
    });
});

type Listener = (payload: { chunk: string }) => void;

type Session = {
    detach: () => Promise<void>;
    on: (event: string, listener: Listener) => void;
    send: (method: string, params: unknown) => Promise<unknown>;
};

type FakePage = { context: () => { newCDPSession: (page: FakePage) => Promise<Session> } };

function windowThatSnapshots(chunks: string[], failure?: Error) {
    const detach = vi.fn(() => Promise.resolve());
    const listeners: Listener[] = [];
    const session: Session = {
        detach,
        on: (_, listener) => {
            listeners.push(listener);
        },
        send: () => {
            for (const chunk of chunks) {
                listeners.forEach((listener) => {
                    listener({ chunk });
                });
            }

            return failure === undefined ? Promise.resolve({}) : Promise.reject(failure);
        },
    };
    const page: FakePage = { context: () => ({ newCDPSession: () => Promise.resolve(session) }) };

    return { detach, page };
}

describe('the heap snapshot of a window at rest', () => {
    it('joins the chunks it streams, reads them and lets the session go', async () => {
        const snapshot = snapshotOf(FUNCTION_OF_A_SCRIPT);
        const text = JSON.stringify(snapshot);
        const { detach, page } = windowThatSnapshots([
            text.slice(0, 40),
            text.slice(40, 90),
            text.slice(90),
        ]);

        await expect(heapRetainers(page)).resolves.toEqual(retainersOf(snapshot));
        expect(detach).toHaveBeenCalledOnce();
    });

    it('lets the session go when the snapshot fails, and says why', async () => {
        const { detach, page } = windowThatSnapshots([], new Error('the window went away'));

        await expect(heapRetainers(page)).rejects.toThrow('the window went away');
        expect(detach).toHaveBeenCalledOnce();
    });
});
