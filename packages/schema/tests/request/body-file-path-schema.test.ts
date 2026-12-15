import { describe, expect, it } from 'vitest';

import { bodyFilePathSchema } from '../../src/request/body-file-path-schema.js';

describe('bodyFilePathSchema', () => {
    it.each([
        ['files/a.png', true],
        ['a.png', true],
        ['files/deep/name.bin', true],
        ['/etc/passwd', false],
        ['C:/x', false],
        ['../x', false],
        ['a/../../x', false],
        ['x/..', false],
        ['..', false],
        ['a..b/..c', true],
        ['files\\a.png', false],
        ['', false],
    ])('keeps %j when %j', (path, kept) => {
        expect(bodyFilePathSchema.safeParse(path).success).toBe(kept);
    });

    /** An import that refuses the file shows this message: the person never reads of a repo. */
    it.each(['/etc/passwd', 'a\\b.bin', '../x'])(
        'tells why %j is refused in words of the workspace',
        (path) => {
            const messages = bodyFilePathSchema
                .safeParse(path)
                .error?.issues.map(({ message }) => message);

            expect(messages).toHaveLength(1);
            expect(messages?.join()).not.toMatch(/\brepo\b/iu);
        },
    );
});
