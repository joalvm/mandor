import { getNamedType, isLeafType, type DocumentNode, type GraphQLSchema } from 'graphql';

import type { FieldPath, OperationKind } from '../tree/field-path.js';
import { fieldAt, type FieldAt } from '../tree/type-at.js';
import {
    editedText,
    parseQuery,
    type BuilderResult,
    type BuilderText,
} from './builder-document.js';
import { marking } from './marking.js';
import { chosenOperation, currentOperation } from './operation-choice.js';
import { locOf } from './parsed-node.js';
import { operationRemoval, selectionRemoval } from './selection-removal.js';
import { setPruning } from './selection-pruning.js';
import { layoutOf } from './text-layout.js';
import { unusedDefinitionEdits } from './unused-variables.js';

/** The field a click marks or unmarks: the root it hangs from and the path down to it. */
export type FieldTarget = { operation: OperationKind; path: FieldPath };

function markedField(
    text: BuilderText,
    document: DocumentNode,
    operation: OperationKind,
    at: FieldAt,
): BuilderResult {
    const context = {
        text: text.query,
        layout: layoutOf(text.query),
        field: { text: at.name, leaf: isLeafType(getNamedType(at.field.type)) },
    };
    const chosen = chosenOperation(document, text.operationName, operation);
    const result = marking(context, document, chosen, {
        operation,
        parents: at.parents,
        name: at.name,
        header: '',
    });

    return editedText(text, result.edits, result.operationName);
}

function unmarkedField(
    text: BuilderText,
    document: DocumentNode,
    operation: OperationKind,
    at: FieldAt,
): BuilderResult {
    const current = currentOperation(document, text.operationName);

    if (current?.operation !== operation) {
        return editedText(text, [], text.operationName);
    }

    const pruning = setPruning(current.selectionSet, at.parents, at.name);

    if (pruning === undefined) {
        return editedText(text, [operationRemoval(text.query, locOf(current))], undefined);
    }

    return editedText(
        text,
        [
            ...pruning.runs.map((run) => selectionRemoval(text.query, run)),
            ...unusedDefinitionEdits(text.query, current, pruning.removed),
        ],
        text.operationName,
    );
}

/**
 * Marks or unmarks a field in the user's query, touching only the text around it. Marking adds
 * whatever part of the way to it is missing; unmarking takes out every selection of it, and the
 * sets and the operation it leaves empty. Variables only it used lose their definition.
 */
export function withField(
    text: BuilderText,
    schema: GraphQLSchema,
    target: FieldTarget,
    selected: boolean,
): BuilderResult {
    const at = fieldAt(schema, target.operation, target.path);
    const parsed = parseQuery(text.query);

    if (at === undefined) {
        return { ok: false, reason: 'unknown-path' };
    }

    if (!parsed.ok) {
        return parsed;
    }

    return selected
        ? markedField(text, parsed.document, target.operation, at)
        : unmarkedField(text, parsed.document, target.operation, at);
}
