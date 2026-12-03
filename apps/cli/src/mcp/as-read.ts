import { ChangedOnDiskError } from '@mandor/store-fs';

/**
 * Runs an edit made from a read. A file saved since —by the app, a person or another agent— is
 * told the way the agent has to act on it: read again, and decide with what is there now.
 */
export async function asRead<T>(id: string, work: () => Promise<T>): Promise<T> {
    try {
        return await work();
    } catch (error) {
        if (error instanceof ChangedOnDiskError) {
            throw new Error(
                `"${id}" is not what you read: it changed since, or it is gone. Read it again for its new hash, and retry.`,
                { cause: error },
            );
        }

        throw error;
    }
}
