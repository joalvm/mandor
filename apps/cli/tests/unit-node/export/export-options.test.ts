import { describe, expect, it } from 'vitest';

import { UsageError } from '../../../src/cli/usage-error.js';
import { exportOptions } from '../../../src/export/export-options.js';

describe('the options of mandor export', () => {
    it('reads what to take out, in which format, and where it goes', () => {
        expect(
            exportOptions([
                'Payments/Orders',
                '--format',
                'openapi',
                '--tags',
                'a,b',
                '--tags',
                'c',
                '--exclude-tags',
                'slow',
                '--out',
                'openapi.yaml',
                '--repo',
                'one',
                '--repo',
                'two',
                '--origin',
                'Work',
            ]),
        ).toEqual({
            address: 'Payments/Orders',
            id: null,
            format: 'openapi',
            tags: ['a', 'b', 'c'],
            excludeTags: ['slow'],
            out: 'openapi.yaml',
            repos: ['one', 'two'],
            origin: 'Work',
            help: false,
        });
    });

    it('reads an id in place of an address', () => {
        expect(exportOptions(['--id', 'payments/orders', '--format', 'postman'])).toMatchObject({
            address: null,
            id: 'payments/orders',
        });
    });

    it('asks for the format, and names the ones that are written', () => {
        expect(() => exportOptions(['Payments'])).toThrow(UsageError);
        expect(() => exportOptions(['Payments'])).toThrow(
            'Name the format to write with --format: openapi, postman, insomnia, bruno, mandor, asyncapi.',
        );
    });

    it('needs no format to print its help', () => {
        expect(exportOptions(['--help'])).toMatchObject({ help: true, format: '' });
        expect(exportOptions(['-h']).help).toBe(true);
    });

    it('takes one address, and no option it does not know', () => {
        expect(() => exportOptions(['A', 'B', '--format', 'openapi'])).toThrow(
            'export takes one address, not 2: quote one that has spaces.',
        );
        expect(() => exportOptions(['A', '--format', 'openapi', '--nope'])).toThrow(UsageError);
    });
});
