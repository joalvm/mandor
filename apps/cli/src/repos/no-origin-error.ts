import { UsageError } from '../cli/usage-error.js';

/**
 * This machine has no origin yet: Mandor was never opened here. A command has nothing to read,
 * while the server of an agent starts all the same and says so at each call.
 */
export class NoOriginError extends UsageError {
    override name = 'NoOriginError';

    constructor() {
        super('Mandor has no origin on this machine yet. Open Mandor once, or pass --repo <dir>.');
    }
}
