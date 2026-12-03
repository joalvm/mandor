import type { InteropFormat } from '@mandor/interop-core';
import {
    asyncapiFormat,
    brunoFormat,
    harFormat,
    insomniaFormat,
    mandorFormatFor,
    openapiFormat,
    postmanFormat,
} from '@mandor/interop-formats';
import type { ImportKeeps } from '@mandor/store-fs';

import type { AppName } from '../repos/app-names.js';

/** What an import into a workspace of one app reads, and what it keeps of what it reads. */
export type AppImport = ImportKeeps & { formats: readonly InteropFormat[] };

/**
 * Each app as its main lists it: the formats in the order it asks them, and what it keeps.
 * The workspace decides the app, and the app what an import may bring: the same document reads
 * the same here and in the window. A test of the repo holds the two lists together.
 */
export const APP_IMPORTS: Record<AppName, AppImport> = {
    request: {
        formats: [
            openapiFormat,
            postmanFormat,
            insomniaFormat,
            brunoFormat,
            harFormat,
            mandorFormatFor('sync'),
        ],
        stores: ['request'],
        folderSettings: ['description', 'variables', 'auth', 'headers'],
    },
    realtime: {
        formats: [
            asyncapiFormat,
            { ...insomniaFormat, scopes: ['workspace'] },
            { ...brunoFormat, scopes: ['workspace'] },
            mandorFormatFor('async'),
        ],
        stores: ['message', 'connection'],
        folderSettings: ['description', 'variables'],
    },
};
