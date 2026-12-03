/**
 * The file changed since whoever edits it read it: another process saved in between. Nothing is
 * written, because what that process wrote is what the edit never saw and would destroy.
 */
export class ChangedOnDiskError extends Error {
    constructor(readonly path: string) {
        super(`Changed since it was read: ${path}`);
        this.name = 'ChangedOnDiskError';
    }
}
