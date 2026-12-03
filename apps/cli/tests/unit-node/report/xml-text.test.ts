import { describe, expect, it } from 'vitest';

import { xmlAttribute, xmlText } from '../../../src/report/xml-text.js';

describe('text written into XML', () => {
    it('escapes what XML reads as markup', () => {
        expect(xmlText(`a < b & "c" 'd' > e`)).toBe(
            'a &lt; b &amp; &quot;c&quot; &apos;d&apos; &gt; e',
        );
    });

    it('keeps the breaks and tabs of an element, and writes those of an attribute as references', () => {
        expect(xmlText('a\nb\r\tc')).toBe('a\nb\r\tc');
        expect(xmlAttribute('a\nb\r\tc & d')).toBe('a&#10;b&#13;&#9;c &amp; d');
    });

    /** One such character breaks the whole file a CI reads, so it is dropped. */
    it('drops what XML 1.0 cannot hold, keeping the rest of unicode', () => {
        expect(xmlText('a\u0000b\u001Fc￾d\uD800e')).toBe('abcde');
        expect(xmlAttribute('ñ — 😀')).toBe('ñ — 😀');
    });
});
