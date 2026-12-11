import { describe, expect, it } from 'vitest';

import { followCaret } from '../../src/lib/follow-caret.js';

const TWO = 'query List { a }\nmutation Create { b }';
const BLOCK = { operationName: 'List', query: TWO, variables: '{}' };

describe('the operation that follows the caret', () => {
    it('takes the operation the caret went into, the rest of the block as it was', () => {
        expect(followCaret(BLOCK, TWO, TWO.indexOf('b }'))).toEqual({
            ...BLOCK,
            operationName: 'Create',
        });
    });

    /** Same block back: whoever holds it writes nothing when nothing changed. */
    it('hands back the same block while the caret stays in the chosen operation', () => {
        expect(followCaret(BLOCK, TWO, 3)).toBe(BLOCK);
    });

    it('hands back the same block while the caret stands where no operation is', () => {
        expect(followCaret(BLOCK, TWO, TWO.indexOf('\n'))).toBe(BLOCK);
    });

    /** The text the caret stands in may be newer than the block the holder last wrote. */
    it('carries the text the caret stands in, not the one the block last kept', () => {
        const typed = `${TWO}\nquery Users { c }`;

        expect(followCaret(BLOCK, typed, typed.indexOf('c }'))).toEqual({
            ...BLOCK,
            operationName: 'Users',
            query: typed,
        });
    });
});
