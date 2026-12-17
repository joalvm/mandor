/** One row of a table of pairs, the way the text of the JSON view says it. */
export type JsonPair = { description: string; enabled: boolean; key: string; value: string };

/** How a key that holds an object is written in the rows: `a[b]`, `a.b`, or the object whole. */
export type PairNesting = 'brackets' | 'dots' | 'json';

/** A row about to be written; `quoted` is the row typed as a string. */
export type WrittenPair = JsonPair & { quoted?: boolean | undefined };

/** What a text is written with: the indent of one level, and the way an object shows in a key. */
export type PairLayout = { indent: string; nesting: PairNesting };

/** What a text says: its rows, and whether any of them sits inside an object. */
export type PairsReading = { nested: boolean; pairs: JsonPair[] };
