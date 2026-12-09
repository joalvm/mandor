import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { LINES } from '../../../src/mcp/line-schema.js';

describe('the lines a tool takes', () => {
    it('sends a line unless it says enabled false', () => {
        expect(
            LINES.parse([
                { key: 'a', value: '1' },
                { key: 'b', value: '2', enabled: false },
            ]),
        ).toEqual([
            { key: 'a', value: '1', enabled: true },
            { key: 'b', value: '2', enabled: false },
        ]);
    });

    /** Absent keeps what the item has; an empty list says the item has none. */
    it('tells absent from empty, and absent stays absent', () => {
        const input = z.object({ headers: LINES });

        expect(input.parse({})).toStrictEqual({});
        expect(input.parse({ headers: [] })).toStrictEqual({ headers: [] });
    });
});
