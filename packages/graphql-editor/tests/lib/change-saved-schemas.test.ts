import { failure, success } from '@mandor/ipc';
import { describe, expect, it, vi } from 'vitest';

import { changeSavedSchemas } from '../../src/lib/change-saved-schemas.js';
import {
    savedSchemasRevision,
    subscribeSavedSchemas,
} from '../../src/lib/saved-schemas-revision.js';

/** Waits until the change has landed, the way a window sees it: its revision moved or a failure was told. */
function landed(): Promise<void> {
    return new Promise((resolve) => {
        const drop = subscribeSavedSchemas(() => {
            drop();
            resolve();
        });
    });
}

describe('a change to the schemas of a workspace', () => {
    it('has every request read its schema again and hands on what the change gave', async () => {
        const then = vi.fn();
        const fail = vi.fn();
        const before = savedSchemasRevision();
        const done = landed();

        changeSavedSchemas(Promise.resolve(success({ id: 'orders', name: 'Orders' })), fail, then);
        await done;

        expect(savedSchemasRevision()).toBe(before + 1);
        expect(then).toHaveBeenCalledWith({ id: 'orders', name: 'Orders' });
        expect(fail).not.toHaveBeenCalled();
    });

    it('tells a failure by its code and leaves the schemas as they were read', async () => {
        const before = savedSchemasRevision();
        const told = new Promise((resolve) => {
            changeSavedSchemas(
                Promise.resolve(failure('graphql-schema-missing', 'gone')),
                resolve,
                vi.fn(),
            );
        });

        expect(await told).toBe('graphql-schema-missing');
        expect(savedSchemasRevision()).toBe(before);
    });
});
