import { describe, expect, it } from 'vitest';

import { APP_IMPORTS } from '../../../src/import/app-imports.js';

function collectionLabels(app: keyof typeof APP_IMPORTS): string[] {
    return APP_IMPORTS[app].formats
        .filter((format) => format.scopes.includes('collection'))
        .map((format) => format.label);
}

describe('what an import into each app reads and keeps', () => {
    it('reads into Request the documents of HTTP, and keeps only requests', () => {
        expect(collectionLabels('request')).toEqual([
            'OpenAPI',
            'Postman',
            'Insomnia',
            'Bruno',
            'HAR',
        ]);
        expect(APP_IMPORTS.request.stores).toEqual(['request']);
    });

    /** Insomnia and Bruno carry WebSocket requests only inside a whole workspace. */
    it('reads into Realtime AsyncAPI as a collection, and keeps messages and connections', () => {
        expect(collectionLabels('realtime')).toEqual(['AsyncAPI']);
        expect(APP_IMPORTS.realtime.stores).toEqual(['message', 'connection']);
    });
});
