import { jsoncSyntaxErrors, type DiagnosticsOf } from '@mandor/ui';
import { pairsOfJson, type PairNesting } from '@mandor/validate';

/**
 * Marks the whole text when the rows cannot be read from it and the editor has nothing to say:
 * a text that is valid JSON but not an object. What the editor marks by its own syntax stands,
 * and the two together are what the table cannot read, and nothing else.
 */
export function objectCheckOf(nesting: PairNesting, message: string): DiagnosticsOf {
    return (text) =>
        pairsOfJson(text, nesting) === null && jsoncSyntaxErrors(text).length === 0
            ? [{ from: 0, message, severity: 'error', to: text.length }]
            : [];
}
