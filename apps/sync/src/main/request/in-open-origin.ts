import { activeRepo } from '@mandor/host';
import { failure, type Result, success } from '@mandor/ipc';
import type { EnvironmentPlace, ReadSecretValue } from '@mandor/runner';
import type { ZodType } from 'zod';

/** A request of the window, checked, and the place of the open origin it resolves against. */
export type InOpenOrigin<T> = { input: T; place: EnvironmentPlace };

/**
 * What every door of Request that dials reads first: the request the window sent, checked against
 * its schema, and the open origin, whose environments and kept values it resolves against. The
 * window never names the directory: main takes it from the origin it has open.
 */
export function inOpenOrigin<T>(
    schema: ZodType<T>,
    raw: unknown,
    readSecret: ReadSecretValue,
): Result<InOpenOrigin<T>> {
    const input = schema.safeParse(raw);
    const repo = activeRepo();

    if (!input.success) {
        return failure('bad-request', input.error.message);
    }

    if (!repo.ok) {
        return repo;
    }

    return success({
        input: input.data,
        place: { root: repo.value.root, repo: repo.value.id, readSecret },
    });
}
