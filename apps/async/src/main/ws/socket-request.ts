import { activeRepo } from '@mandor/host';
import { failure, success, type Result } from '@mandor/ipc';
import type { EnvironmentPlace, ReadSecretValue } from '@mandor/runner';

/** What a contract schema answers: the request it read, or why it is not one. */
type Parsed<T> = { success: true; data: T } | { success: false; error: { message: string } };

/** A request a window made of a socket, read against its contract and placed in the open repo. */
export type SocketRequest<T> = { data: T; place: EnvironmentPlace };

/**
 * The start of every socket channel that resolves text: the request is read against its contract
 * at the border, and the repo it resolves against is the one that is open. A request that is not
 * the contract's, or that arrives with no repo open, is refused before anything else happens.
 */
export function socketRequestOf<T>(
    schema: { safeParse: (raw: unknown) => Parsed<T> },
    raw: unknown,
    readSecret: ReadSecretValue,
): Result<SocketRequest<T>> {
    const request = schema.safeParse(raw);

    if (!request.success) {
        return failure('bad-request', request.error.message);
    }

    const repo = activeRepo();

    if (!repo.ok) {
        return repo;
    }

    return success({
        data: request.data,
        place: { root: repo.value.root, repo: repo.value.id, readSecret },
    });
}
