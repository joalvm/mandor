import type { IconName } from '@mandor/icons';
import type { PairNesting } from '@mandor/validate';

/** The three ways an object is written in the key of a row, in the order the palette lists them. */
export const KEY_VALUE_NESTINGS: readonly PairNesting[] = ['brackets', 'dots', 'json'];

type KeyValueNesting = {
    icon: IconName;
    /** The word of the palette for the style. */
    label: 'keyValueNestingBrackets' | 'keyValueNestingDots' | 'keyValueNestingJson';
    /** The row `{ "a": { "b": 1 } }` becomes in the style, said in the palette beside its name. */
    example: string;
};

/** What each style is: its glyph, its name and the row it makes of the same object. */
export const KEY_VALUE_NESTING: Readonly<Record<PairNesting, KeyValueNesting>> = {
    brackets: { example: 'a[b]=1', icon: 'brackets', label: 'keyValueNestingBrackets' },
    dots: { example: 'a.b=1', icon: 'dots', label: 'keyValueNestingDots' },
    json: { example: 'a={"b":1}', icon: 'json', label: 'keyValueNestingJson' },
};

/** The style a word names, or nothing when it names none. */
export function nestingOf(word: string): PairNesting | undefined {
    return KEY_VALUE_NESTINGS.find((nesting) => nesting === word);
}
