import { UnreadablePairs } from './unreadable-pairs.js';

/** What a reading that stopped is: its own error, and for anything else a bug threw, a text that does not read. */
export function unreadableOf(error: unknown): UnreadablePairs {
    return error instanceof UnreadablePairs ? error : new UnreadablePairs(false);
}
