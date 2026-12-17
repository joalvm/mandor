import type { PairNesting } from './json-pair.js';

/** `a[b][c]` and `a[b][]`, and no more: a name, one or more `[name]`, and maybe a last `[]`. */
const BRACKETS = /^[^[\]]+(?:\[[^[\]]+\])+(?:\[\])?$/u;

/** `a.b.c`: names with no dot in them, at least two. */
const DOTS = /^[^.]+(?:\.[^.]+)+$/u;

const SPLITTERS: Readonly<Record<PairNesting, (key: string) => string[]>> = {
    brackets: bracketsOf,
    dots: dotsOf,
    json: wholeKey,
};

/** One name of the path as it stands after the first: `[name]`, or `[name][]` when it ends in `[]`. */
function bracketed(name: string): string {
    return name.endsWith('[]') ? `[${name.slice(0, -2)}][]` : `[${name}]`;
}

const JOINERS: Readonly<Record<PairNesting, (path: readonly string[]) => string>> = {
    brackets: (path) => path.map((name, index) => (index === 0 ? name : bracketed(name))).join(''),
    dots: (path) => path.join('.'),
    json: (path) => path.join(''),
};

function wholeKey(key: string): string[] {
    return [key];
}

function bracketsOf(key: string): string[] {
    if (!BRACKETS.test(key)) {
        return [key];
    }

    const open = key.indexOf('[');
    const closed = key.endsWith('[]');
    const names = key
        .slice(open + 1, closed ? -3 : -1)
        .split('][')
        .map((name, index, all) => (closed && index === all.length - 1 ? `${name}[]` : name));

    return [key.slice(0, open), ...names];
}

function dotsOf(key: string): string[] {
    return DOTS.test(key) ? key.split('.') : [key];
}

/**
 * The names a key is made of in a style: `a[b]` is `a`, `b`. A key the style does not nest, or one
 * that holds a template, is one name: a template is written whole, never cut by its own dot.
 */
export function splitKey(key: string, nesting: PairNesting): string[] {
    return key.includes('{{') ? [key] : SPLITTERS[nesting](key);
}

/** The key the names of a path make in a style: the reverse of `splitKey` for every key it splits. */
export function joinPath(path: readonly string[], nesting: PairNesting): string {
    return JOINERS[nesting](path);
}
