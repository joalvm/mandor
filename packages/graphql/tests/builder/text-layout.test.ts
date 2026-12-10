import { describe, expect, it } from 'vitest';

import { layoutOf } from '../../src/builder/text-layout.js';
import { lines } from '../support/builder-text.js';

describe('the layout of a text', () => {
    it('falls back to two spaces and \\n when nothing is indented', () => {
        expect(layoutOf('')).toEqual({ eol: '\n', unit: '  ' });
        expect(layoutOf('{ a }')).toEqual({ eol: '\n', unit: '  ' });
    });

    it('takes the narrowest run of spaces as the unit', () => {
        expect(layoutOf(lines('{', '    a {', '        b', '    }', '}'))).toEqual({
            eol: '\n',
            unit: '    ',
        });
    });

    it('takes a tab when the text indents with tabs', () => {
        expect(layoutOf('{\r\n\ta\r\n}')).toEqual({ eol: '\r\n', unit: '\t' });
    });

    it('ignores lines that hold only blanks', () => {
        expect(layoutOf(lines('{', ' ', '   a', '}'))).toEqual({ eol: '\n', unit: '   ' });
    });

    it('measures the spaces of a text that mixes them with tabs, once a tab is not first', () => {
        expect(layoutOf(lines('{', '   a', '\tb', '}'))).toEqual({ eol: '\n', unit: '   ' });
    });
});
