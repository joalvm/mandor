import { activeRepo, checkedRequest, type ToldAt } from '@mandor/host';
import { success, type Result } from '@mandor/ipc';
import type { EnvironmentPlace, ReadSecretValue } from '@mandor/runner';
import type { ZodType } from 'zod';

/** A request a window made of a socket, read against its contract and placed in the open repo. */
export type SocketRequest<T> = { data: T; place: EnvironmentPlace };

/**
 * The start of every socket channel that resolves text: the request is read against its contract
 * at the border, and the repo it resolves against is the one that is open. A request that is not
 * the contract's, or that arrives with no repo open, is refused before anything else happens.
 */
export function socketRequestOf<T>(
    schema: ZodType<T>,
    raw: unknown,
    readSecret: ReadSecretValue,
    told: readonly ToldAt[] = [],
): Result<SocketRequest<T>> {
    const request = checkedRequest(schema, raw, told);

    if (!request.ok) {
        return request;
    }

    const repo = activeRepo();

    if (!repo.ok) {
        return repo;
    }

    return success({
        data: request.value,
        place: { root: repo.value.root, repo: repo.value.id, readSecret },
    });
}
