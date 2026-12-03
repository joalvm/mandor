import { describe, expect, it } from 'vitest';

import { jsonResult } from '../../../src/mcp/tool-result.js';

describe('what a tool answers', () => {
    /** Every character costs the agent: no indentation, one text block. */
    it('is one compact JSON text', () => {
        expect(jsonResult({ id: 'a', list: [1, 2] })).toEqual({
            content: [{ type: 'text', text: '{"id":"a","list":[1,2]}' }],
        });
    });
});
