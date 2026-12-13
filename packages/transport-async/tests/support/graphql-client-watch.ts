import type { SentFrame } from '../../src/client/async-client.js';
import { GraphqlClient, type GraphqlClientOptions } from '../../src/graphql/graphql-client.js';
import type { WsClientState } from '../../src/client/ws-client-state.js';
import type { WsMessage } from '../../src/client/ws-message.js';

export type GraphqlClientWatch = {
    client: GraphqlClient;
    states: WsClientState[];
    /** What the client read, frame by frame. */
    messages: WsMessage[];
    /** What the client wrote on its own account. */
    sent: SentFrame[];
    errors: Error[];
    closes: { code: number; reason: string }[];
};

/**
 * Wires the callbacks so the test awaits events instead of polling the clock. `whenSent` runs
 * as each frame leaves, for a test that must act between a frame and its answer.
 */
export function watchGraphqlClient(
    url: string,
    options: GraphqlClientOptions = {},
    whenSent?: (client: GraphqlClient) => void,
): GraphqlClientWatch {
    const states: WsClientState[] = [];
    const messages: WsMessage[] = [];
    const sent: SentFrame[] = [];
    const errors: Error[] = [];
    const closes: { code: number; reason: string }[] = [];
    const client: GraphqlClient = new GraphqlClient(
        url,
        {
            onState: (state) => {
                states.push(state);
            },
            onMessage: (message) => {
                messages.push(message);
            },
            onClose: (code, reason) => {
                closes.push({ code, reason });
            },
            onError: (error) => {
                errors.push(error);
            },
            onSent: (frame) => {
                sent.push(frame);
                whenSent?.(client);
            },
        },
        options,
    );

    return { client, states, messages, sent, errors, closes };
}
