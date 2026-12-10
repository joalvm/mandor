import { Kind, type DocumentNode, type OperationDefinitionNode } from 'graphql';

import type { OperationKind } from '../tree/field-path.js';

/** The operations of a document, in the order it writes them. */
export function operationDefinitionsOf(document: DocumentNode): OperationDefinitionNode[] {
    return document.definitions.filter(
        (definition): definition is OperationDefinitionNode =>
            definition.kind === Kind.OPERATION_DEFINITION,
    );
}

/**
 * The operation in course: the one `operationName` names when the document has it, else the only
 * one; with several and none chosen, none.
 */
export function currentOperation(
    document: DocumentNode,
    operationName: string | undefined,
): OperationDefinitionNode | undefined {
    const operations = operationDefinitionsOf(document);
    const named =
        operationName === undefined
            ? undefined
            : operations.find((operation) => operation.name?.value === operationName);

    return named ?? (operations.length === 1 ? operations[0] : undefined);
}

/** Where a click on a field of one root goes: the operation in course when it does that, else the first that does. */
export function chosenOperation(
    document: DocumentNode,
    operationName: string | undefined,
    kind: OperationKind,
): OperationDefinitionNode | undefined {
    const current = currentOperation(document, operationName);

    if (current?.operation === kind) {
        return current;
    }

    return operationDefinitionsOf(document).find((operation) => operation.operation === kind);
}
