import {
    isRequiredArgument,
    print,
    valueToLiteral,
    type ConstValueNode,
    type GraphQLArgument,
} from 'graphql';

import { descriptionOf } from './notes-of.js';

/** One argument of a field, ready to be shown: its type as GraphQL writes it and its default. */
export type TreeArgument = {
    name: string;
    /** The type the way a query writes it: `[ID!]!`. */
    typeLabel: string;
    /** Non-null and without a default: the server refuses the field without it. */
    required: boolean;
    description?: string;
    /** The default as a GraphQL literal: `NEWHOPE`, `["q"]`. */
    defaultValue?: string;
};

/**
 * The default of an argument as a literal. A schema read from text or from introspection keeps
 * the literal; one built in code keeps the value, which may not fit its type.
 */
function defaultLiteralOf(argument: GraphQLArgument): ConstValueNode | undefined {
    const fallback = argument.default;

    if (fallback === undefined) {
        return undefined;
    }

    return fallback.literal ?? valueToLiteral(fallback.value, argument.type);
}

function defaultValueOf(argument: GraphQLArgument): { defaultValue?: string } {
    const literal = defaultLiteralOf(argument);

    return literal === undefined ? {} : { defaultValue: print(literal) };
}

/** What the tree and the docs show of an argument. */
export function treeArgumentOf(argument: GraphQLArgument): TreeArgument {
    return {
        name: argument.name,
        typeLabel: String(argument.type),
        required: isRequiredArgument(argument),
        ...descriptionOf(argument),
        ...defaultValueOf(argument),
    };
}
