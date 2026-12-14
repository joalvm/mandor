import { getNodeValue, parseTree, type Node, type ParseError } from 'jsonc-parser';

import { compileSchema } from '../compile-schema/compile-schema.js';
import { maskedTemplates, templateRanges } from '../template-mask/template-mask.js';
import { closestRangeOf, textNodeAt, type TextRange } from '../text-range/range-of-pointer.js';
import type { SchemaIssue } from '../validate-value/schema-issue.js';
import { validateValue } from '../validate-value/validate-value.js';

/** JSONC, the way a payload is written: comments and a tolerated trailing comma pass. */
const PARSE_OPTIONS = { allowTrailingComma: true };

/** One refusal of the checker, carried to the place in the text that earned it. */
export type TemplateIssue = SchemaIssue & {
    from: number;
    to: number;
};

/** The values that hold others: what they owe is about their members, never about a template. */
const CONTAINERS: ReadonlySet<string> = new Set(['array', 'object']);

/**
 * The rules that judge the keys of an object, not the values under them: a template stands for a
 * value and never for a key, so a key no rule allows is refused whatever it holds.
 */
const KEY_RULES: ReadonlySet<string> = new Set([
    'additionalProperties',
    'dependencies',
    'dependentRequired',
    'maxProperties',
    'minProperties',
    'propertyNames',
    'required',
    'unevaluatedProperties',
]);

function overlaps(range: TextRange, template: TextRange): boolean {
    return range.from < template.to && template.from < range.to;
}

/** Whether an issue speaks of a value a template stands for, which only the send will know. */
function aboutTemplate(root: Node, issue: SchemaIssue, templates: readonly TextRange[]): boolean {
    const node = textNodeAt(root, issue.path);
    const range = closestRangeOf(root, issue.path);

    return (
        !KEY_RULES.has(issue.keyword) &&
        !CONTAINERS.has(String(node?.type)) &&
        templates.some((template) => overlaps(range, template))
    );
}

/**
 * What a text bound for the wire owes the schema: one refusal per offending field, carried to
 * the place in the text that earned it. A body the parser cannot read answers nothing — the
 * syntax linter is already speaking — and a template is never a refusal, because it stands for
 * whatever the schema asks for, bare or quoted, alone or inside a string: masked, it reads as a
 * value of its own width. An object holding one still owes its keys, and a key no rule allows is
 * refused even when a template is its value. The values are never resolved here: what this
 * answers is what the text itself can promise.
 */
export function validateTemplateText(schemaText: string, text: string): TemplateIssue[] {
    if (schemaText.trim() === '') {
        return [];
    }

    const errors: ParseError[] = [];
    const root: Node | undefined = parseTree(maskedTemplates(text), errors, PARSE_OPTIONS);

    if (errors.length > 0 || root === undefined) {
        return [];
    }

    const compiled = compileSchema(schemaText);

    if (!compiled.ok) {
        return [];
    }

    const templates = templateRanges(text);

    return validateValue(compiled.schema, getNodeValue(root)).flatMap((issue) => {
        if (aboutTemplate(root, issue, templates)) {
            return [];
        }

        const range = closestRangeOf(root, issue.path);

        return [{ ...issue, from: range.from, to: range.to }];
    });
}
