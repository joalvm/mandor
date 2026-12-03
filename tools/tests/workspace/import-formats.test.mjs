import { describe, expect, it } from 'vitest';

import { ASYNC_FORMATS, ASYNC_KEEPS } from '../../../apps/async/src/main/formats.ts';
import { APP_IMPORTS } from '../../../apps/cli/src/import/app-imports.ts';
import { SYNC_FORMATS, SYNC_KEEPS } from '../../../apps/sync/src/main/formats.ts';

/** A format as an import tells it apart: by its id, and by what it may cover. */
function shapeOf(formats) {
    return formats.map(({ id, scopes }) => ({ id, scopes }));
}

/**
 * The CLI cannot import an app, and an app cannot import the CLI: each lists what it imports. A
 * document the window takes and `mandor import` refuses, or keeps otherwise, is this drifting.
 */
describe('the imports of the CLI', () => {
    it.each([
        ['request', SYNC_FORMATS, SYNC_KEEPS],
        ['realtime', ASYNC_FORMATS, ASYNC_KEEPS],
    ])(
        'reads for %s what its app reads, in its order, and keeps what it keeps',
        (app, formats, keeps) => {
            const cli = APP_IMPORTS[app];

            expect(shapeOf(cli.formats)).toEqual(shapeOf(formats));
            expect({ stores: cli.stores, folderSettings: cli.folderSettings }).toEqual(keeps);
        },
    );
});
