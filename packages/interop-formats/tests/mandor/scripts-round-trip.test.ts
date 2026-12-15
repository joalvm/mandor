import { workspaceOutline, type WorkspaceData } from '@mandor/interop-core';
import type { CollectionItem, Connection, WorkspaceKind } from '@mandor/schema';
import { describe, expect, it } from 'vitest';

import { mandorCodecFor } from '../../src/mandor/mandor-codec.js';
import { asyncapiFormat } from '../../src/asyncapi/asyncapi-format.js';
import { ASYNC_WORKSPACE, SYNC_WORKSPACE } from './support/sample-workspace.js';

const SOURCE = "// \u202E oculto\nmandor.variables.set('a', 1);\n\nif (ok) {\n    go();\n}\n";

function script(name: string) {
    return { onBeforeRequest: { source: `${name}()`, enabled: false } };
}

const CONNECTION: Connection = {
    id: 'pedidos',
    name: 'Pedidos',
    transport: 'websocket',
    url: 'wss://api.test/ws',
    headers: [],
    environmentId: null,
    scripts: { onMessage: { source: SOURCE } },
};

/** The folder of a collection that holds one level of scripts, with the items it is given. */
function withScripts(items: readonly CollectionItem[]): WorkspaceData['collections'] {
    return [
        {
            name: 'Pedidos',
            settings: { variables: [], headers: [], scripts: script('collection') },
            folders: [
                {
                    name: 'Admin',
                    settings: { variables: [], headers: [], scripts: script('folder') },
                    folders: [],
                    items,
                },
            ],
            items: [],
        },
    ];
}

const REQUEST_WITH_SCRIPTS: CollectionItem = {
    kind: 'request',
    name: 'borra',
    tags: [],
    body: { method: 'GET', url: '/x', scripts: script('request') },
};

/** Each app keeps scripts where it has something to run them on: Request on its items, Realtime on its connections. */
const WORKSPACES: Record<WorkspaceKind, WorkspaceData> = {
    sync: { ...SYNC_WORKSPACE, collections: withScripts([REQUEST_WITH_SCRIPTS]) },
    async: { ...ASYNC_WORKSPACE, connections: [CONNECTION], collections: withScripts([]) },
};

/** What each app has below its collection that carries scripts of its own, and what it holds. */
const SCRIPTED: Record<WorkspaceKind, { place: 'item' | 'connection'; scripts: unknown }> = {
    sync: { place: 'item', scripts: script('request') },
    async: { place: 'connection', scripts: { onMessage: { source: SOURCE } } },
};

const APPS: readonly WorkspaceKind[] = ['sync', 'async'];

async function roundTrip(app: WorkspaceKind) {
    const codec = mandorCodecFor(app);
    const files = codec.documentsOf(WORKSPACES[app]).map((file) => ({
        path: file.path,
        text: codec.textOf(file.document),
    }));
    const text = files[0]?.text ?? '';
    const { resources } = await codec.read(files, 'workspace');

    return { text, resources };
}

describe.each(APPS)('the own scripts in a bundle of Mandor of the app %s', (app) => {
    it('leave in the file at every level, with their text and their switch', async () => {
        const { text } = await roundTrip(app);

        expect(text.match(/\bscripts:/gu)?.length).toBeGreaterThanOrEqual(3);
        expect(text).toContain('collection()');
        expect(text).toContain('folder()');
        expect(text).toContain('enabled: false');
        expect(text.includes('request()')).toBe(app === 'sync');
    });

    it('come back to the same place as they were, never as an imported script', async () => {
        const { resources } = await roundTrip(app);
        const collection = resources.find(({ place }) => place === 'collection');
        const folder = resources.find(({ place }) => place === 'folder');
        const scripted = resources.find(({ place }) => place === SCRIPTED[app].place);

        expect(collection?.fields['scripts']).toEqual(script('collection'));
        expect(folder?.fields['scripts']).toEqual(script('folder'));
        expect(scripted?.fields['scripts']).toEqual(SCRIPTED[app].scripts);
        expect(JSON.stringify(resources)).not.toContain('importedScripts');
    });

    it('are never said to be lost by Mandor, and are by a format with no script', () => {
        const kept = workspaceOutline(
            WORKSPACES[app],
            {},
            {
                collection: {},
                folder: {},
            },
        );
        const lost = workspaceOutline(WORKSPACES[app], {}, asyncapiFormat.unkept);

        expect(JSON.stringify(kept)).not.toContain('scriptsNotCarried');
        expect(JSON.stringify(lost)).toContain('scriptsNotCarried');
    });
});
