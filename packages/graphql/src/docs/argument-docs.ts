import { print, valueToLiteral, type ConstValueNode, type GraphQLArgument } from 'graphql';

import { deprecationOf, descriptionOf } from './notes-of.js';

/** One argument of a field, ready to be shown: its type as GraphQL writes it and its default. */
export type ArgumentDocs = {
    name: string;
    /** The type the way a query writes it: `[ID!]!`. */
    typeLabel: string;
    description?: string;
    /** The default as a GraphQL literal: `NEWHOPE`, `["q"]`. */
    defaultValue?: string;
    deprecation?: string;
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

/** What the docs show of an argument. */
export function argumentDocsOf(argument: GraphQLArgument): ArgumentDocs {
    return {
        name: argument.name,
        typeLabel: String(argument.type),
        ...descriptionOf(argument),
        ...defaultValueOf(argument),
        ...deprecationOf(argument),
    };
}
