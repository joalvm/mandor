import { describe, expect, it } from 'vitest';

import { csharpCommandOf } from '../../src/snippet/csharp-command.js';
import type { SnippetRequest } from '../../src/snippet/snippet-request.js';

const get: SnippetRequest = {
    method: 'GET',
    url: 'https://h.example.test/s?q=a%20b',
    headers: [['Accept', 'application/json']],
    body: { type: 'none' },
};

const SEND = [
    '',
    'using (var response = await client.SendAsync(request))',
    '{',
    '    response.EnsureSuccessStatusCode();',
    '    var body = await response.Content.ReadAsStringAsync();',
    '    Console.WriteLine(body);',
    '}',
];

/** The program around the properties of the request message. */
function programOf(method: string, url: string, properties: string[]): string {
    return [
        'using System.Net.Http.Headers;',
        '',
        'var client = new HttpClient();',
        'var request = new HttpRequestMessage',
        '{',
        `    Method = new HttpMethod(${method}),`,
        `    RequestUri = new Uri(${url}),`,
        ...properties,
        '};',
        ...SEND,
    ].join('\n');
}

describe('the C# a request is copied as', () => {
    it('writes a GET with its headers and nothing else', () => {
        expect(csharpCommandOf(get)).toBe(
            programOf('"GET"', '"https://h.example.test/s?q=a%20b"', [
                '    Headers =',
                '    {',
                '        { "Accept", "application/json" },',
                '    },',
            ]),
        );
    });

    it('writes no Headers block when the request has none', () => {
        expect(csharpCommandOf({ ...get, headers: [] })).toBe(
            programOf('"GET"', '"https://h.example.test/s?q=a%20b"', []),
        );
    });

    /**
     * A collection pulled from someone else names the headers. A name that closes the literal
     * runs what follows when the copied program does: every string goes through one writer that
     * escapes the quote, the backslash and every control character.
     */
    it('keeps a hostile header name and a value ending in a backslash inside their literals', () => {
        const code = csharpCommandOf({
            ...get,
            headers: [
                ['x"); evil("', 'v'],
                ['X-Tail', 'ends\\'],
            ],
        });

        expect(code).toBe(
            programOf('"GET"', '"https://h.example.test/s?q=a%20b"', [
                '    Headers =',
                '    {',
                String.raw`        { "x\"); evil(\"", "v" },`,
                String.raw`        { "X-Tail", "ends\\" },`,
                '    },',
            ]),
        );
    });

    it('escapes the method and the URL too', () => {
        const code = csharpCommandOf({
            ...get,
            method: 'G"E\\T',
            url: 'https://h.example.test/"\\',
            headers: [],
        });

        expect(code).toBe(
            programOf(String.raw`"G\"E\\T"`, String.raw`"https://h.example.test/\"\\"`, []),
        );
    });

    it('sends a text body as typed, with its content type parsed whole', () => {
        const code = csharpCommandOf({
            ...get,
            method: 'POST',
            headers: [],
            body: {
                type: 'text',
                contentType: 'application/json; charset=utf-8',
                text: '{"a":1}',
            },
        });

        expect(code).toBe(
            programOf('"POST"', '"https://h.example.test/s?q=a%20b"', [
                String.raw`    Content = new StringContent("{\"a\":1}")`,
                '    {',
                '        Headers =',
                '        {',
                '            ContentType = MediaTypeHeaderValue.Parse("application/json; charset=utf-8"),',
                '        },',
                '    },',
            ]),
        );
    });

    it('puts the Content-Type of the request on the content, not among the headers', () => {
        const code = csharpCommandOf({
            ...get,
            method: 'POST',
            headers: [
                ['content-type', 'application/vnd.api+json'],
                ['Content-Length', '7'],
                ['X-A', '1'],
            ],
            body: { type: 'text', contentType: 'text/plain', text: 'abc' },
        });

        expect(code).toBe(
            programOf('"POST"', '"https://h.example.test/s?q=a%20b"', [
                '    Headers =',
                '    {',
                '        { "X-A", "1" },',
                '    },',
                '    Content = new StringContent("abc")',
                '    {',
                '        Headers =',
                '        {',
                '            ContentType = MediaTypeHeaderValue.Parse("application/vnd.api+json"),',
                '        },',
                '    },',
            ]),
        );
    });

    it('writes a line break, a tab and the control characters as escapes', () => {
        const code = csharpCommandOf({
            ...get,
            method: 'POST',
            headers: [],
            body: {
                type: 'text',
                contentType: 'text/plain',
                text: 'line1\nline2\r\tend\0\u0001\u007f\u0085\u2028',
            },
        });

        expect(code).toContain(
            String.raw`    Content = new StringContent("line1\nline2\r\tend\0\u0001\u007f\u0085\u2028")`,
        );
    });

    it('keeps accents and astral characters as they are', () => {
        const code = csharpCommandOf({
            ...get,
            method: 'POST',
            headers: [],
            body: { type: 'text', contentType: 'text/plain', text: 'ñ\u{1F600}' },
        });

        expect(code).toContain('    Content = new StringContent("ñ\u{1F600}")');
    });

    it('sends a urlencoded body as pairs, a name given twice kept twice', () => {
        const code = csharpCommandOf({
            ...get,
            method: 'PUT',
            headers: [],
            body: {
                type: 'urlencoded',
                fields: [
                    ['a', '1'],
                    ['a', 'say "hi"'],
                    ['b"\\', 'x y'],
                ],
            },
        });

        expect(code).toBe(
            programOf('"PUT"', '"https://h.example.test/s?q=a%20b"', [
                '    Content = new FormUrlEncodedContent(new List<KeyValuePair<string, string>>',
                '    {',
                '        new KeyValuePair<string, string>("a", "1"),',
                String.raw`        new KeyValuePair<string, string>("a", "say \"hi\""),`,
                String.raw`        new KeyValuePair<string, string>("b\"\\", "x y"),`,
                '    }),',
            ]),
        );
    });

    it('keeps the Content-Type a urlencoded request set itself', () => {
        const code = csharpCommandOf({
            ...get,
            method: 'POST',
            headers: [['Content-Type', 'application/x-www-form-urlencoded; charset=utf-8']],
            body: { type: 'urlencoded', fields: [['a', '1']] },
        });

        expect(code).toBe(
            programOf('"POST"', '"https://h.example.test/s?q=a%20b"', [
                '    Content = new FormUrlEncodedContent(new List<KeyValuePair<string, string>>',
                '    {',
                '        new KeyValuePair<string, string>("a", "1"),',
                '    })',
                '    {',
                '        Headers =',
                '        {',
                '            ContentType = MediaTypeHeaderValue.Parse("application/x-www-form-urlencoded; charset=utf-8"),',
                '        },',
                '    },',
            ]),
        );
    });

    it('sends a form with each file opened from its path, and never a boundary of its own', () => {
        const code = csharpCommandOf({
            ...get,
            method: 'POST',
            headers: [['Content-Type', 'multipart/form-data; boundary=x']],
            body: {
                type: 'form',
                fields: [
                    { name: 'a', value: '1', kind: 'text' },
                    { name: 'doc', value: 'C:\\in\\report.pdf', kind: 'file' },
                    { name: 'pic', value: 'img/me.png', kind: 'file' },
                ],
            },
        });

        expect(code).toBe(
            programOf('"POST"', '"https://h.example.test/s?q=a%20b"', [
                '    Content = new MultipartFormDataContent',
                '    {',
                '        { new StringContent("1"), "a" },',
                String.raw`        { new StreamContent(File.OpenRead("C:\\in\\report.pdf")), "doc", "report.pdf" },`,
                '        { new StreamContent(File.OpenRead("img/me.png")), "pic", "me.png" },',
                '    },',
            ]),
        );
    });

    it('keeps a hostile form name, value, path and file name inside their literals', () => {
        const code = csharpCommandOf({
            ...get,
            method: 'POST',
            headers: [],
            body: {
                type: 'form',
                fields: [
                    { name: 'n"); evil("', value: 'two\nlines', kind: 'text' },
                    { name: 'f', value: 'dir/we"ird\\na"me.txt', kind: 'file' },
                ],
            },
        });

        expect(code).toBe(
            programOf('"POST"', '"https://h.example.test/s?q=a%20b"', [
                '    Content = new MultipartFormDataContent',
                '    {',
                String.raw`        { new StringContent("two\nlines"), "n\"); evil(\"" },`,
                String.raw`        { new StreamContent(File.OpenRead("dir/we\"ird\\na\"me.txt")), "f", "na\"me.txt" },`,
                '    },',
            ]),
        );
    });
});
