import { CloseCode } from 'graphql-ws/client';

/** The closes the protocol gives its own meaning that a retry cannot mend: the client was refused or got it wrong. */
const FATAL_CODES: ReadonlySet<number> = new Set([
    CloseCode.InternalServerError,
    CloseCode.InternalClientError,
    CloseCode.BadRequest,
    CloseCode.BadResponse,
    CloseCode.Unauthorized,
    CloseCode.SubprotocolNotAcceptable,
    CloseCode.SubscriberAlreadyExists,
    CloseCode.TooManyInitialisationRequests,
]);

/** The standard closes that only say the server went away, or that nothing was said. */
const GOING_AWAY: ReadonlySet<number> = new Set([1000, 1001, 1005, 1006, 1012, 1013, 1014]);

const STANDARD_FIRST = 1000;
const STANDARD_LAST = 1999;

/**
 * Whether a close ends the tries to come back, by the rule `graphql-ws` applies: the codes of the
 * protocol that mean a refusal or a mistake, and every standard close that does not say the
 * server went away. Forbidden and the timeouts are not fatal: the next try can be let in or
 * answered in time.
 */
export function isFatalGraphqlClose(code: number): boolean {
    if (FATAL_CODES.has(code)) {
        return true;
    }

    return code >= STANDARD_FIRST && code <= STANDARD_LAST && !GOING_AWAY.has(code);
}
