import { instanceHoverAt, instanceSuggestionsAt } from '@mandor/validate';
import {
    type editor,
    type IDisposable,
    languages,
    type Position,
} from 'monaco-editor/editor/editor.api.js';

import type { SchemaLint } from '../editor-options.js';
import { completionOf, hoverOf } from './schema-assist.js';

/**
 * The suggestions and the hover of a body that has a schema, out of what `@mandor/validate`
 * reads of the schema at the caret: the properties an object still lacks, the values a value can
 * take, and what the author of the schema wrote of each one. A template is a value of its own.
 */

/** The schema of each body, read again at every request, so a change to it is seen at once. */
const assisted = new WeakMap<editor.ITextModel, SchemaLint>();

/** Bodies are jsonc; the json language is the schema editor's, with its own services. */
const LANGUAGE = 'jsonc';

let served = false;

/** What the schema of a body offers where the caret is, or nothing for a body without one. */
export function completeInstance(
    model: editor.ITextModel,
    position: Position,
): languages.CompletionList {
    const lint = assisted.get(model);

    if (lint === undefined) {
        return { suggestions: [] };
    }

    const found = instanceSuggestionsAt(
        lint.schema(),
        model.getValue(),
        model.getOffsetAt(position),
    );

    return { suggestions: found.map((suggestion) => completionOf(model, suggestion)) };
}

/** What the schema of a body says over the key under the pointer. */
export function hoverInstance(
    model: editor.ITextModel,
    position: Position,
): languages.Hover | undefined {
    const lint = assisted.get(model);
    const found =
        lint === undefined
            ? undefined
            : instanceHoverAt(lint.schema(), model.getValue(), model.getOffsetAt(position));

    return found === undefined ? undefined : hoverOf(model, found);
}

/**
 * Lets the schema of a body suggest and explain inside it. The providers are the language's,
 * registered the first time a body asks, and answer nothing for a body without a schema.
 */
export function assistInstance(model: editor.ITextModel, lint: SchemaLint): IDisposable {
    assisted.set(model, lint);

    if (!served) {
        served = true;
        languages.registerCompletionItemProvider(LANGUAGE, {
            provideCompletionItems: completeInstance,
            triggerCharacters: ['"', ':'],
        });
        languages.registerHoverProvider(LANGUAGE, { provideHover: hoverInstance });
    }

    return {
        dispose: () => {
            if (assisted.get(model) === lint) {
                assisted.delete(model);
            }
        },
    };
}
