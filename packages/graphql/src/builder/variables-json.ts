import { applyEdits, modify, parse, type ParseError } from 'jsonc-parser';

import { isRecord } from '../is-record.js';
import type { VariablesEdit } from './builder-document.js';
import { layoutOf } from './text-layout.js';

/** What a blank variables box stands for: an object without keys yet. */
const EMPTY_OBJECT = '{}';

/**
 * The variables with one more key holding a sample of its type, unless the key was there. Text
 * that is not one JSON object — a `{{var}}` outside quotes breaks it — stays as the user wrote it.
 */
export function withVariable(variables: string, name: string, sample: unknown): VariablesEdit {
    const source = variables.trim() === '' ? EMPTY_OBJECT : variables;
    const errors: ParseError[] = [];
    const value: unknown = parse(source, errors, { allowTrailingComma: true });
    const layout = layoutOf(source);

    if (errors.length > 0 || !isRecord(value)) {
        return { variables, untouched: true };
    }

    if (Object.hasOwn(value, name)) {
        return { variables, untouched: false };
    }

    const edits = modify(source, [name], sample, {
        formattingOptions: {
            insertSpaces: layout.unit !== '\t',
            tabSize: layout.unit.length,
            eol: layout.eol,
        },
    });

    return { variables: applyEdits(source, edits), untouched: false };
}
