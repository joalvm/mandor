import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { checkedRequest } from '../../src/ipc/checked-request.js';

const schema = z.object({ name: z.string() });

describe('the request a renderer sent', () => {
    it('is handed on as the schema reads it', () => {
        expect(checkedRequest(schema, { name: 'a', extra: 1 })).toEqual({
            ok: true,
            value: { name: 'a' },
        });
    });

    it('is refused as a bad request when the schema does not read it', () => {
        const answer = checkedRequest(schema, { name: 3 });

        expect(answer.ok ? '' : answer.error.code).toBe('bad-request');
    });
});

describe('a request refused at a place that says more', () => {
    const named = z.object({
        name: z
            .string()
            .min(2, { error: 'short' })
            .regex(/^[a-z]+$/u),
        age: z.number(),
    });
    const told = [
        { path: ['name'], message: 'short', code: 'ws-url-invalid' },
        { path: ['name'], code: 'ws-url-scheme' },
    ] as const;

    function codeOf(raw: unknown): string {
        const answer = checkedRequest(named, raw, told);

        return answer.ok ? '' : answer.error.code;
    }

    it('takes the code of the first place, and message, the refusal is at', () => {
        expect(codeOf({ name: 'a', age: 1 })).toBe('ws-url-invalid');
        expect(codeOf({ name: 'AB', age: 1 })).toBe('ws-url-scheme');
    });

    it('stays a bad request anywhere else', () => {
        expect(codeOf({ name: 'ab', age: 'uno' })).toBe('bad-request');
    });
});
