import { failure, type ErrorCode, type Result } from '@mandor/ipc';
import type { GraphqlSchemaCache } from '@mandor/schema';
import { fireAndForget } from '@mandor/shell';
import { useEffect, useEffectEvent, useRef, useState } from 'react';

import type { GraphqlSchemaAsk, GraphqlSchemaFacts } from '../lib/graphql-schema-view.js';

/** What a server said of its schema. */
type IntrospectedFacts = GraphqlSchemaFacts & { source: 'introspection' };

/** What was learned of the schema, with the server it was learned for. */
type PlacedFacts = IntrospectedFacts & { place: string };

type IntrospectedSchemaOptions = {
    /** Off for what reads a schema of the workspace instead: nothing is read and nothing asked. */
    asking: boolean;
    /** Asks the server for its schema, the way the app asks. */
    introspect: () => Promise<Result<GraphqlSchemaCache>>;
    /**
     * The server on screen, said in a key that changes whenever what is read or asked changes: the
     * url, the environment, the query. `null` when there is no server to read from yet.
     */
    place: string | null;
    /** The schema kept for that server, or `null` when none was ever fetched. */
    read: () => Promise<Result<GraphqlSchemaCache | null>>;
};

/** Nothing kept and nothing asked: a server that was never looked at. */
const NO_FACTS: IntrospectedFacts = {
    cache: null,
    error: null,
    loading: false,
    source: 'introspection',
    version: 'none',
};

/** The schema kept for the server on screen is being read: nothing is known of it yet. */
const READING: IntrospectedFacts = { ...NO_FACTS, loading: true, version: 'reading' };

/**
 * What is known of the schema of the server on screen. What was learned for another server is
 * never shown; while the one kept for this server is read, it is being read, so whoever waits on
 * the first answer does not take "nothing yet" for "nothing kept".
 */
function factsAt(learned: PlacedFacts | null, place: string | null): IntrospectedFacts {
    if (place === null) {
        return NO_FACTS;
    }

    return learned?.place === place ? learned : READING;
}

/**
 * The version of what a server said: the server it was said for and the hour of the answer. Two
 * requests at the same server share the schema built from it.
 */
function versionOf(place: string, cache: GraphqlSchemaCache | null): string {
    return `introspection:${place}@${cache?.fetchedAt ?? 'none'}`;
}

/** The schema the server answers with, or the code of why it gave none. */
function introspected(
    introspect: () => Promise<Result<GraphqlSchemaCache>>,
): Promise<GraphqlSchemaCache | ErrorCode> {
    return introspect()
        .catch(() => failure('unknown', 'The schema could not be asked for'))
        .then((result) => (result.ok ? result.value : result.error.code));
}

/** A failed ask leaves the schema that was kept; a schema answered replaces it. */
function answered(
    facts: IntrospectedFacts,
    answer: GraphqlSchemaCache | ErrorCode,
): IntrospectedFacts {
    if (typeof answer === 'string') {
        return { ...facts, error: answer, loading: false };
    }

    return { ...NO_FACTS, cache: answer };
}

/**
 * The schema the server of a GraphQL request or connection answers with: the one kept for the
 * server it points at, read when it is first looked at and again whenever that server changes.
 * Asking the server is manual, never a side effect of opening or typing. What was learned for
 * another server is never shown, and a later answer to an earlier ask is dropped. How the schema
 * is read and asked for is of each app: the request goes out over HTTP, the connection over its
 * socket.
 */
export function useIntrospectedSchema({
    asking,
    introspect,
    place,
    read,
}: IntrospectedSchemaOptions): GraphqlSchemaAsk & { facts: IntrospectedFacts } {
    const [learned, setLearned] = useState<PlacedFacts | null>(null);
    /** Which ask is the current one: a later answer to an earlier one is dropped. */
    const turn = useRef(0);
    // Off, nothing is asked of any server: what was learned for it is not shown either.
    const at = asking ? place : null;
    const facts = factsAt(learned, at);
    // The schema kept is read for what is on screen; a key typed in it is no reason to read.
    const readKept = useEffectEvent(read);

    useEffect(() => {
        const mine = ++turn.current;

        if (!asking || place === null) {
            return;
        }

        fireAndForget(
            readKept()
                // A kept schema that cannot be read is no schema: the server can still be asked.
                .catch(() => failure('unknown', 'The kept schema could not be read'))
                .then((result) => {
                    const cache = result.ok ? result.value : null;

                    if (turn.current === mine) {
                        setLearned({ ...NO_FACTS, cache, place, version: versionOf(place, cache) });
                    }
                }),
        );
    }, [asking, place]);

    function refresh(): void {
        if (place === null) {
            return;
        }

        const mine = ++turn.current;

        setLearned({ ...facts, error: null, loading: true, place });
        fireAndForget(
            introspected(introspect).then((answer) => {
                if (turn.current === mine) {
                    setLearned((now) => {
                        const next = answered(now ?? NO_FACTS, answer);

                        return { ...next, place, version: versionOf(place, next.cache) };
                    });
                }
            }),
        );
    }

    return { facts, refresh };
}
