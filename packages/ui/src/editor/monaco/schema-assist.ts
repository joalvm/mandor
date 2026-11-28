import {
    schemaHoverAt,
    schemaSuggestionsAt,
    type SchemaSuggestion,
    type SchemaSuggestionKind,
} from '@mandor/validate';
import { type editor, languages, type Position } from 'monaco-editor/editor/editor.api.js';

import { rangeOf } from './model-text.js';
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

/** What a hover shows: a title with its detail, and the words said of it, over a stretch. */
type Said = {
    detail?: string | undefined;
    from: number;
    said?: string | undefined;
    title: string;
    to: number;
};

function hasWords(text: string | undefined): text is string {
    return text !== undefined && text !== '';
}

/**
 * One suggestion as the list draws it. Its words are the ones the suggestion carries, said by the
 * author of a schema, or else the ones the caller gives for a word of the standard.
 */
export function completionOf(
    model: editor.ITextModel,
    suggestion: SchemaSuggestion,
): languages.CompletionItem {
    const said =
        suggestion.said ??
        (suggestion.doc === undefined ? undefined : docsOf(model)?.(suggestion.doc));

    return {
        ...(hasWords(suggestion.detail) ? { detail: suggestion.detail } : {}),
        ...(hasWords(said) ? { documentation: { value: said } } : {}),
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

    return { suggestions: found.map((suggestion) => completionOf(model, suggestion)) };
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

    return hoverOf(model, { ...found, said: docsOf(model)?.(found.doc) });
}

/** A hover as the editor draws it: the name in bold beside its detail, then what is said of it. */
export function hoverOf(model: editor.ITextModel, found: Said): languages.Hover {
    const title = hasWords(found.detail)
        ? `**${found.title}** · \`${found.detail}\``
        : `**${found.title}**`;

    return {
        contents: [{ value: title }, ...(hasWords(found.said) ? [{ value: found.said }] : [])],
        range: rangeOf(model, found.from, found.to),
    };
}
