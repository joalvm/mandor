import { joinedHeaders } from './joined-headers.js';
import type { SnippetBody, SnippetRequest } from './snippet-request.js';

type BodyOf<T extends SnippetBody['type']> = Extract<SnippetBody, { type: T }>;
type Header = [string, string];
type FormField = BodyOf<'form'>['fields'][number];

/** What a body adds: the lines that define it, the arguments that send it, and its headers. */
type Written = { lines: string[]; arguments: string[]; headers: Header[] };

const NAMED_ESCAPES: Readonly<Record<string, string>> = {
    '\\': '\\\\',
    '"': '\\"',
    '\n': '\\n',
    '\r': '\\r',
    '\t': '\\t',
};

const DELETE = 0x7f;
const SPACE = 0x20;

/** One character as it goes inside a Python literal: named, hex-escaped when a control, or as is. */
function escaped(char: string): string {
    const code = char.charCodeAt(0);

    return NAMED_ESCAPES[char] ?? (code < SPACE || code === DELETE ? hexOf(code) : char);
}

function hexOf(code: number): string {
    return `\\x${code.toString(16).padStart(2, '0')}`;
}

/**
 * A string as a Python literal, for every text of the request: the backslash goes first in the
 * table, then the quote and each control character, so a value of a collection someone else wrote
 * never closes the literal and never breaks its line.
 */
function quote(text: string): string {
    return `"${Array.from(text, escaped).join('')}"`;
}

const LAST_ASCII = 0x7f;

/**
 * A text past ASCII is sent as UTF-8 bytes: `requests` sends a `str` body as Latin-1, which
 * fails on anything beyond it and writes `é` as a byte no UTF-8 server reads.
 */
function encodedOf(text: string): string {
    return Array.from(text).some((char) => (char.codePointAt(0) ?? 0) > LAST_ASCII)
        ? '.encode("utf-8")'
        : '';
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

/** A text field has no file name, so the library sends it as a plain part; a file is opened. */
const PART_OF_FIELD: Readonly<Record<FormField['kind'], (field: FormField) => string>> = {
    text: ({ name, value }) => `(${quote(name)}, (None, ${quote(value)}))`,
    file: ({ name, value }) =>
        `(${quote(name)}, (${quote(fileNameOf(value))}, open(${quote(value)}, "rb")))`,
};

function listOf(name: string, items: string[]): string[] {
    return [`${name} = [`, ...items.map((item) => `    ${item},`), ']', ''];
}

/** The library writes the multipart header of a form itself, with its own boundary. */
const WRITTEN_OF_BODY: {
    [T in SnippetBody['type']]: (body: BodyOf<T>, headers: Header[]) => Written;
} = {
    none: (_body, headers) => ({ lines: [], arguments: [], headers }),
    text: (body, headers) => ({
        lines: [`payload = ${quote(body.text)}${encodedOf(body.text)}`, ''],
        arguments: ['data=payload'],
        headers: withContentType(headers, body.contentType),
    }),
    urlencoded: (body, headers) => ({
        lines: listOf(
            'payload',
            body.fields.map(([name, value]) => `(${quote(name)}, ${quote(value)})`),
        ),
        arguments: ['data=payload'],
        headers,
    }),
    form: (body, headers) => ({
        lines: listOf(
            'files',
            body.fields.map((field) => PART_OF_FIELD[field.kind](field)),
        ),
        arguments: ['files=files'],
        headers: headers.filter((header) => !isContentType(header)),
    }),
};

function writtenOf<T extends SnippetBody['type']>(
    type: T,
    body: BodyOf<T>,
    headers: Header[],
): Written {
    return WRITTEN_OF_BODY[type](body, headers);
}

function headerLines(headers: Header[]): string[] {
    if (headers.length === 0) {
        return [];
    }

    const entries = headers.map(([name, value]) => `    ${quote(name)}: ${quote(value)},`);

    return ['headers = {', ...entries, '}', ''];
}

/**
 * The request as Python `requests`, written here rather than by the snippet library: the library
 * builds a dict from a parsed JSON body with its keys as they came, so a key of a collection
 * someone else wrote closes the literal and runs what follows, and its header names went raw.
 */
export function pythonCommandOf(request: SnippetRequest): string {
    const written = writtenOf(request.body.type, request.body, request.headers);
    const headers = joinedHeaders(written.headers);
    const sent = headers.length === 0 ? [] : ['headers=headers'];
    const call = [quote(request.method), 'url', ...written.arguments, ...sent];

    return [
        'import requests',
        '',
        `url = ${quote(request.url)}`,
        '',
        ...written.lines,
        ...headerLines(headers),
        `response = requests.request(${call.join(', ')})`,
        '',
        'print(response.text)',
    ].join('\n');
}
