import { describe, expect, it } from 'vitest';

import { chainLines, renderChain } from '../../src/builder/chain-lines.js';

describe('the lines that select a field', () => {
    it('writes a leaf alone and a composite field with __typename', () => {
        expect(chainLines([], { text: 'id', leaf: true })).toEqual([{ depth: 0, text: 'id' }]);
        expect(chainLines([], { text: 'hero(episode: $e)', leaf: false })).toEqual([
            { depth: 0, text: 'hero(episode: $e) {' },
            { depth: 1, text: '__typename' },
            { depth: 0, text: '}' },
        ]);
    });

    it('opens a level per step, fragments written as such', () => {
        const lines = chainLines([{ field: 'hero' }, { on: 'Droid' }], { text: 'id', leaf: true });

        expect(renderChain(lines, '  ', { eol: '\n', unit: '\t' })).toBe(
            '  hero {\n  \t... on Droid {\n  \t\tid\n  \t}\n  }',
        );
    });
});
