import { describe, expect, it } from 'vitest';

import { sendReasonOf } from '../../src/send/send-reason-of.js';
import { SyncSendError } from '../../src/send/sync-send-error.js';

describe('the reason of a failed send', () => {
    it('reads the reason a send error carries', () => {
        expect(sendReasonOf(new SyncSendError('timeout-connect'))).toBe('timeout-connect');
    });

    /** Any other error is not the transport's to name: its caller decides what it means. */
    it('names no reason for an error the send did not raise', () => {
        expect(sendReasonOf(new Error('refused'))).toBeUndefined();
        expect(sendReasonOf('aborted')).toBeUndefined();
    });
});
