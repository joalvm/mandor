import { visit, type ASTNode, type OperationDefinitionNode } from 'graphql';

import { listRemovals } from './list-removal.js';
import { definitionsOf } from './parsed-node.js';
import type { TextEdit } from './text-edits.js';

/** Every use of a variable under some nodes, repeated as often as it is used; definitions are not uses. */
function usesIn(nodes: readonly ASTNode[]): string[] {
    const uses: string[] = [];

    for (const node of nodes) {
        visit(node, {
            VariableDefinition: () => false,
            Variable: (variable) => {
                uses.push(variable.name.value);
            },
        });
    }

    return uses;
}

function countOf(uses: readonly string[], name: string): number {
    return uses.filter((use) => use === name).length;
}

/**
 * The definitions an edit leaves without a use, taken out of the operation. Only the variables the
 * removed nodes used are candidates: a definition the user wrote and never used is theirs.
 */
export function unusedDefinitionEdits(
    text: string,
    operation: OperationDefinitionNode,
    removed: readonly ASTNode[],
): TextEdit[] {
    const uses = usesIn([operation]);
    const gone = usesIn(removed);
    const definitions = definitionsOf(operation);
    const unused = definitions.filter(({ variable }) => {
        const goneUses = countOf(gone, variable.name.value);

        return goneUses > 0 && goneUses === countOf(uses, variable.name.value);
    });

    return listRemovals(text, definitions, new Set<ASTNode>(unused));
}
