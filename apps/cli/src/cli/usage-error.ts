/** A command written in a way the CLI cannot run: it exits 2 and says what to write instead. */
export class UsageError extends Error {
    override name = 'UsageError';
}
