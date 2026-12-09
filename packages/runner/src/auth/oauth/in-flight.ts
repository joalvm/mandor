import { AuthTokenError } from '../auth-token-error.js';
import type { StoredToken } from './stored-token.js';

/** A flow running, and the signal of the caller that started it. */
type Flow = { token: Promise<StoredToken>; signal: AbortSignal | undefined };

const running = new Map<string, Flow>();

function started(
    key: string,
    signal: AbortSignal | undefined,
    start: () => Promise<StoredToken>,
): Promise<StoredToken> {
    const token = start().finally(() => {
        running.delete(key);
    });

    running.set(key, { token, signal });

    return token;
}

/** Waits for a flow another caller started, as long as the signal of this one lets it. */
function joined(
    token: Promise<StoredToken>,
    signal: AbortSignal | undefined,
): Promise<StoredToken> {
    if (signal === undefined) {
        return token;
    }

    return new Promise((resolve, reject) => {
        function cut(): void {
            reject(new AuthTokenError('auth-cancelled', 'the request was aborted'));
        }

        signal.addEventListener('abort', cut, { once: true });

        if (signal.aborted) {
            cut();
        }

        void token.then(resolve, reject).finally(() => {
            signal.removeEventListener('abort', cut);
        });
    });
}

/**
 * One flow per key at a time: a caller that arrives while the same flow runs waits for it and
 * gets its answer, instead of opening a second browser for the same person. It waits only as long
 * as its own signal lets it; and a flow cut short because the caller that started it stopped is
 * no answer for it, so it starts its own. Any other end of the flow, a refusal of the person
 * included, is the answer of everyone who waited.
 */
export async function inFlight(
    key: string,
    signal: AbortSignal | undefined,
    start: () => Promise<StoredToken>,
): Promise<StoredToken> {
    const existing = running.get(key);

    if (existing === undefined) {
        return started(key, signal, start);
    }

    try {
        return await joined(existing.token, signal);
    } catch (error) {
        if (existing.signal?.aborted === true && signal?.aborted !== true) {
            return inFlight(key, signal, start);
        }

        throw error;
    }
}
