import { activeRepo } from '@mandor/host';
import { failure, requestSendRequestSchema, type Result } from '@mandor/ipc';
import { sendItem, type ReadSecretValue, type SendItemDeps } from '@mandor/runner';
import type { HttpResponse } from '@mandor/schema';

/**
 * What every request that leaves Sync asks of the app, a send or a question: how a kept value is
 * read, how a url reaches the network, the transport of Request and where tokens are kept.
 */
export type SendDeps = Pick<SendItemDeps, 'networkFor' | 'transport' | 'oauth'> & {
    readSecret: ReadSecretValue;
};

/** The sends in flight, by the id the window gave them: how a cancel finds its request. */
export type Inflight = Map<string, AbortController>;

/**
 * Sends the request the window shows and answers its response. The request is resolved in main,
 * against the environment of the open origin, from what the window wrote: the renderer never
 * chooses what gets dialed. The send is runner's; this is the window's door to it.
 */
export async function runSend(
    deps: SendDeps & SendItemDeps,
    inflight: Inflight,
    raw: unknown,
): Promise<Result<HttpResponse>> {
    const input = requestSendRequestSchema.safeParse(raw);
    const repo = activeRepo();

    if (!input.success) {
        return failure('bad-request', input.error.message);
    }

    if (!repo.ok) {
        return repo;
    }

    const controller = new AbortController();
    const place = { root: repo.value.root, repo: repo.value.id, readSecret: deps.readSecret };

    inflight.set(input.data.sendId, controller);

    try {
        return await sendItem(deps, place, input.data, controller.signal);
    } finally {
        inflight.delete(input.data.sendId);
    }
}
