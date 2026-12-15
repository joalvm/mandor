import { ImportOtherAppError } from '@mandor/interop-core';
import { FormatVersionError } from '@mandor/schema';
import { describe, expect, it } from 'vitest';

import { MandorParseError } from '../../../src/mandor/document/mandor-parse-error.js';
import { parseMandorDocument } from '../../../src/mandor/document/parse-mandor-document.js';
import { fixtureText } from '../support/sample-workspace.js';

const MINIMAL = 'mandor: workspace\nformatVersion: 1\napp: sync\nworkspace:\n  name: Tienda\n';

/** The error the reader throws for a text; a text it reads is a failure of the test. */
function parseError(text: string): MandorParseError {
    try {
        parseMandorDocument(text, 'sync');
    } catch (error) {
        if (error instanceof MandorParseError) {
            return error;
        }

        throw error;
    }

    throw new Error('the text was read');
}

/** What a call throws, so a test can look at all of it. */
function catchError(call: () => unknown): unknown {
    try {
        call();
    } catch (error) {
        return error;
    }

    throw new Error('the call did not throw');
}

describe('parseMandorDocument', () => {
    it('reads a bundle whole, with what it left out filled in', () => {
        const bundle = parseMandorDocument(MINIMAL, 'sync');

        expect(bundle.workspace).toEqual({ name: 'Tienda', variables: [] });
        expect(bundle.collections).toEqual([]);
        expect(bundle.connections).toEqual([]);
    });

    it('reads the sample of each app as its own', () => {
        const sync = parseMandorDocument(fixtureText('sync-workspace.mandor.yaml'), 'sync');
        const async = parseMandorDocument(fixtureText('async-workspace.mandor.yaml'), 'async');

        expect(sync.collections[0]?.folders[0]?.items[0]?.name).toBe('borrarMascota');
        expect(async.connections[0]?.id).toBe('pedidos');
    });

    it('refuses a text that is not a workspace, whatever else it is', () => {
        expect(() => parseMandorDocument('openapi: 3.1.0\n', 'sync')).toThrow(MandorParseError);
        expect(() => parseMandorDocument('not yaml: [', 'sync')).toThrow(MandorParseError);
    });

    /** A person who wrote the file by hand needs the place the text stops reading, not line 1. */
    it('says where a text that does not read as YAML stops reading, and why', () => {
        const text = ['mandor: workspace', 'formatVersion: 2', 'app: sync', 'workspace: [a', ''];
        const error = catchError(() => parseMandorDocument(text.join('\n'), 'sync'));

        expect(error).toBeInstanceOf(MandorParseError);

        const [problem, ...others] = (error as MandorParseError).located;

        expect(others).toEqual([]);
        expect(problem).toMatchObject({ path: '', line: 5, column: 1 });
        expect(problem?.message).toMatch(/^The file is not valid YAML: Flow sequence/u);
    });

    /** JSON reads a key written twice where YAML stops: the file read, and it is no workspace. */
    it.each(['openapi: 3.1.0\n', '{"a": 1, "a": 2}'])(
        'keeps saying a file that reads, and is no workspace, is not one: %s',
        (text) => {
            const error = catchError(() => parseMandorDocument(text, 'sync'));

            expect((error as MandorParseError).located).toEqual([]);
            expect((error as MandorParseError).problems).toEqual([
                'This is not a Mandor workspace file',
            ]);
        },
    );

    it.each([3, 99])(
        'refuses the later format version %s as newer, instead of reading part of it',
        (version) => {
            const text = MINIMAL.replace('formatVersion: 1', `formatVersion: ${String(version)}`);

            expect(() => parseMandorDocument(text, 'sync')).toThrow(FormatVersionError);
        },
    );

    /** Updating would not read it either: the file is wrong, and says so at its version. */
    it.each(['0', '-1', '1.5', '.nan'])(
        'refuses the format version %s as a wrong file, not a newer one',
        (version) => {
            const text = MINIMAL.replace('formatVersion: 1', `formatVersion: ${version}`);

            expect(() => parseMandorDocument(text, 'sync')).toThrow(MandorParseError);
            expect(() => parseMandorDocument(text, 'sync')).toThrow(/formatVersion: /u);
        },
    );

    it('says where the bundle is wrong, by the path of the field', () => {
        const text = MINIMAL.replace('name: Tienda', 'name: " "');

        expect(() => parseMandorDocument(text, 'sync')).toThrow(MandorParseError);
        expect(() => parseMandorDocument(text, 'sync')).toThrow(/workspace\.name/);
    });

    it('says where the bundle is wrong, by the line and the column of the field', () => {
        const error = parseError(MINIMAL.replace('name: Tienda', 'name: " "'));

        expect(error.located).toHaveLength(1);
        expect(error.located[0]).toMatchObject({ path: 'workspace.name', line: 5, column: 9 });
        expect(error.problems[0]?.startsWith('line 5, column 9: workspace.name: ')).toBe(true);
    });

    it('refuses a bundle of the other app and says which app it belongs to', () => {
        expect(() => parseMandorDocument(MINIMAL, 'async')).toThrow(ImportOtherAppError);
        expect(() => parseMandorDocument(MINIMAL, 'async')).toThrow(/sync/);
    });

    it('asks for the version before it asks for the rest', () => {
        const text = 'mandor: workspace\nformatVersion: 3\napp: nowhere\n';

        expect(() => parseMandorDocument(text, 'sync')).toThrow(FormatVersionError);
    });
});
