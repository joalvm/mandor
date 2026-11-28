import type { editor, IDisposable } from 'monaco-editor/editor/editor.api.js';

import type { SchemaDocsOf } from '../editor-options.js';

/**
 * Who says the words of JSON Schema for each schema document: the language is one for the whole
 * window, and the words belong to whoever mounted the editor, in the language it is drawn in.
 */
const described = new WeakMap<editor.ITextModel, SchemaDocsOf>();

/** Lets a caller say what the words of JSON Schema mean in one document, while it holds it. */
export function describeSchema(model: editor.ITextModel, docs: SchemaDocsOf): IDisposable {
    described.set(model, docs);

    return {
        dispose: () => {
            if (described.get(model) === docs) {
                described.delete(model);
            }
        },
    };
}

/** The words of one document, or nothing when nobody said them: the editor then says none. */
export function docsOf(model: editor.ITextModel): SchemaDocsOf | undefined {
    return described.get(model);
}
