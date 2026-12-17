import type { InteropCodec, InteropRead, WorkspaceData } from '@mandor/interop-core';

/** The body of the QUERY request the formats carry: the filter a QUERY sends as a POST would. */
export const QUERY_BODY = '{"text":"gatos"}';

/** A workspace with one QUERY request and its JSON body, ready for a codec to write. */
function queryWorkspace(): WorkspaceData {
    const body = {
        method: 'QUERY',
        url: 'https://h.test/search',
        body: { type: 'json', content: QUERY_BODY },
    };

    return {
        name: 'Tienda',
        connections: [],
        environments: [],
        globals: [],
        docs: [],
        collections: [
            {
                name: 'Tienda',
                settings: { variables: [], headers: [] },
                folders: [],
                items: [{ kind: 'request', name: 'buscar', tags: [], body }],
            },
        ],
    };
}

/** What the request of an import says of itself: its method, its URL and its body. */
export function requestOf(read: InteropRead): Record<string, unknown> | undefined {
    const item = read.resources.find((resource) => resource.place === 'item');
    const { method, url, body } = item?.fields ?? {};

    return item === undefined ? undefined : { method, url, body };
}

/** The QUERY request written by a codec and read back by it: what it kept on the way. */
export async function queryAfter(
    codec: InteropCodec,
): Promise<Record<string, unknown> | undefined> {
    const files = codec
        .documentsOf(queryWorkspace())
        .map((file) => ({ path: file.path, text: codec.textOf(file.document) }));

    return requestOf(await codec.read(files, 'workspace'));
}
