import { print, TokenKind, type GraphQLArgument, type OperationDefinitionNode } from 'graphql';

import { definitionsOf, locOf, spanOf } from './parsed-node.js';
import type { TextEdit } from './text-edits.js';

/** The variable an argument takes, and whether the operation already defines it with that type. */
export type Binding = { name: string; defined: boolean };

function typesOf(operation: OperationDefinitionNode | undefined): ReadonlyMap<string, string> {
    const definitions = operation === undefined ? [] : definitionsOf(operation);

    return new Map(
        definitions.map((definition): [string, string] => [
            definition.variable.name.value,
            print(definition.type),
        ]),
    );
}

/**
 * The variable for an argument: `$arg` itself, reused when the operation defines it with the same
 * type, else the first of `$arg2`, `$arg3`… that is free or has that type.
 */
export function bindingOf(
    operation: OperationDefinitionNode | undefined,
    argument: GraphQLArgument,
): Binding {
    const types = typesOf(operation);
    const label = String(argument.type);

    for (let index = 1; ; index += 1) {
        const name = index === 1 ? argument.name : `${argument.name}${String(index)}`;
        const type = types.get(name);

        if (type === undefined) {
            return { name, defined: false };
        }

        if (type === label) {
            return { name, defined: true };
        }
    }
}

/**
 * Defines a variable in an operation: after the last definition, in new parentheses after the
 * name, or after the keyword of an anonymous one; a bare `{` becomes `query ($arg: Type) {`.
 */
export function definitionEdit(operation: OperationDefinitionNode, definition: string): TextEdit {
    const definitions = definitionsOf(operation);
    const keyword = locOf(operation).startToken;

    if (definitions.length > 0) {
        const { end } = spanOf(definitions).last;

        return { start: end, end, text: `, ${definition}` };
    }

    if (operation.name !== undefined) {
        const { end } = locOf(operation.name);

        return { start: end, end, text: `(${definition})` };
    }

    if (keyword.kind === TokenKind.BRACE_L) {
        return { start: keyword.start, end: keyword.start, text: `query (${definition}) ` };
    }

    return { start: keyword.end, end: keyword.end, text: ` (${definition})` };
}
