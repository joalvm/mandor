import { describe, expect, it, vi } from 'vitest';

import {
    bumpSavedSchemas,
    savedSchemasRevision,
    subscribeSavedSchemas,
} from '../../src/lib/saved-schemas-revision.js';

describe('the revision of the schemas of a workspace', () => {
    it('moves on and tells every listener when the window changes a schema', () => {
        const listener = vi.fn();
        const before = savedSchemasRevision();
        const drop = subscribeSavedSchemas(listener);

        bumpSavedSchemas();
        drop();

        expect(savedSchemasRevision()).toBe(before + 1);
        expect(listener).toHaveBeenCalledOnce();
    });

    it('no longer tells a listener that was dropped', () => {
        const listener = vi.fn();

        subscribeSavedSchemas(listener)();
        bumpSavedSchemas();

        expect(listener).not.toHaveBeenCalled();
    });
});
