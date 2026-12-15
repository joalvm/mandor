import { describe, expect, it } from 'vitest';

import { bundleItemBody } from '../../../src/mandor/import/bundle-item-body.js';

describe('the body of an item as the import takes it', () => {
    it('leaves a body with nothing kept apart as it is', () => {
        const body = { url: 'u', scripts: { onBeforeRequest: { source: 'a' } } };

        expect(bundleItemBody(body)).toBe(body);
    });

    it('joins the scripts an older bundle kept apart behind the own ones', () => {
        const body = {
            url: 'u',
            scripts: { onBeforeRequest: { source: 'own' } },
            importedScripts: [{ event: 'onBeforeRequest', source: 'theirs' }],
        };

        expect(bundleItemBody(body)).toEqual({
            url: 'u',
            scripts: { onBeforeRequest: { source: 'own\n\ntheirs' } },
        });
    });

    it('lets an own list it cannot read give way to what it joins', () => {
        expect(bundleItemBody({ url: 'u', scripts: 5, importedScripts: [] })).toEqual({ url: 'u' });
    });
});
