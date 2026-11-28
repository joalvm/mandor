import {
    schemaHoverAt,
    schemaSuggestionsAt,
    type SchemaSuggestion,
    type SchemaSuggestionKind,
} from '@mandor/validate';
import {
    type editor,
    type IRange,
    languages,
    type Position,
} from 'monaco-editor/editor/editor.api.js';

import { docsOf } from './schema-docs.js';

/**
 * The suggestions and the hover of a schema document, out of what `@mandor/validate` reads of
 * the standard at the caret: the keywords a schema object can still take, ranked by its type;
 * the closed values of a keyword; the references and property names the document holds. The
 * words of each one are the caller's, said in the language the window is drawn in.
 */

const KIND_OF: Readonly<Record<SchemaSuggestionKind, languages.CompletionItemKind>> = {
    keyword: languages.CompletionItemKind.Property,
    property: languages.CompletionItemKind.Field,
    reference: languages.CompletionItemKind.Reference,
    value: languages.CompletionItemKind.EnumMember,
};

/** The command that opens the list again, for a keyword whose value has choices of its own. */
const RETRIGGER: languages.Command = { id: 'editor.action.triggerSuggest', title: '' };

function rangeOf(model: editor.ITextModel, from: number, to: number): IRange {
    const start = model.getPositionAt(from);
    const end = model.getPositionAt(to);

    return {
        endColumn: end.column,
        endLineNumber: end.lineNumber,
        startColumn: start.column,
        startLineNumber: start.lineNumber,
    };
}

function itemOf(model: editor.ITextModel, suggestion: SchemaSuggestion): languages.CompletionItem {
    const said = suggestion.doc === undefined ? undefined : docsOf(model)?.(suggestion.doc);

    return {
        ...(suggestion.detail === undefined ? {} : { detail: suggestion.detail }),
        ...(said === undefined ? {} : { documentation: { value: said } }),
        ...(suggestion.retrigger ? { command: RETRIGGER } : {}),
        filterText: suggestion.filter,
        insertText: suggestion.insert,
        insertTextRules: languages.CompletionItemInsertTextRule.InsertAsSnippet,
        kind: KIND_OF[suggestion.kind],
        label: suggestion.label,
        range: rangeOf(model, suggestion.from, suggestion.to),
        sortText: suggestion.sort,
    };
}

/** What the schema editor offers where the caret is. */
export function completeSchema(
    model: editor.ITextModel,
    position: Position,
): languages.CompletionList {
    const found = schemaSuggestionsAt(model.getValue(), model.getOffsetAt(position));

    return { suggestions: found.map((suggestion) => itemOf(model, suggestion)) };
}

/** What the schema editor says over a word of the standard: its name, where it lives, its words. */
export function hoverSchema(
    model: editor.ITextModel,
    position: Position,
): languages.Hover | undefined {
    const found = schemaHoverAt(model.getValue(), model.getOffsetAt(position));

    if (found === undefined) {
        return undefined;
    }

    const said = docsOf(model)?.(found.doc);
    const title =
        found.detail === undefined
            ? `**${found.title}**`
            : `**${found.title}** · \`${found.detail}\``;

    return {
        contents: [{ value: title }, ...(said === undefined ? [] : [{ value: said }])],
        range: rangeOf(model, found.from, found.to),
    };
}
