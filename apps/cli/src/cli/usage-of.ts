import { UsageError } from './usage-error.js';

/**
 * What node reads from the arguments, with its refusal turned into one of usage: an option it
 * does not know or a value it lacks is a command written wrong, which exits 2, not a crash.
 */
export function usageOf<T>(parse: () => T): T {
    try {
        return parse();
    } catch (error) {
        throw new UsageError(error instanceof Error ? error.message : String(error));
    }
}
