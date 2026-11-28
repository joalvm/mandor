import { uncheckedPatternRanges } from '@mandor/validate';

import type { DiagnosticsOf } from './editor-diagnostic.js';
import type { EditorOptions, SchemaDocsOf } from './editor-options.js';

/** The words a schema editor says, which belong to whoever mounts it. */
type SchemaWords = {
    /** What each word of the standard means, said in the suggestions and over the word. */
    docs?: SchemaDocsOf | undefined;
    /** Said over a pattern no check reads. */
    uncheckedPattern?: string | undefined;
};

/** The options with a warning over each pattern no check reads, added to the marks they check. */
function withUncheckedPatternMarks(options: EditorOptions, said: string): EditorOptions {
    const own = options.check;
    const marks: DiagnosticsOf = (text) =>
        uncheckedPatternRanges(text).map(({ from, to }) => ({
            from,
            to,
            message: said,
            severity: 'warning',
        }));

    return {
        ...options,
        check: own === undefined ? marks : (text) => [...own(text), ...marks(text)],
    };
}

/**
 * The options of a schema editor with the words of its mounter: a warning over each pattern no
 * check reads, and what each word of the standard means. Without words the pane edits no schema,
 * and its options stay as they came.
 */
export function withSchemaWords(options: EditorOptions, words: SchemaWords): EditorOptions {
    const marked =
        words.uncheckedPattern === undefined
            ? options
            : withUncheckedPatternMarks(options, words.uncheckedPattern);

    if (words.docs === undefined) {
        return marked;
    }

    return { ...marked, schemaDocs: words.docs };
}
