import { editor, languages, Uri } from 'monaco-editor/editor/editor.api.js';
import { afterEach, describe, expect, it } from 'vitest';

import '../../../src/editor/monaco/monaco-setup.js';
import { completeSchema, hoverSchema } from '../../../src/editor/monaco/schema-assist.js';
import { describeSchema } from '../../../src/editor/monaco/schema-docs.js';

const REQUIRED = 'Las propiedades que el objeto debe tener.';

/** A schema document with the caret where `|` stands, and the position the editor reads. */
function written(text: string): { model: editor.ITextModel; offset: number } {
    const offset = text.indexOf('|');
    const model = editor.createModel(
        text.replace('|', ''),
        'json',
        Uri.parse(`inmemory://mandor/schema-assist-${String(editor.getModels().length)}`),
    );

    return { model, offset };
}

function suggestionsAt(text: string): languages.CompletionItem[] {
    const { model, offset } = written(text);

    return completeSchema(model, model.getPositionAt(offset)).suggestions;
}

describe('the suggestions and the hover of a schema document', () => {
    afterEach(() => {
        editor.getModels().forEach((model) => {
            model.dispose();
        });
    });

    it('offers the keywords a schema object takes, as snippets over the word written', () => {
        const found = suggestionsAt('{ "type": "object", "req|" }');
        const required = found.find((item) => item.label === 'required');

        expect(required?.filterText).toContain('required');
        expect(required).toMatchObject({
            insertTextRules: languages.CompletionItemInsertTextRule.InsertAsSnippet,
            kind: languages.CompletionItemKind.Property,
        });
        expect(required?.range).toMatchObject({ startLineNumber: 1, endLineNumber: 1 });
        expect(found.map((item) => item.label)).not.toContain('type');
    });

    it('offers the closed values of a keyword, and opens the list again after a keyword with them', () => {
        const values = suggestionsAt('{ "type": "|" }').map((item) => item.label);

        expect(values).toEqual(expect.arrayContaining(['object', 'string', 'integer']));

        const keyword = suggestionsAt('{ "|" }').find((item) => item.label === 'type');

        expect(keyword?.command?.id).toBe('editor.action.triggerSuggest');
    });

    it('offers the references the document holds', () => {
        const found = suggestionsAt('{ "$defs": { "id": {} }, "$ref": "|" }');
        const reference = found.find((item) => item.label === '#/$defs/id');

        expect(reference?.kind).toBe(languages.CompletionItemKind.Reference);
    });

    it('says what a word means only in the words its document was given', () => {
        const { model, offset } = written('{ "|" }');
        const position = model.getPositionAt(offset);
        const unsaid = completeSchema(model, position).suggestions;

        expect(unsaid.find((item) => item.label === 'required')?.documentation).toBeUndefined();

        const held = describeSchema(model, (doc) =>
            doc.name === 'required' ? REQUIRED : undefined,
        );
        const said = completeSchema(model, position).suggestions;

        expect(said.find((item) => item.label === 'required')?.documentation).toEqual({
            value: REQUIRED,
        });

        held.dispose();
    });

    it('names a keyword under the caret, its vocabulary and what it means', () => {
        const { model, offset } = written('{ "requ|ired": [] }');
        const held = describeSchema(model, () => REQUIRED);
        const found = hoverSchema(model, model.getPositionAt(offset));

        expect(found?.contents[0]?.value).toContain('**required**');
        expect(found?.contents[1]).toEqual({ value: REQUIRED });
        expect(found?.range).toMatchObject({ startColumn: 3, endLineNumber: 1 });

        held.dispose();
    });

    it('says nothing over what is no word of the standard', () => {
        const { model, offset } = written('{ "x-owner|": 1 }');

        expect(hoverSchema(model, model.getPositionAt(offset))).toBeUndefined();
    });
});
