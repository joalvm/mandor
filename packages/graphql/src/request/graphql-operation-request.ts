import { parse as parseJsonc, type ParseError } from 'jsonc-parser';

import { operationsOf } from '../document/operations-of.js';
import { isRecord } from '../is-record.js';
import { GraphqlPayloadError } from './graphql-payload-error.js';
import { chosenOf, sentNameOf } from './operation-to-run.js';

/** What a person wrote of one operation, with every `{{var}}` already filled in. */
export type GraphqlOperationInput = {
    query: string;
    /** Resolved text of the variables; blank means none. Comments and trailing commas allowed. */
    variables: string;
    operationName?: string | undefined;
};

/** What a GraphQL server takes of an operation, whether it travels over HTTP or a socket. */
export type GraphqlOperationRequest = {
    query: string;
    variables: Record<string, unknown> | undefined;
    operationName: string | undefined;
};

/** Whether a subscription may leave: over HTTP it cannot, over a socket it is what the socket is for. */
export type GraphqlOperationLimits = { subscriptions: boolean };

function variablesOf(text: string): Record<string, unknown> | undefined {
    const errors: ParseError[] = [];
    const value: unknown = parseJsonc(text, errors, { allowTrailingComma: true });

    if (text.trim() === '') {
        return undefined;
    }

    if (errors.length > 0 || !isRecord(value)) {
        throw new GraphqlPayloadError('variables', 'The variables are not a JSON object');
    }

    return value;
}

/**
 * The operation a server is asked to run. Throws a `GraphqlPayloadError` for what must not
 * leave the machine: a query that does not parse, variables that are not an object, and a
 * subscription where the limits do not let one go.
 */
export function graphqlOperationRequest(
    input: GraphqlOperationInput,
    limits: GraphqlOperationLimits,
): GraphqlOperationRequest {
    const { query, variables } = input;
    const parsed = operationsOf(query);

    if (!parsed.ok) {
        throw new GraphqlPayloadError('syntax', parsed.message);
    }

    const operationName = sentNameOf(parsed.operations, input.operationName ?? '');

    if (
        !limits.subscriptions &&
        chosenOf(parsed.operations, operationName)?.kind === 'subscription'
    ) {
        throw new GraphqlPayloadError('subscription', 'Subscriptions are not sent from Sync');
    }

    return {
        query,
        variables: variablesOf(variables),
        operationName: operationName === '' ? undefined : operationName,
    };
}
