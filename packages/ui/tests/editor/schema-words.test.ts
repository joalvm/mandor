import { describe, expect, it } from 'vitest';

import type { EditorDiagnostic } from '../../src/editor/editor-diagnostic.js';
import { withSchemaWords } from '../../src/editor/schema-words.js';

const SAID = 'No se comprueba';
const SCHEMA = '{"pattern": "^(a|aa){1,40}$"}';

describe('the words a schema editor says', () => {
    it('warns over each pattern no check reads, in the words of the mounter', () => {
        const check = withSchemaWords({}, { uncheckedPattern: SAID }).check;

        expect(check?.(SCHEMA)).toEqual([{ from: 12, to: 28, message: SAID, severity: 'warning' }]);
    });

    it('adds them to the marks the mounter already checks', () => {
        const own: EditorDiagnostic = { from: 0, to: 1, message: 'own', severity: 'error' };
        const options = withSchemaWords(
            { check: () => [own], wordWrap: 'on' },
            { uncheckedPattern: SAID },
        );

        expect(options.wordWrap).toBe('on');
        expect(options.check?.(SCHEMA)).toEqual([
            own,
            { from: 12, to: 28, message: SAID, severity: 'warning' },
        ]);
    });

    it('hands the editor what each word of the standard means', () => {
        const docs = () => 'Las propiedades que el objeto debe tener.';
        const options = withSchemaWords({ wordWrap: 'on' }, { docs });

        expect(options).toEqual({ schemaDocs: docs, wordWrap: 'on' });
    });

    /** A pane that edits a payload has no words for it, and its options stay as they came. */
    it('leaves the options alone without words to say', () => {
        const options = { wordWrap: 'on' as const };

        expect(withSchemaWords(options, {})).toBe(options);
    });
});
