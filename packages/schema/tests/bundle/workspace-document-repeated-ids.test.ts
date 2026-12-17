import { describe, expect, it } from 'vitest';

import { workspaceDocumentSchema } from '../../src/bundle/workspace-document-schema.js';

const WORKSPACE = { mandor: 'workspace', formatVersion: 1, workspace: { name: 'Tienda' } } as const;

const SYNC = { ...WORKSPACE, app: 'sync' } as const;

const ASYNC = { ...WORKSPACE, app: 'async' } as const;

const CONNECTION = {
    id: 'chat',
    name: 'Chat',
    transport: 'websocket',
    url: 'wss://example.com/socket',
    headers: [],
    environmentId: null,
};

const REPEATED = {
    environments: [
        { id: 'staging', name: 'Staging', variables: [] },
        { id: 'staging', name: 'Again', variables: [] },
    ],
    graphqlSchemas: [
        { id: 'shop', name: 'Shop', sdl: 'type Query { a: Int }' },
        { id: 'shop', name: 'Shop again', sdl: 'type Query { b: Int }' },
    ],
    docs: [
        { name: 'Notes.md', text: '# One' },
        { name: 'notes.md', text: '# Two' },
    ],
};

/** The paths of everything the schema refuses in `input`, in the order it found them. */
function problemPaths(input: unknown): string[] {
    const read = workspaceDocumentSchema.safeParse(input);

    return read.success ? [] : read.error.issues.map((issue) => issue.path.join('.'));
}

describe('workspaceDocumentSchema, ids that name a file', () => {
    it.each([
        ['Request', SYNC],
        ['Realtime', ASYNC],
    ] as const)(
        'refuses two entries of one id or doc name in a file of %s, whatever the case',
        (_app, base) => {
            expect(problemPaths({ ...base, ...REPEATED })).toEqual([
                'environments.1.id',
                'graphqlSchemas.1.id',
                'docs.1.name',
            ]);
        },
    );

    it('says which id is used twice, at the file the person has to fix', () => {
        const read = workspaceDocumentSchema.safeParse({ ...SYNC, ...REPEATED });

        expect(read.error?.issues.map(({ message }) => message)).toEqual([
            '"staging" is used by two environments',
            '"shop" is used by two graphqlSchemas',
            '"notes.md" is used by two docs',
        ]);
    });

    it('refuses two connections of Realtime with one id, at the second', () => {
        const twice = [CONNECTION, { ...CONNECTION, name: 'Other chat' }];

        expect(problemPaths({ ...ASYNC, connections: twice })).toEqual(['connections.1.id']);
    });

    it('does not look at the connections of a file of Request: it has none', () => {
        const twice = [CONNECTION, CONNECTION];

        expect(workspaceDocumentSchema.safeParse({ ...SYNC, connections: twice }).success).toBe(
            true,
        );
    });

    it('reads a file whose ids are all different, and one that lists none', () => {
        const distinct = {
            environments: [
                { id: 'staging', name: 'Staging', variables: [] },
                { id: 'prod', name: 'Prod', variables: [] },
            ],
            docs: [
                { name: 'Notes.md', text: '# One' },
                { name: 'Other.md', text: '# Two' },
            ],
        };

        expect(problemPaths({ ...SYNC, ...distinct })).toEqual([]);
        expect(problemPaths(SYNC)).toEqual([]);
    });
});
