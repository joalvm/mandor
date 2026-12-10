import { GraphQLError, Kind, Lexer, parse, Source, TokenKind, type DocumentNode } from 'graphql';

import { applyTextEdits, type TextEdit } from './text-edits.js';

/** What the builder reads and writes: the query, its variables as JSON text and the operation chosen. */
export type BuilderText = { query: string; variables: string; operationName?: string | undefined };

/** Why nothing was edited: where the query stops being GraphQL, from one like graphql counts. */
export type SyntaxFailure = { ok: false; reason: 'syntax'; at: { line: number; column: number } };

/** An edit of the builder, or why it could not edit. */
export type BuilderResult =
    | { ok: true; text: BuilderText; variablesUntouched: boolean }
    | SyntaxFailure
    | { ok: false; reason: 'unknown-path' };

/** The variables after an edit, and whether they had to stay as they were. */
export type VariablesEdit = { variables: string; untouched: boolean };

type ParsedQuery = { ok: true; document: DocumentNode } | SyntaxFailure;

const EMPTY_DOCUMENT: DocumentNode = { kind: Kind.DOCUMENT, definitions: [] };

/** True when the query holds only comments and blanks; one the lexer cannot read is for `parse` to explain. */
function isBlank(query: string): boolean {
    try {
        return new Lexer(new Source(query)).advance().kind === TokenKind.EOF;
    } catch {
        return false;
    }
}

/** The failure of a query that does not parse, at the first place graphql points to. */
export function syntaxFailureOf(error: unknown): SyntaxFailure {
    const location = error instanceof GraphQLError ? error.locations?.[0] : undefined;

    return {
        ok: false,
        reason: 'syntax',
        at: { line: location?.line ?? 1, column: location?.column ?? 1 },
    };
}

/** Reads the query the builder edits; one with nothing but comments and blanks is an empty document. */
export function parseQuery(query: string): ParsedQuery {
    if (isBlank(query)) {
        return { ok: true, document: EMPTY_DOCUMENT };
    }

    try {
        return { ok: true, document: parse(query) };
    } catch (error) {
        return syntaxFailureOf(error);
    }
}

/** The answer to an edit: the query with its edits applied, the operation now chosen and the variables. */
export function editedText(
    text: BuilderText,
    edits: readonly TextEdit[],
    operationName: string | undefined,
    variables: VariablesEdit = { variables: text.variables, untouched: false },
): BuilderResult {
    return {
        ok: true,
        text: {
            query: applyTextEdits(text.query, edits),
            variables: variables.variables,
            operationName,
        },
        variablesUntouched: variables.untouched,
    };
}
