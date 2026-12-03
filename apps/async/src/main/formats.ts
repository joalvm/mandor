import type { StartHostConfig } from '@mandor/host';
import {
    mandorFormatFor,
    asyncapiFormat,
    brunoFormat,
    insomniaFormat,
} from '@mandor/interop-formats';

/**
 * The documents Mandor Realtime reads and writes. Insomnia and Bruno carry WebSocket requests, so
 * they come in as whole workspaces: Realtime keeps the connections and leaves the HTTP requests
 * out, with their reason. Postman has no WebSocket, so it never comes here.
 */
export const ASYNC_FORMATS: StartHostConfig['formats'] = [
    asyncapiFormat,
    { ...insomniaFormat, scopes: ['workspace'] },
    { ...brunoFormat, scopes: ['workspace'] },
    mandorFormatFor('async'),
];

/** What an import keeps here, whatever the format: the CLI keeps the same, and a test says so. */
export const ASYNC_KEEPS = {
    // Events travel through connections: HTTP requests have no place here.
    stores: ['message', 'connection'],
    // A connection sends no request: an auth or a header on a folder would mean nothing here.
    folderSettings: ['description', 'variables'],
} satisfies Pick<StartHostConfig, 'stores' | 'folderSettings'>;
