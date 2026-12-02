import { SyncSendError } from './sync-send-error.js';
import type { SyncSendReason } from './sync-send-reason.js';

/**
 * Why a send ended without a response, or `undefined` when the error is not one of the send. Who
 * is handed the transport asks this instead of checking the class, which it never imports.
 */
export function sendReasonOf(error: unknown): SyncSendReason | undefined {
    return error instanceof SyncSendError ? error.reason : undefined;
}
