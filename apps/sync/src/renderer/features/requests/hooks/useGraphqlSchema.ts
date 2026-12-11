import { envStore } from '@mandor/env';
// Types only: the editor and the library it carries load with the first GraphQL drawn, not here.
import type { GraphqlSchemaAsk, GraphqlSchemaFacts } from '@mandor/graphql-editor';
import type { ErrorCode, GraphqlIntrospectRequest } from '@mandor/ipc';
import type { GraphqlSchemaCache, SendableItem } from '@mandor/schema';
import { fireAndForget } from '@mandor/shell';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useStore } from 'zustand';

import { syncBridge } from '../../../app/sync-bridge.js';
import { requestPartsOf } from '../lib/request-parts.js';
import { withRequestDefaults } from '../lib/send-input.js';

type Target = { environmentId: string | null; itemPath: string | null; workspaceId: string };

/** What a server said of its schema. */
type IntrospectedFacts = GraphqlSchemaFacts & { source: 'introspection' };

/** What was learned of the schema, with the server it was learned for. */
type PlacedFacts = IntrospectedFacts & { place: string };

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
function factsAt(learned: PlacedFacts | null, place: string, reading: boolean): IntrospectedFacts {
    if (learned?.place === place) {
        return learned;
    }

    if (reading) {
        return READING;
    }

    return NO_FACTS;
}

function inputOf(target: Target, request: SendableItem): GraphqlIntrospectRequest {
    return { ...target, request: withRequestDefaults(request) };
}

/**
 * The version of what a server said: the server it was said for and the hour of the answer. Two
 * requests at the same server share the schema built from it.
 */
function versionOf(place: string, cache: GraphqlSchemaCache | null): string {
    return `introspection:${place}@${cache?.fetchedAt ?? 'none'}`;
}

/** The schema the server answers with, or the code of why it gave none. */
function introspected(input: GraphqlIntrospectRequest): Promise<GraphqlSchemaCache | ErrorCode> {
    return syncBridge.graphql
        .introspect(input)
        .then((result) => (result.ok ? result.value : result.error.code))
        .catch((): ErrorCode => 'unknown');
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
 * The schema the server of a GraphQL request answers with: the one kept for the server it points
 * at, read when it is first looked at and again whenever that server changes: another url,
 * another query, another environment. Asking the server is manual, never a side effect of opening
 * or typing. Off for a request that speaks no GraphQL, or reads a schema of the workspace instead,
 * which then reads and asks nothing. What was learned for another server is never shown.
 */
export function useGraphqlSchema(
    resource: string,
    request: SendableItem,
    asking: boolean,
): GraphqlSchemaAsk & { facts: IntrospectedFacts } {
    const parts = requestPartsOf(resource);
    const workspaceId = parts?.workspaceId;
    // A request saved nowhere has no path in a collection, and it asks and reads all the same.
    const itemPath = parts?.path ?? null;
    const environmentId = useStore(envStore, (state) =>
        workspaceId === undefined ? null : (state.activeEnvironmentIds[workspaceId] ?? null),
    );
    const [learned, setLearned] = useState<PlacedFacts | null>(null);
    /** Which ask is the current one: a later answer to an earlier one is dropped. */
    const turn = useRef(0);
    const place = JSON.stringify([
        asking,
        environmentId,
        itemPath,
        workspaceId,
        request.url,
        request.query,
    ]);
    const target = workspaceId === undefined ? null : { environmentId, itemPath, workspaceId };
    const facts = factsAt(learned, place, asking && target !== null);

    // The schema kept is read for the request on screen; a key typed in it is no reason to read.
    const readKept = useEffectEvent((at: Target) =>
        syncBridge.graphql.readSchema(inputOf(at, request)),
    );

    useEffect(() => {
        const mine = ++turn.current;

        if (!asking || workspaceId === undefined) {
            return;
        }

        fireAndForget(
            readKept({ environmentId, itemPath, workspaceId }).then((result) => {
                // A kept schema that cannot be read is no schema: the server can still be asked.
                const cache = result.ok ? result.value : null;

                if (turn.current === mine) {
                    setLearned({ ...NO_FACTS, cache, place, version: versionOf(place, cache) });
                }
            }),
        );
    }, [asking, environmentId, itemPath, place, workspaceId]);

    function refresh(): void {
        if (target === null) {
            return;
        }

        const mine = ++turn.current;

        setLearned({ ...facts, error: null, loading: true, place });
        fireAndForget(
            introspected(inputOf(target, request)).then((answer) => {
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
