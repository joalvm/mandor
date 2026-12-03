import { NameTakenError } from '../collection/name-taken-error.js';

/**
 * Creates the place an import lands on unless it is there already: on a second import of the same
 * document the name is taken by the place itself, which the write after this one updates. Any
 * other failure is the import's to answer for.
 */
export async function createUnlessTaken(create: () => Promise<unknown>): Promise<void> {
    try {
        await create();
    } catch (error) {
        if (!(error instanceof NameTakenError)) {
            throw error;
        }
    }
}
