import { schemaOf } from './schema-of.js';

/** What a server answers to a query: its data, and the errors it found along the way. */
export type GraphqlAnswer = { data?: unknown; errors?: unknown };

export type SchemaFound = { ok: true; data: unknown } | { ok: false; message: string };

/** The message of the first error of a GraphQL answer, when it names one. */
export function firstErrorMessage(errors: unknown): string | undefined {
    const first: unknown = Array.isArray(errors) ? errors[0] : undefined;

    if (typeof first !== 'object' || first === null || !('message' in first)) {
        return undefined;
    }

    return typeof first.message === 'string' ? first.message : undefined;
}

/**
 * The data of an answer to the introspection query, or why it holds no schema: what the server
 * said was wrong, or what is wrong with what it sent. `from` says where the answer came over,
 * `HTTP 200` or the like, for the message of an answer with no data; a socket has none to say.
 */
export function schemaOfAnswer(answer: GraphqlAnswer, from?: string): SchemaFound {
    const { data } = answer;
    const built = schemaOf(data);

    if (built.ok) {
        return { ok: true, data };
    }

    if (data === undefined || data === null) {
        const where = from === undefined ? '' : ` (${from})`;

        return {
            ok: false,
            message: firstErrorMessage(answer.errors) ?? `The answer has no data${where}`,
        };
    }

    return { ok: false, message: built.message };
}
