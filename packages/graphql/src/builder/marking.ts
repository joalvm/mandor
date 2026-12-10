import type { DocumentNode, FieldNode, OperationDefinitionNode } from 'graphql';

import type { FieldPath, OperationKind } from '../tree/field-path.js';
import { insertionIn, type InsertionContext } from './field-insertion.js';
import { appendedOperation } from './operation-append.js';
import type { TextEdit } from './text-edits.js';

/** The field a click marks: its operation, the steps above it, its name and the header of a new operation. */
export type MarkTarget = {
    operation: OperationKind;
    parents: FieldPath;
    name: string;
    header: string;
};

/** The edits that mark a field, the operation left chosen and the field when it was already there. */
export type Marking = {
    edits: TextEdit[];
    operationName: string | undefined;
    found: FieldNode | undefined;
};

/** Marks a field in the chosen operation, or in a new one when no operation does what the field needs. */
export function marking(
    context: InsertionContext,
    document: DocumentNode,
    chosen: OperationDefinitionNode | undefined,
    target: MarkTarget,
): Marking {
    if (chosen === undefined) {
        return { ...appendedOperation(context, document, target), found: undefined };
    }

    const insertion = insertionIn(context, chosen.selectionSet, target.parents, target.name);

    return { edits: insertion.edits, operationName: chosen.name?.value, found: insertion.found };
}
