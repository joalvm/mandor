import type { IncomingMessage, ServerResponse } from 'node:http';

import { buildSchema, graphql } from 'graphql';

import { bodyOf } from './request-body.js';

/** A type of a large server: hundreds of fields, each with a text in markdown. */
const CATALOG = Array.from(
    { length: 600 },
    (_, index) => `"""Item **${String(index)}** of the catalog.""" item${String(index)}: String`,
).join(' ');

const GRAPHQL_SCHEMA = buildSchema(
    `type Query { user(id: ID!): User } type User { id: ID! name: String } type Subscription { tick: Int } type Catalog { ${CATALOG} }`,
);

/** The user `2` has no name to give: asking for it is what makes an answer of 200 carry an error. */
const GRAPHQL_ROOT = {
    user: ({ id }: { id: string }) => ({
        id,
        name: () => {
            if (id === '2') {
                throw new Error('no name for this user');
            }

            return `user ${id}`;
        },
    }),
};

/** What one POST to the endpoint came with beside its query: the frame the app sent it in. */
export type GraphqlArrival = {
    accept: string | undefined;
    contentType: string | undefined;
    method: string | undefined;
    operationName: string | undefined;
};

/** The endpoint of the small schema: it answers what it is asked and notes the query and its frame. */
export async function serveGraphql(
    request: IncomingMessage,
    response: ServerResponse,
    seen: string[],
    arrivals: GraphqlArrival[],
): Promise<void> {
    const sent = JSON.parse(await bodyOf(request)) as {
        operationName?: string;
        query: string;
        variables?: Record<string, unknown>;
    };

    seen.push(sent.query);
    arrivals.push({
        accept: request.headers.accept,
        contentType: request.headers['content-type'],
        method: request.method,
        operationName: sent.operationName,
    });
    response.setHeader('Content-Type', 'application/json');
    response.end(
        JSON.stringify(
            await graphql({
                operationName: sent.operationName,
                rootValue: GRAPHQL_ROOT,
                schema: GRAPHQL_SCHEMA,
                source: sent.query,
                variableValues: sent.variables,
            }),
        ),
    );
}
