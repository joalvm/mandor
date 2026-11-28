import { editor } from 'monaco-editor/editor/editor.api.js';
import { afterEach, describe, expect, it } from 'vitest';

import '../../../src/editor/monaco/monaco-setup.js';
import { describeSchema, docsOf } from '../../../src/editor/monaco/schema-docs.js';

describe('the words of each schema document', () => {
    afterEach(() => {
        editor.getModels().forEach((model) => {
            model.dispose();
        });
    });

    it('holds the words of a document while its caller holds them', () => {
        const model = editor.createModel('{}', 'json');
        const docs = () => 'said';
        const held = describeSchema(model, docs);

        expect(docsOf(model)).toBe(docs);

        held.dispose();

        expect(docsOf(model)).toBeUndefined();
    });

    /** A second editor of one document takes over its words; the first letting go keeps them. */
    it('keeps the words of the last caller when an earlier one lets go', () => {
        const model = editor.createModel('{}', 'json');
        const first = describeSchema(model, () => 'first');
        const last = () => 'last';

        describeSchema(model, last);
        first.dispose();

        expect(docsOf(model)).toBe(last);
    });
});
