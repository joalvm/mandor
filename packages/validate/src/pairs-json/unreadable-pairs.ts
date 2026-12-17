/**
 * A text that does not read as pairs. `incomplete` says the text ended where more could still
 * have made it read: a line of a comment reads on with the next one, a text that is broken does not.
 */
export class UnreadablePairs extends Error {
    readonly incomplete: boolean;

    constructor(incomplete: boolean) {
        super('the text does not read as pairs');
        this.name = 'UnreadablePairs';
        this.incomplete = incomplete;
    }
}
