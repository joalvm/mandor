import { mkdtemp, rm, stat, utimes } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
    fingerprintOf,
    type ImportPlan,
    type ImportResource,
    websocketConnectionOf,
} from '@mandor/interop-core';
import type { Connection } from '@mandor/schema';

import {
    applyImportPlan,
    buildImportPlan,
    connectionFile,
    createWorkspace,
    listConnections,
    updateConnection,
    writeRepoTree,
} from '../../src/index.js';

let root: string;

beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'mandor-connection-unchanged-'));

    await writeRepoTree(root, 'Demo');
    await createWorkspace(root, { id: 'pasarela', name: 'Pasarela', kind: 'async' });
});

afterEach(async () => {
    await rm(root, { recursive: true, force: true });
});

const ASK = {
    stores: ['message', 'connection'],
    folderSettings: ['description', 'variables'],
    scope: 'workspace',
    workspaceId: 'pasarela',
    held: new Map(),
} as const;

const AS_OF_AN_ASYNCAPI = { kind: 'asyncapi', sourceId: 'pasarela@1' } as const;
const AS_OF_A_WORKSPACE = { kind: 'mandor', sourceId: 'pasarela-file' } as const;

/** What the mappers of both documents hash of a connection: its name, address, transport and headers. */
function ownedOf(fields: Record<string, unknown>): string {
    const { name, url, transport, headers } = fields;

    return fingerprintOf({ name, url, transport, headers });
}

function connection(
    origin: ImportResource['origin'],
    fields: Record<string, unknown>,
): ImportResource {
    return {
        place: 'connection',
        itemKind: null,
        route: 'produccion',
        name: 'produccion',
        fields,
        origin: { ...origin, fingerprint: ownedOf(fields) },
        degradations: [],
    };
}

/** A server of an AsyncAPI document: the four parts the mapper names, and what rides along unread. */
function server(url = 'wss://pasarela.example/v1'): ImportResource {
    return connection(AS_OF_AN_ASYNCAPI, {
        name: 'produccion',
        url,
        transport: 'websocket',
        headers: [],
        bindings: { ws: { query: { token: '{{token}}' } } },
    });
}

/** A connection of a workspace file of Mandor: everything the connection has, its claim aside. */
function carried(change: Record<string, unknown> = {}): ImportResource {
    return connection(AS_OF_A_WORKSPACE, {
        name: 'produccion',
        url: 'https://pasarela.example/v1',
        transport: 'socketio',
        headers: [{ key: 'X-Token', value: '{{token}}', enabled: true }],
        params: [{ key: 'sala', value: '1', enabled: true }],
        description: 'Canal de pedidos.',
        auth: { type: 'bearer', token: '{{token}}' },
        socketio: { namespace: '/pedidos' },
        retry: { attempts: 3 },
        autoConnect: true,
        scripts: { onConnect: { source: 'log(1)' } },
        environmentId: null,
        ...change,
    });
}

/**
 * A WebSocket request of a Bruno or Insomnia collection, as its mapper makes it: with the query,
 * notes, auth and subprotocols the workspace keeps beside the four parts it hashes into the claim.
 */
function request(): ImportResource {
    return websocketConnectionOf(
        {
            name: 'produccion',
            url: 'wss://pasarela.example/v1',
            description: 'Canal de pedidos.',
            headers: [
                { key: 'X-Token', value: '{{token}}', enabled: true },
                { key: 'Sec-WebSocket-Protocol', value: 'v1.pedidos', enabled: true },
            ],
            query: [{ key: 'sala', value: '1', enabled: true }],
            auth: { type: 'bearer', token: '{{token}}' },
            degradations: [],
        },
        { kind: 'insomnia', sourceId: 'wrk_1', route: 'produccion' },
    );
}

async function planOf(resource: ImportResource): Promise<ImportPlan> {
    return (await buildImportPlan(root, { name: 'Pasarela', resources: [resource] }, ASK)).plan;
}

async function importOf(resource: ImportResource): Promise<void> {
    await applyImportPlan(root, 'pasarela', await planOf(resource));
}

const LONG_AGO = new Date('2001-01-01T00:00:00Z');

/** Dates the file of the connection long ago, as the answer of whether an apply wrote it again. */
async function datedLongAgo(): Promise<void> {
    const file = connectionFile(root, 'pasarela', 'produccion');

    await utimes(file, LONG_AGO, LONG_AGO);
}

async function wasWritten(): Promise<boolean> {
    const { mtimeMs } = await stat(connectionFile(root, 'pasarela', 'produccion'));

    return mtimeMs !== LONG_AGO.getTime();
}

async function connectionHeld() {
    const { connections } = await listConnections(root, 'pasarela');

    return connections[0];
}

describe.each([
    ['a server of an AsyncAPI document', server],
    ['a connection of a workspace file of Mandor', carried],
    ['a WebSocket request of a Bruno or Insomnia collection', request],
] as const)('importing %s again that the workspace already holds', (_document, resource) => {
    it('plans it as an update that changes nothing', async () => {
        await importOf(resource());

        const [entry] = (await planOf(resource())).entries;

        expect(entry).toMatchObject({
            class: 'update',
            place: 'connection',
            selected: true,
            unchanged: true,
        });
    });

    it('writes nothing of it again, and says it was left as it was', async () => {
        await importOf(resource());

        const again = await planOf(resource());

        await datedLongAgo();

        const applied = await applyImportPlan(root, 'pasarela', again);

        expect(applied).toMatchObject([{ place: 'connection', ok: false, reason: 'unchanged' }]);
        expect(await wasWritten()).toBe(false);
    });
});

describe('importing a connection again after the document or a person changed it', () => {
    it('writes what the document changed even where the mapper hashed the same', async () => {
        await importOf(carried());

        const now = carried({ description: 'Otro canal.', retry: { attempts: 9 } });
        const [entry] = (await planOf(now)).entries;

        await datedLongAgo();
        await importOf(now);

        expect(entry).toMatchObject({ class: 'update', selected: true });
        expect(entry).not.toHaveProperty('unchanged');
        expect(await wasWritten()).toBe(true);
        expect(await connectionHeld()).toMatchObject({
            description: 'Otro canal.',
            retry: { attempts: 9 },
        });
    });

    it('writes the new address of a server the document moved', async () => {
        await importOf(server());

        const [entry] = (await planOf(server('wss://pasarela.example/v2'))).entries;

        expect(entry).toMatchObject({ class: 'update', selected: true });
        expect(entry).not.toHaveProperty('unchanged');
    });

    it('leaves a connection whose address a person edited as an update to read, not as no change', async () => {
        await importOf(server());
        await updateConnection(root, 'pasarela', 'produccion', { url: 'wss://mine.example' });

        const [entry] = (await planOf(server())).entries;

        expect(entry).toMatchObject({ class: 'update', selected: false });
        expect(entry).not.toHaveProperty('unchanged');
    });

    // The hash a mapper keeps says nothing of these: the file is read whole to tell.
    it.each<[string, Partial<Connection>]>([
        ['query', { params: [{ key: 'sala', value: '2', enabled: true }] }],
        ['notes', { description: 'Mis notas.' }],
        ['auth', { auth: { type: 'bearer', token: 'mio' } }],
        ['settings', { socketio: { namespace: '/mio' } }],
        ['scripts', { scripts: { onConnect: { source: 'log(2)' } } }],
        ['environment', { environmentId: 'dev' }],
    ])('writes the document again over a %s a person edited in the file', async (_part, edit) => {
        await importOf(carried());
        await updateConnection(root, 'pasarela', 'produccion', edit);

        const [entry] = (await planOf(carried())).entries;

        await importOf(carried());

        expect(entry).toMatchObject({ class: 'update', selected: true });
        expect(entry).not.toHaveProperty('unchanged');
        expect(await connectionHeld()).toMatchObject({
            params: [{ key: 'sala', value: '1', enabled: true }],
            description: 'Canal de pedidos.',
            socketio: { namespace: '/pedidos' },
            environmentId: null,
        });
    });

    // An update is a patch: the part a document does not say stays as the person left it. It is
    // still counted as an update, because nothing says the file would be what it is without it.
    it.each<[string, Partial<Connection>]>([
        ['notes', { description: 'Mis notas.' }],
        ['environment', { environmentId: 'dev' }],
        ['query', { params: [{ key: 'a', value: '1', enabled: true }] }],
    ])('counts as an update, and keeps, a %s the document does not say', async (_part, edit) => {
        await importOf(server());
        await updateConnection(root, 'pasarela', 'produccion', edit);

        const [entry] = (await planOf(server())).entries;

        await importOf(server());

        expect(entry).toMatchObject({ class: 'update', selected: true });
        expect(entry).not.toHaveProperty('unchanged');
        expect(await connectionHeld()).toMatchObject(edit);
    });
});
