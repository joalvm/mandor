import type { PairNesting } from './json-pair.js';

/** What a key says in a style: the names it is made of, and whether it ends in the `[]` of a list. */
export type SplitKey = { list: boolean; names: string[] };

/** `a[b][c]` and `a[b][c][]`, and no more: a name, one or more `[name]`, and maybe a last `[]`. */
const BRACKETS = /^[^[\]]+(?:\[[^[\]]+\])+(?:\[\])?$/u;

/** `a.b.c`: names with no dot in them, at least two. */
const DOTS = /^[^.]+(?:\.[^.]+)+$/u;

const SPLITTERS: Readonly<Record<PairNesting, (key: string) => SplitKey>> = {
    brackets: bracketsOf,
    dots: dotsOf,
    json: wholeKey,
};

/** The key of a path in the style brackets: `a[b][c]`, and `[]` after the last name when it holds a list. */
function bracketsKey(path: readonly string[], listed: boolean): string {
    const names = path.map((name, index) => (index === 0 ? name : `[${name}]`)).join('');

    return listed && path.length > 1 ? `${names}[]` : names;
}

const JOINERS: Readonly<Record<PairNesting, (path: readonly string[], listed: boolean) => string>> =
    {
        brackets: bracketsKey,
        dots: (path) => path.join('.'),
        json: (path) => path.join(''),
    };

function wholeKey(key: string): SplitKey {
    return { list: false, names: [key] };
}

function bracketsOf(key: string): SplitKey {
    if (!BRACKETS.test(key)) {
        return wholeKey(key);
    }

    const open = key.indexOf('[');
    const list = key.endsWith('[]');
    const names = key.slice(open + 1, list ? -3 : -1).split('][');

    return { list, names: [key.slice(0, open), ...names] };
}

function dotsOf(key: string): SplitKey {
    return DOTS.test(key) ? { list: false, names: key.split('.') } : wholeKey(key);
}

/**
 * The names a key is made of in a style: `a[b]` is `a`, `b`; `a[b][]` is the same two names and a
 * list. A key the style does not nest, or one that holds a template, is one name: a template is
 * written whole, never cut by its own dot. `a[]` is one name: a list marker needs a name before it.
 */
export function splitKey(key: string, nesting: PairNesting): SplitKey {
    return key.includes('{{') ? wholeKey(key) : SPLITTERS[nesting](key);
}

/**
 * The key the names of a path make in a style: the reverse of `splitKey` for every key it splits.
 * `listed` says the value is an element of a list, which the style brackets marks with `[]` once
 * the path is inside a bracket; at the top, a list is the key repeated.
 */
export function joinPath(path: readonly string[], nesting: PairNesting, listed: boolean): string {
    return JOINERS[nesting](path, listed);
}
