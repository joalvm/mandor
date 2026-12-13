import type { SnippetBody, SnippetRequest } from './snippet-request.js';
import { urlencodedOf } from './urlencoded-of.js';

type BodyOf<T extends SnippetBody['type']> = Extract<SnippetBody, { type: T }>;
type Header = [string, string];
type FormField = BodyOf<'form'>['fields'][number];

/** What the request kept of its own about the wire: whole seconds, and whether to trust any cert. */
export type GoOptions = { timeoutSeconds: number | undefined; insecureSkipVerify: boolean };

/**
 * What a body adds: imports, lines before the request, what the request reads (`nil` for none),
 * the headers it keeps, and the lines that come after the headers.
 */
type Written = {
    imports: string[];
    lines: string[];
    payload: string;
    headers: Header[];
    after: string[];
};

/** The client the call goes through: what it imports, the blocks that build it, its name. */
type Client = { imports: string[]; blocks: string[][]; name: string };

const URLENCODED = 'application/x-www-form-urlencoded';

/** What a Go literal cannot hold as it came; every other control character goes as `\xNN`. */
const ESCAPES: Readonly<Partial<Record<string, string>>> = {
    '\\': '\\\\',
    '"': '\\"',
    '\n': '\\n',
    '\r': '\\r',
    '\t': '\\t',
    // The compiler refuses a byte order mark inside source, even inside a string.
    '﻿': '\\ufeff',
};

function escapedChar(char: string): string {
    const code = char.codePointAt(0) ?? 0;

    return (
        ESCAPES[char] ??
        (code < 0x20 || code === 0x7f ? `\\x${code.toString(16).padStart(2, '0')}` : char)
    );
}

/**
 * A Go interpreted string literal: backslash and quote escaped, and every control character as
 * `\n`, `\r`, `\t` or `\xNN`, so a value of a collection someone else wrote never closes it. JSON
 * comes close but leaves DEL and the byte order mark as they came and writes a lone surrogate as
 * `\ud800`, which Go refuses; here that becomes U+FFFD, as the file the code is saved to would.
 */
function quote(text: string): string {
    return `"${Array.from(text.toWellFormed(), escapedChar).join('')}"`;
}

function isContentType([name]: Header): boolean {
    return name.toLowerCase() === 'content-type';
}

/** A body says what it is unless the request already did. */
function withContentType(headers: Header[], contentType: string): Header[] {
    return headers.some(isContentType) ? headers : [...headers, ['Content-Type', contentType]];
}

/** The name a file goes by in the form: the last segment of its path, on any system. */
function fileNameOf(path: string): string {
    return path.slice(Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\')) + 1);
}

/** A text goes as typed; a file is opened from the path the field names and copied in. */
const LINES_OF_FIELD: Readonly<
    Record<FormField['kind'], (field: FormField, index: number) => string[]>
> = {
    text: ({ name, value }) => [`_ = writer.WriteField(${quote(name)}, ${quote(value)})`],
    file: ({ name, value }, index) => [
        `file${String(index)}, _ := os.Open(${quote(value)})`,
        `defer file${String(index)}.Close()`,
        `part${String(index)}, _ := writer.CreateFormFile(${quote(name)}, ${quote(fileNameOf(value))})`,
        `_, _ = io.Copy(part${String(index)}, file${String(index)})`,
    ],
};

function formImports(fields: FormField[]): string[] {
    const imports = ['bytes', 'mime/multipart'];

    return fields.some((field) => field.kind === 'file') ? [...imports, 'os'] : imports;
}

/** The writer chooses the boundary, so the type of the request goes out of the headers. */
const WRITTEN_OF_BODY: {
    [T in SnippetBody['type']]: (body: BodyOf<T>, headers: Header[]) => Written;
} = {
    none: (_body, headers) => ({ imports: [], lines: [], payload: 'nil', headers, after: [] }),
    text: (body, headers) => ({
        imports: ['strings'],
        lines: [`payload := strings.NewReader(${quote(body.text)})`],
        payload: 'payload',
        headers: withContentType(headers, body.contentType),
        after: [],
    }),
    urlencoded: (body, headers) => ({
        imports: ['strings'],
        lines: [`payload := strings.NewReader(${quote(urlencodedOf(body.fields))})`],
        payload: 'payload',
        headers: withContentType(headers, URLENCODED),
        after: [],
    }),
    form: (body, headers) => ({
        imports: formImports(body.fields),
        lines: [
            'payload := &bytes.Buffer{}',
            'writer := multipart.NewWriter(payload)',
            '',
            ...body.fields.flatMap((field, index) => LINES_OF_FIELD[field.kind](field, index)),
            '',
            '_ = writer.Close()',
        ],
        payload: 'payload',
        headers: headers.filter((header) => !isContentType(header)),
        after: ['req.Header.Add("Content-Type", writer.FormDataContentType())'],
    }),
};

function writtenOf<T extends SnippetBody['type']>(
    type: T,
    body: BodyOf<T>,
    headers: Header[],
): Written {
    return WRITTEN_OF_BODY[type](body, headers);
}

/** A timeout of zero is no timeout in Go, and so is one the request did not set. */
function timeoutFields(seconds: number | undefined): [string, string][] {
    return seconds !== undefined && Number.isInteger(seconds) && seconds > 0
        ? [['Timeout', `${String(seconds)} * time.Second`]]
        : [];
}

/** The fields of a composite literal, their values lined up as gofmt does. */
function alignedFields(fields: [string, string][]): string[] {
    const width = Math.max(...fields.map(([key]) => key.length)) + 2;

    return fields.map(([key, value]) => `\t${`${key}:`.padEnd(width)}${value},`);
}

/** The default transport, cloned so its proxy and its limits stay, with the check turned off. */
const INSECURE_TRANSPORT = [
    'transport := http.DefaultTransport.(*http.Transport).Clone()',
    'transport.TLSClientConfig = &tls.Config{InsecureSkipVerify: true}',
];

const TRANSPORT_FIELD: [string, string] = ['Transport', 'transport'];

/** The default client unless an option asks for more than it does. */
function clientOf({ timeoutSeconds, insecureSkipVerify }: GoOptions): Client {
    const timeout = timeoutFields(timeoutSeconds);
    const fields = [...timeout, ...(insecureSkipVerify ? [TRANSPORT_FIELD] : [])];

    if (fields.length === 0) {
        return { imports: [], blocks: [], name: 'http.DefaultClient' };
    }

    return {
        imports: [
            ...(timeout.length === 0 ? [] : ['time']),
            ...(insecureSkipVerify ? ['crypto/tls'] : []),
        ],
        blocks: [
            ...(insecureSkipVerify ? [INSECURE_TRANSPORT] : []),
            ['client := &http.Client{', ...alignedFields(fields), '}'],
        ],
        name: 'client',
    };
}

/** Go refuses an import the program does not use, so each one is there for a reason. */
function importBlock(imports: string[]): string {
    const names = [...new Set(['fmt', 'io', 'net/http', ...imports])].sort();

    return ['import (', ...names.map((name) => `\t"${name}"`), ')'].join('\n');
}

function indented(lines: string[]): string {
    return lines.map((line) => (line === '' ? line : `\t${line}`)).join('\n');
}

/**
 * The request as Go's standard library, written here rather than by the snippet library: the
 * library puts the name of a header between quotes as it came, and one with a quote in it closes
 * the literal and runs what follows.
 */
export function goCommandOf(request: SnippetRequest, options: GoOptions): string {
    const written = writtenOf(request.body.type, request.body, request.headers);
    const client = clientOf(options);
    const blocks = [
        ...client.blocks,
        [`url := ${quote(request.url)}`],
        written.lines,
        [`req, _ := http.NewRequest(${quote(request.method)}, url, ${written.payload})`],
        [
            ...written.headers.map(
                ([name, value]) => `req.Header.Add(${quote(name)}, ${quote(value)})`,
            ),
            ...written.after,
        ],
        [`res, _ := ${client.name}.Do(req)`],
        ['defer res.Body.Close()', 'body, _ := io.ReadAll(res.Body)'],
        ['fmt.Println(string(body))'],
    ];

    return [
        'package main',
        '',
        importBlock([...client.imports, ...written.imports]),
        '',
        'func main() {',
        blocks
            .filter((block) => block.length > 0)
            .map(indented)
            .join('\n\n'),
        '}',
    ].join('\n');
}
