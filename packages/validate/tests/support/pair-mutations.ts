import * as fc from 'fast-check';

/** A change to a text: what it does, how far into the text, and which character it brings. */
export type Mutation = { at: number; char: number; kind: number };

/** The characters a mutation brings: the ones a text of pairs is made of, and a few that are not. */
const CHARS = [
    '{',
    '}',
    '[',
    ']',
    '"',
    ',',
    ':',
    '/',
    '*',
    '\\',
    '\n',
    ' ',
    'a',
    '1',
    '-',
    '{{',
    '}}',
    '//',
    '/*',
    '*/',
];

type Change = (text: string, at: number, char: string) => string;

/** What a mutation can do: delete a character, put one in, put one in place of another, or repeat a piece. */
const CHANGES: readonly Change[] = [
    (text, at) => text.slice(0, at) + text.slice(at + 1),
    (text, at, char) => text.slice(0, at) + char + text.slice(at),
    (text, at, char) => text.slice(0, at) + char + text.slice(at + 1),
    (text, at) => text.slice(0, at) + text.slice(at, at + 12) + text.slice(at),
];

/** One to three mutations, to apply in order to a text. */
export const mutationsArbitrary: fc.Arbitrary<Mutation[]> = fc.array(
    fc.record({
        at: fc.nat({ max: 10_000 }),
        char: fc.nat({ max: CHARS.length - 1 }),
        kind: fc.nat({ max: CHANGES.length - 1 }),
    }),
    { maxLength: 3, minLength: 1 },
);

/** The text after the mutations, each at the place it names counted over what the text has become. */
export function mutated(text: string, mutations: readonly Mutation[]): string {
    return mutations.reduce((current, mutation) => {
        const change = CHANGES.slice(mutation.kind, mutation.kind + 1).at(0);
        const char = CHARS.slice(mutation.char, mutation.char + 1).join('');

        return change === undefined
            ? current
            : change(current, mutation.at % (current.length + 1), char);
    }, text);
}
