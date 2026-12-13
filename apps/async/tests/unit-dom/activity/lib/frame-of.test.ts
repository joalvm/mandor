import { describe, expect, it } from 'vitest';

import { frameOf } from '../../../../src/renderer/activity/lib/frame-of.js';
import {
    faultEntryOf,
    messageEntryOf,
    scriptEntryOf,
    statusEntryOf,
} from '../../support/activity-entries.js';

describe('the frame an entry stands for', () => {
    it('is the record a message carries', () => {
        const entry = messageEntryOf({ graphql: { message: 'next', operationId: 'op-1' } });

        expect(frameOf(entry)).toBe(entry.detail);
    });

    it('is nothing for what crossed no wire as a frame', () => {
        expect(frameOf(faultEntryOf())).toBeUndefined();
        expect(frameOf(scriptEntryOf())).toBeUndefined();
        expect(frameOf(statusEntryOf('connected', 0))).toBeUndefined();
    });
});
