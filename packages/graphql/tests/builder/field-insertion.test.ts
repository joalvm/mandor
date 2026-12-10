import { Kind, parse, type SelectionSetNode } from 'graphql';
import { describe, expect, it } from 'vitest';

import { insertionIn, type InsertionContext } from '../../src/builder/field-insertion.js';
import { applyTextEdits } from '../../src/builder/text-edits.js';
import { lines } from '../support/builder-text.js';

function rootSet(query: string): SelectionSetNode {
    const [operation] = parse(query).definitions;

    if (operation?.kind !== Kind.OPERATION_DEFINITION) {
        throw new Error('The fixture is not an operation');
    }

    return operation.selectionSet;
}

function contextOf(text: string, field: string): InsertionContext {
    return { text, layout: { eol: '\n', unit: '  ' }, field: { text: field, leaf: true } };
}

describe('bringing a field into a set', () => {
    it('finds the field already there and adds nothing', () => {
        const text = '{ hero { n: name } }';
        const insertion = insertionIn(
            contextOf(text, 'name'),
            rootSet(text),
            [{ field: 'hero' }],
            'name',
        );

        expect(insertion.edits).toEqual([]);
        expect(insertion.found?.alias?.value).toBe('n');
    });

    it('follows the first selection of each step when there are several', () => {
        const text = lines(
            '{',
            '  a: hero {',
            '    id',
            '  }',
            '  b: hero {',
            '    id',
            '  }',
            '}',
        );
        const insertion = insertionIn(
            contextOf(text, 'name'),
            rootSet(text),
            [{ field: 'hero' }],
            'name',
        );

        expect(applyTextEdits(text, insertion.edits)).toBe(
            lines(
                '{',
                '  a: hero {',
                '    id',
                '    name',
                '  }',
                '  b: hero {',
                '    id',
                '  }',
                '}',
            ),
        );
        expect(insertion.found).toBeUndefined();
    });

    it('adds a missing fragment one unit past the indentation of its set', () => {
        const text = '{ hero { id } }';
        const insertion = insertionIn(
            contextOf(text, 'primaryFunction'),
            rootSet(text),
            [{ field: 'hero' }, { on: 'Droid' }],
            'primaryFunction',
        );

        expect(applyTextEdits(text, insertion.edits)).toBe(
            lines('{ hero { id', '  ... on Droid {', '    primaryFunction', '  }', '} }'),
        );
    });
});
