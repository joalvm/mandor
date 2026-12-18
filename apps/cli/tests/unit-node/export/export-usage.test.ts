import { describe, expect, it } from 'vitest';

import { EXPORT_USAGE } from '../../../src/export/export-usage.js';

describe('the help of mandor export', () => {
    it('names the format it needs, and the formats each app writes', () => {
        const text = EXPORT_USAGE.replace(/\s+/gu, ' ');

        expect(text).toContain('--format <format> The format to write (required).');
        expect(text).toContain('Request writes openapi, postman, insomnia, bruno and mandor;');
        expect(text).toContain('Realtime writes asyncapi, insomnia, bruno and mandor');
    });

    it('says the value of a secret is never in the document, and lists its exit codes', () => {
        expect(EXPORT_USAGE).toContain('secret is never in the document');
        expect(EXPORT_USAGE).toMatch(/\n {2}0 {4}the document was written/u);
        expect(EXPORT_USAGE).toMatch(/\n {2}130 /u);
    });
});
