import { parse } from 'graphql';
import { describe, expect, it } from 'vitest';

import {
    chosenOperation,
    currentOperation,
    operationDefinitionsOf,
} from '../../src/builder/operation-choice.js';

const DOCUMENT = parse(
    'query A { a } fragment F on Query { a } mutation B { b } query C { c } subscription D { d }',
);

describe('the operations of a document', () => {
    it('lists them in order, without the fragments', () => {
        expect(operationDefinitionsOf(DOCUMENT).map(({ name }) => name?.value)).toEqual([
            'A',
            'B',
            'C',
            'D',
        ]);
    });
});

describe('the operation in course', () => {
    it('is the one the name chooses', () => {
        expect(currentOperation(DOCUMENT, 'C')?.name?.value).toBe('C');
    });

    it('is the only one when the name chooses none', () => {
        const single = parse('{ a }');

        expect(currentOperation(single, undefined)).toBe(single.definitions[0]);
        expect(currentOperation(single, 'Gone')).toBe(single.definitions[0]);
    });

    it('is none among several when the name chooses none', () => {
        expect(currentOperation(DOCUMENT, undefined)).toBeUndefined();
        expect(currentOperation(DOCUMENT, 'Gone')).toBeUndefined();
    });
});

describe('the operation a click goes to', () => {
    it('is the one in course when it does what the click needs', () => {
        expect(chosenOperation(DOCUMENT, 'C', 'query')?.name?.value).toBe('C');
    });

    it('is else the first that does it', () => {
        expect(chosenOperation(DOCUMENT, 'C', 'mutation')?.name?.value).toBe('B');
        expect(chosenOperation(DOCUMENT, undefined, 'query')?.name?.value).toBe('A');
    });

    it('is none when no operation does it', () => {
        expect(chosenOperation(parse('{ a }'), undefined, 'subscription')).toBeUndefined();
    });
});
