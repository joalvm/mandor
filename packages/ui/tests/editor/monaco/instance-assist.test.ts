import { editor, languages, Uri } from 'monaco-editor/editor/editor.api.js';
import { afterEach, describe, expect, it } from 'vitest';

import '../../../src/editor/monaco/monaco-setup.js';
import {
    assistInstance,
    completeInstance,
    hoverInstance,
} from '../../../src/editor/monaco/instance-assist.js';

const SCHEMA = JSON.stringify({
    properties: {
        id: { description: 'Order id', type: 'number' },
        status: { enum: ['new', 'paid'] },
    },
    required: ['status'],
});

/** A body with the caret where `|` stands, and the position the editor reads. */
function written(text: string): { model: editor.ITextModel; position: { offset: number } } {
    const offset = text.indexOf('|');
    const model = editor.createModel(
        text.replace('|', ''),
        'jsonc',
        Uri.parse(`inmemory://mandor/instance-assist-${String(editor.getModels().length)}`),
    );

    return { model, position: { offset } };
}

function labelsAt(text: string, schema = SCHEMA): languages.CompletionItem['label'][] {
    const { model, position } = written(text);

    assistInstance(model, { schema: () => schema });

    return completeInstance(model, model.getPositionAt(position.offset)).suggestions.map(
        (item) => item.label,
    );
}

describe('the suggestions and the hover of a body that has a schema', () => {
    afterEach(() => {
        editor.getModels().forEach((model) => {
            model.dispose();
        });
    });

    it('offers the properties the object lacks, as snippets with what the schema says', () => {
        const { model, position } = written('{ | }');

        assistInstance(model, { schema: () => SCHEMA });

        const found = completeInstance(model, model.getPositionAt(position.offset)).suggestions;
        const id = found.find((item) => item.label === 'id');

        expect(found.map((item) => item.label)).toEqual(['id', 'status']);
        expect(id).toMatchObject({
            detail: 'number',
            documentation: { value: 'Order id' },
            insertText: '"id": ${1:0}',
            insertTextRules: languages.CompletionItemInsertTextRule.InsertAsSnippet,
        });
        expect(found.find((item) => item.label === 'status')?.command?.id).toBe(
            'editor.action.triggerSuggest',
        );
    });

    it('reads the schema again at every request', () => {
        let schema = '{}';
        const { model, position } = written('{ | }');

        assistInstance(model, { schema: () => schema });
        schema = SCHEMA;

        expect(
            completeInstance(model, model.getPositionAt(position.offset)).suggestions,
        ).toHaveLength(2);
    });

    it('offers the values of a value, and nothing inside a template', () => {
        expect(labelsAt('{ "status": | }')).toEqual(['"new"', '"paid"']);
        expect(labelsAt('{ "id": {{pe|dido}} }')).toEqual([]);
    });

    it('offers nothing for a body nobody gave a schema, nor once the setup lets go', () => {
        const { model, position } = written('{ | }');

        expect(completeInstance(model, model.getPositionAt(position.offset)).suggestions).toEqual(
            [],
        );

        assistInstance(model, { schema: () => SCHEMA }).dispose();

        expect(completeInstance(model, model.getPositionAt(position.offset)).suggestions).toEqual(
            [],
        );
    });

    it('says the type and the words of a key the schema describes', () => {
        const { model, position } = written('{ "i|d": 1 }');

        expect(hoverInstance(model, model.getPositionAt(position.offset))).toBeUndefined();

        assistInstance(model, { schema: () => SCHEMA });

        expect(hoverInstance(model, model.getPositionAt(position.offset))).toMatchObject({
            contents: [{ value: '**id** · `number`' }, { value: 'Order id' }],
            range: { endColumn: 7, startColumn: 3 },
        });
    });

    it('says only the name of a key the schema describes without words', () => {
        const { model, position } = written('{ "sta|tus": "new" }');

        assistInstance(model, { schema: () => SCHEMA });

        expect(hoverInstance(model, model.getPositionAt(position.offset))?.contents).toEqual([
            { value: '**status**' },
        ]);
        expect(hoverInstance(model, model.getPositionAt(0))).toBeUndefined();
    });
});
