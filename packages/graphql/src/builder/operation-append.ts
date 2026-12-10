import { TokenKind, type DocumentNode, type OperationDefinitionNode } from 'graphql';

import type { FieldPath, OperationKind } from '../tree/field-path.js';
import { chainLines, renderChain } from './chain-lines.js';
import type { InsertionContext } from './field-insertion.js';
import { operationDefinitionsOf } from './operation-choice.js';
import { locOf } from './parsed-node.js';
import type { TextEdit } from './text-edits.js';
import { IGNORED, skipBack } from './text-lines.js';
import { tokenAfter } from './tokens-around.js';

/** The operation a click adds: what it does, the steps to its field and what its header adds past the name. */
export type NewOperation = { operation: OperationKind; parents: FieldPath; header: string };

/** The edits that add an operation, and the name it takes. */
export type Appended = { edits: TextEdit[]; operationName: string };

const NAME_PREFIX: Readonly<Record<OperationKind, string>> = {
    query: 'Query',
    mutation: 'Mutation',
    subscription: 'Subscription',
};

function freeName(taken: ReadonlySet<string>, kind: OperationKind): string {
    let index = 1;

    while (taken.has(`${NAME_PREFIX[kind]}${String(index)}`)) {
        index += 1;
    }

    return `${NAME_PREFIX[kind]}${String(index)}`;
}

/** The only operation of a document when it has no name: GraphQL names every one once there are two. */
function loneAnonymous(
    operations: readonly OperationDefinitionNode[],
): OperationDefinitionNode | undefined {
    const [only, ...others] = operations;

    return only?.name === undefined && others.length === 0 ? only : undefined;
}

/** `{` and `query {` become `query Query1 {`. */
function namingEdit(operation: OperationDefinitionNode, name: string): TextEdit {
    const keyword = locOf(operation).startToken;

    if (keyword.kind === TokenKind.BRACE_L) {
        return { start: keyword.start, end: keyword.start, text: `query ${name} ` };
    }

    const next = tokenAfter(keyword);

    return {
        start: keyword.end,
        end: next.start,
        text: next.kind === TokenKind.PAREN_L ? ` ${name}` : ` ${name} `,
    };
}

/**
 * Adds an operation at the end of the document, a blank line after what was there, named after
 * what it does with the first free number. A lone anonymous operation is named first; it and the
 * new one do different things, else the click would have gone to it, so their names cannot meet.
 */
export function appendedOperation(
    context: InsertionContext,
    document: DocumentNode,
    added: NewOperation,
): Appended {
    const { text, layout } = context;
    const operations = operationDefinitionsOf(document);
    const lone = loneAnonymous(operations);
    const taken = new Set(
        operations.flatMap(({ name }) => (name === undefined ? [] : [name.value])),
    );
    const name = freeName(taken, added.operation);
    const end = skipBack(text, text.length, IGNORED);
    const body = renderChain(chainLines(added.parents, context.field), layout.unit, layout);
    const operation = `${added.operation} ${name}${added.header} {${layout.eol}${body}${layout.eol}}`;
    const separator = end > 0 ? layout.eol + layout.eol : '';

    return {
        edits: [
            ...(lone === undefined ? [] : [namingEdit(lone, freeName(taken, lone.operation))]),
            { start: end, end, text: separator + operation },
        ],
        operationName: name,
    };
}
