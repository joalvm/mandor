import type { FieldPath, FieldStep } from '../tree/field-path.js';

/** The field a chain ends in: how it is written, arguments included, and whether it is a leaf. */
export type ChainField = { text: string; leaf: boolean };

/** One line of a chain, as deep as its nesting. */
export type ChainLine = { depth: number; text: string };

function headOf(step: FieldStep): string {
    return 'field' in step ? step.field : `... on ${step.on}`;
}

function deeper(lines: readonly ChainLine[]): ChainLine[] {
    return lines.map(({ depth, text }) => ({ depth: depth + 1, text }));
}

/**
 * The lines that select a field below the steps that lead to it. A composite field enters with
 * `__typename` alone: GraphQL forbids an empty set and refuses a composite field without one.
 */
export function chainLines(parents: FieldPath, field: ChainField): ChainLine[] {
    const [step, ...rest] = parents;

    if (step === undefined) {
        return field.leaf
            ? [{ depth: 0, text: field.text }]
            : [
                  { depth: 0, text: `${field.text} {` },
                  { depth: 1, text: '__typename' },
                  { depth: 0, text: '}' },
              ];
    }

    return [
        { depth: 0, text: `${headOf(step)} {` },
        ...deeper(chainLines(rest, field)),
        { depth: 0, text: '}' },
    ];
}

/** The lines written out, each at `indent` plus one unit per level, joined by `eol`. */
export function renderChain(
    lines: readonly ChainLine[],
    indent: string,
    layout: { eol: string; unit: string },
): string {
    return lines
        .map(({ depth, text }) => `${indent}${layout.unit.repeat(depth)}${text}`)
        .join(layout.eol);
}
