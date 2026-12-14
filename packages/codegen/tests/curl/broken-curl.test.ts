import { curlParseSchema, type CurlInvalidReason } from '@mandor/schema';
import { describe, expect, it } from 'vitest';

import { curlRequestOf } from '../../src/curl/curl-request-of.js';

/** Commands as they get copied, whole: a person pastes them cut anywhere, and the reader must answer each cut. */
const WHOLE = {
    'a JSON post': `curl -X POST 'https://api.test/v1/a?x=1&y=2' -H 'accept: application/json' -u user:pass --data-raw '{"a":"b"}' --max-time 10 -L`,
    'a multipart form':
        'curl https://api.test/up -F "name=ana" -F "file=@photo.png;type=image/png" -b "a=b" -k',
    'a copy for cmd': [
        'curl ^"https://api.test/v1/a?x=1^&y=2^" ^',
        '  -H ^"accept: application/json^" ^',
        '  --data-raw ^"^{^\\^"a^\\^":^\\^"b^\\^"^}^"',
    ].join('\r\n'),
    'a copy for PowerShell':
        'curl.exe "https://api.test/v1/a" `\n  -H "accept: application/json" `\n  -d "a=b"',
    'a copy with continuations': "curl 'https://api.test/v1/a' \\\n  -H 'accept: x' \\\n  -d 'a=b'",
};

type NotARequest = readonly [string, string, CurlInvalidReason];

/** Text that curl would never read as a request, and the reason the reader gives. */
const NOT_A_REQUEST: readonly NotARequest[] = [
    ['nothing', '', 'notCurl'],
    ['only spaces', '  \n\t ', 'notCurl'],
    ['plain words', 'hello world', 'notCurl'],
    ['another tool', 'wget https://api.test/a', 'notCurl'],
    ['a JSON body', '{"a":1}', 'notCurl'],
    ['control bytes', '\u0000\u0001\u0002', 'notCurl'],
    ['no address', 'curl', 'noUrl'],
    ['only options', 'curl -s -L', 'noUrl'],
    ['a line break and nothing after it', 'curl \\', 'noUrl'],
    ['a backtick of PowerShell and nothing after it', 'curl.exe `', 'noUrl'],
    ['a header without its value', 'curl https://api.test -H', 'missingArgument'],
    ['a method without its value', 'curl https://api.test -X', 'missingArgument'],
    ['a user without its value', 'curl https://api.test -u', 'missingArgument'],
    ['a body without its value', 'curl https://api.test --data-raw', 'missingArgument'],
    ['a form field without its value', 'curl https://api.test -F', 'missingArgument'],
    ['a time without its value', 'curl https://api.test --max-time', 'missingArgument'],
    ['an option cut by a PowerShell line', 'curl.exe https://api.test -H `\n', 'missingArgument'],
];

/** Commands with a quote that never closes, or an escape with nothing to escape. */
const UNFINISHED = [
    "curl 'https://api.test",
    'curl "https://api.test',
    "curl https://api.test -H 'accept: x",
    "curl $'https://api.test",
    'curl https://api.test --data-raw "{\\"a\\"',
    'curl "https://api.test\\',
    "curl 'https://api.test' -d '",
    'curl ^"https://api.test',
];

/** What is wrong with the answer to a text, if anything: it must be a result of the schema, never a throw. */
function failureOf(text: string): string | undefined {
    try {
        return curlParseSchema.safeParse(curlRequestOf(text)).success
            ? undefined
            : 'answers outside the schema';
    } catch (error) {
        return `throws ${String(error)}`;
    }
}

function failuresOf(texts: readonly string[]): string[] {
    return texts.flatMap((text) => {
        const failure = failureOf(text);

        return failure === undefined ? [] : [`${JSON.stringify(text)} ${failure}`];
    });
}

/** The text cut at every place, the empty cut and the whole one included. */
function cutsOf(text: string): string[] {
    return Array.from({ length: text.length + 1 }, (_, at) => text.slice(0, at));
}

describe('a curl command somebody pasted broken', () => {
    it.each(Object.entries(WHOLE))('answers every cut of %s', (_name, text) => {
        expect(failuresOf(cutsOf(text))).toEqual([]);
    });

    it.each(NOT_A_REQUEST)('says invalid, and why, for %s', (_name, text, reason) => {
        expect(curlRequestOf(text)).toMatchObject({ kind: 'invalid', reason });
    });

    it('answers a quote that never closes', () => {
        expect(failuresOf(UNFINISHED)).toEqual([]);
    });
});
