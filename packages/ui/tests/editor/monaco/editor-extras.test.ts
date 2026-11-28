import { editor } from 'monaco-editor/editor/editor.api.js';
import { afterEach, describe, expect, it } from 'vitest';

import '../../../src/editor/monaco/monaco-setup.js';
import { extrasOf } from '../../../src/editor/monaco/editor-extras.js';
import { docsOf } from '../../../src/editor/monaco/schema-docs.js';

/** An editor nobody sees, over a schema document. */
function shownOf(): { model: editor.ITextModel; shown: editor.IStandaloneCodeEditor } {
    const model = editor.createModel('{}', 'json');
    const shown = editor.create(document.createElement('div'), { model });

    return { model, shown };
}

describe('what the options of an editor add over its text', () => {
    afterEach(() => {
        editor.getEditors().forEach((shown) => {
            shown.dispose();
        });
        editor.getModels().forEach((model) => {
            model.dispose();
        });
    });

    it('adds nothing for options that ask for nothing', () => {
        const { model, shown } = shownOf();

        expect(extrasOf(shown, model, { language: 'json', options: {} })).toEqual([]);
    });

    it('gives the document the words of the standard while the setup holds them', () => {
        const { model, shown } = shownOf();
        const schemaDocs = () => 'said';
        const extras = extrasOf(shown, model, { language: 'json', options: { schemaDocs } });

        expect(extras).toHaveLength(1);
        expect(docsOf(model)).toBe(schemaDocs);

        extras.forEach((extra) => {
            extra.dispose();
        });

        expect(docsOf(model)).toBeUndefined();
    });
});
