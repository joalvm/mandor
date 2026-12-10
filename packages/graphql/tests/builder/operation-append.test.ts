import { parse } from 'graphql';
import { describe, expect, it } from 'vitest';

import { appendedOperation } from '../../src/builder/operation-append.js';
import { applyTextEdits } from '../../src/builder/text-edits.js';
import { lines } from '../support/builder-text.js';

function append(text: string, header = ''): { text: string; operationName: string } {
    const context = {
        text,
        layout: { eol: '\r\n', unit: '\t' },
        field: { text: 'stars', leaf: true },
    };
    const appended = appendedOperation(context, parse(text), {
        operation: 'mutation',
        parents: [{ field: 'rate' }],
        header,
    });

    return { text: applyTextEdits(text, appended.edits), operationName: appended.operationName };
}

describe('adding an operation', () => {
    it('writes it after the last token, with the layout given, past trailing blanks and commas', () => {
        expect(append('mutation Mutation1 { a } , \n\n', '($id: ID!)')).toEqual({
            text: 'mutation Mutation1 { a }\r\n\r\nmutation Mutation2($id: ID!) {\r\n\trate {\r\n\t\tstars\r\n\t}\r\n} , \n\n',
            operationName: 'Mutation2',
        });
    });

    it('keeps a comment that closes the document before the new operation', () => {
        expect(append(lines('query Q { a }', '# end')).text).toBe(
            'query Q { a }\n# end\r\n\r\nmutation Mutation1 {\r\n\trate {\r\n\t\tstars\r\n\t}\r\n}',
        );
    });

    it('names a lone anonymous operation with a directive after its keyword', () => {
        expect(append('query @live { a }').text).toBe(
            'query Query1 @live { a }\r\n\r\nmutation Mutation1 {\r\n\trate {\r\n\t\tstars\r\n\t}\r\n}',
        );
    });
});
