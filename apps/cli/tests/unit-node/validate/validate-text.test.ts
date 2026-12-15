import { describe, expect, it } from 'vitest';

import { validateText } from '../../../src/validate/validate-text.js';
import type { FileProblem, FileReport } from '../../../src/validate/workspace-file-report.js';
import { captured } from '../support/test-io.js';

function reportOf(...problems: FileProblem[]): FileReport {
    return {
        reportVersion: 1,
        valid: problems.every(({ severity }) => severity !== 'error'),
        formatVersion: 1,
        app: 'sync',
        problems,
    };
}

const ERROR: FileProblem = {
    severity: 'error',
    path: 'collections.0.items.0.kind',
    message: 'Invalid option',
    line: 9,
    column: 21,
};
const WARNING: FileProblem = {
    severity: 'warning',
    path: 'workspace.owner',
    message: 'Unknown key',
    line: 7,
    column: 5,
};

describe('validateText', () => {
    it('says a file with nothing to tell is valid', () => {
        expect(validateText('shop.mandor.yaml', reportOf(), captured())).toBe(
            'shop.mandor.yaml is valid.\n',
        );
    });

    it('puts each problem on a line with where it is, how serious, which field and what', () => {
        expect(validateText('shop.mandor.yaml', reportOf(ERROR, WARNING), captured())).toBe(
            [
                'shop.mandor.yaml:9:21  error  collections.0.items.0.kind  Invalid option',
                'shop.mandor.yaml:7:5  warning  workspace.owner  Unknown key',
                'shop.mandor.yaml has 1 error and 1 warning.',
                '',
            ].join('\n'),
        );
    });

    it('counts several of each, and says a valid file that has warnings is valid with them', () => {
        const several = validateText(
            'a.yaml',
            reportOf(ERROR, ERROR, WARNING, WARNING),
            captured(),
        );

        expect(several.endsWith('a.yaml has 2 errors and 2 warnings.\n')).toBe(true);
        expect(validateText('a.yaml', reportOf(WARNING, WARNING), captured())).toMatch(
            /\na\.yaml is valid, with 2 warnings\.\n$/u,
        );
        expect(validateText('a.yaml', reportOf(WARNING), captured())).toMatch(
            /\na\.yaml is valid, with 1 warning\.\n$/u,
        );
        expect(validateText('a.yaml', reportOf(ERROR), captured())).toMatch(
            /\na\.yaml has 1 error\.\n$/u,
        );
    });

    it('names the file itself where a problem has no field', () => {
        const text = validateText(
            'a.yaml',
            reportOf({ ...ERROR, path: '', line: 1, column: 1 }),
            captured(),
        );

        expect(text.split('\n')[0]).toBe('a.yaml:1:1  error  (file)  Invalid option');
    });

    it('paints an error red, a warning yellow and the place dim, and nothing outside a terminal', () => {
        const out = captured();

        validateText('a.yaml', reportOf(ERROR, WARNING), out);

        expect(out.tones).toEqual(
            expect.arrayContaining([
                ['red', 'error'],
                ['yellow', 'warning'],
                ['dim', 'a.yaml:9:21'],
            ]),
        );
    });
});
