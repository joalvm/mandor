import type { UnreadableAt } from './unreadable-at.js';

/**
 * A text that does not read as pairs. `incomplete` says the text ended where more could still
 * have made it read: a line of a comment reads on with the next one, a text that is broken does not.
 * `at` says where it stopped, or is nothing when the scanner broke before any token was read.
 */
export class UnreadablePairs extends Error {
    readonly at: UnreadableAt | null;
    readonly incomplete: boolean;

    constructor(incomplete: boolean, at: UnreadableAt | null = null) {
        super('the text does not read as pairs');
        this.name = 'UnreadablePairs';
        this.at = at;
        this.incomplete = incomplete;
    }
}
