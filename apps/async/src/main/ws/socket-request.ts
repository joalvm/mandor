import { activeRepo } from '@mandor/host';
import { failure, success, type ErrorCode, type Result } from '@mandor/ipc';
import type { EnvironmentPlace, ReadSecretValue } from '@mandor/runner';

/** Why a contract schema refused a request: its text, and each place of the request it found at fault. */
type Refusal = { message: string; issues: readonly { path: readonly PropertyKey[] }[] };

/** What a contract schema answers: the request it read, or why it is not one. */
type Parsed<T> = { success: true; data: T } | { success: false; error: Refusal };

/** A request a window made of a socket, read against its contract and placed in the open repo. */
export type SocketRequest<T> = { data: T; place: EnvironmentPlace };

/**
 * A place of the request whose refusal says more than `bad-request`: the code the person is told
 * with when the contract finds that place at fault, because what is wrong there is theirs to fix.
 */
export type ToldAt = { path: readonly PropertyKey[]; code: ErrorCode };

function isAt(path: readonly PropertyKey[], place: readonly PropertyKey[]): boolean {
    return path.length === place.length && path.every((key, index) => key === place[index]);
}

function refusalCode(refusal: Refusal, told: ToldAt | undefined): ErrorCode {
    const atFault =
        told !== undefined && refusal.issues.some((issue) => isAt(issue.path, told.path));

    return atFault ? told.code : 'bad-request';
}

/**
 * The start of every socket channel that resolves text: the request is read against its contract
 * at the border, and the repo it resolves against is the one that is open. A request that is not
 * the contract's, or that arrives with no repo open, is refused before anything else happens.
 */
export function socketRequestOf<T>(
    schema: { safeParse: (raw: unknown) => Parsed<T> },
    raw: unknown,
    readSecret: ReadSecretValue,
    told?: ToldAt,
): Result<SocketRequest<T>> {
    const request = schema.safeParse(raw);

    if (!request.success) {
        return failure(refusalCode(request.error, told), request.error.message);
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
