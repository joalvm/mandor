import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { validated } from '../../../src/mcp/validated.js';

const THING = z.object({ name: z.string().min(1), size: z.number().default(1) });

describe('what an agent sent, checked as the app checks its files', () => {
    it('answers what the schema reads, defaults included', () => {
        expect(validated(THING, { name: 'a' }, 'thing')).toEqual({ name: 'a', size: 1 });
    });

    it('refuses with every reason, each told with its field', () => {
        expect(() => validated(THING, { name: '', size: 'big' }, 'thing')).toThrow(
            /^The thing is not valid:\n(?=[\s\S]*at name)(?=[\s\S]*at size)/,
        );
    });

    it('tells the rule after the reasons when one is handed', () => {
        expect(() => validated(THING, {}, 'thing', 'A thing has a name.')).toThrow(
            /at name\nA thing has a name\.$/,
        );
    });
});
