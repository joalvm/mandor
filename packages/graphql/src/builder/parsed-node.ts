import type {
    ArgumentNode,
    ASTNode,
    FieldNode,
    Location,
    OperationDefinitionNode,
    VariableDefinitionNode,
} from 'graphql';

/** Where the first and the last node of a list sit. */
export type Span = { first: Location; last: Location };

/** Where a node sits. The builder parses with locations, so a node without one was built by hand. */
export function locOf(node: ASTNode): Location {
    if (node.loc === undefined) {
        throw new Error(`A ${node.kind} node without a location`);
    }

    return node.loc;
}

/** Where a list starts and ends; graphql never parses an empty selection, argument or variable list. */
export function spanOf(nodes: readonly ASTNode[]): Span {
    const [first] = nodes;
    const last = nodes.at(-1);

    if (first === undefined || last === undefined) {
        throw new Error('A parsed list without items');
    }

    return { first: locOf(first), last: locOf(last) };
}

/** The arguments of a field; graphql types the list as optional. */
export function argumentsOf(field: FieldNode): readonly ArgumentNode[] {
    return field.arguments ?? [];
}

/** The variables an operation defines; graphql types the list as optional. */
export function definitionsOf(
    operation: OperationDefinitionNode,
): readonly VariableDefinitionNode[] {
    return operation.variableDefinitions ?? [];
}
