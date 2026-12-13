import type { SnippetBody, SnippetRequest } from './snippet-request.js';

type BodyOf<T extends SnippetBody['type']> = Extract<SnippetBody, { type: T }>;
type Header = [string, string];
type FormField = BodyOf<'form'>['fields'][number];

/** The escapes C# names; every other control character goes as \uXXXX. */
const NAMED_ESCAPES: Readonly<Record<string, string | undefined>> = {
    '\\': '\\\\',
    '"': '\\"',
    '\n': '\\n',
    '\r': '\\r',
    '\t': '\\t',
    '\0': '\\0',
};

/** C0 and C1 controls, DEL, and the line separators C# also counts as the end of a line. */
function isControl(code: number): boolean {
    return code < 0x20 || (code >= 0x7f && code <= 0x9f) || code === 0x2028 || code === 0x2029;
}

function escaped(char: string): string {
    const named = NAMED_ESCAPES[char];

    if (named !== undefined) {
        return named;
    }

    const code = char.charCodeAt(0);

    return isControl(code) ? `\\u${code.toString(16).padStart(4, '0')}` : char;
}

/**
 * A C# regular string literal. Each character is escaped on its own, so the backslash is never
 * doubled twice and a value of a collection someone else wrote cannot close the literal. Never a
 * verbatim `@"…"` string: it has no way to write a line break or a control character.
 */
function quote(text: string): string {
    return `"${Array.from(text, escaped).join('')}"`;
}

function isContentType([name]: Header): boolean {
    return name.toLowerCase() === 'content-type';
}

/** HttpClient refuses both on the request: the content carries them, or computes them. */
function isContentHeader([name]: Header): boolean {
    return ['content-type', 'content-length'].includes(name.toLowerCase());
}

/** The name a file goes by in the form: the last segment of its path, on any system. */
function fileNameOf(path: string): string {
    return path.slice(Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\')) + 1);
}

/** The initializer that gives the content its type; Parse takes `; charset=…`, the constructor throws. */
function contentTypeInit(contentType: string | undefined): string[] {
    if (contentType === undefined) {
        return [];
    }

    return [
        '    {',
        '        Headers =',
        '        {',
        `            ContentType = MediaTypeHeaderValue.Parse(${quote(contentType)}),`,
        '        },',
        '    }',
    ];
}

/** A text goes as typed; a file is opened from the path the field names. */
const PART_OF_FIELD: Readonly<Record<FormField['kind'], (field: FormField) => string>> = {
    text: ({ name, value }) => `        { new StringContent(${quote(value)}), ${quote(name)} },`,
    file: ({ name, value }) =>
        `        { new StreamContent(File.OpenRead(${quote(value)})), ${quote(name)}, ${quote(fileNameOf(value))} },`,
};

/**
 * What a body writes as `Content`, given the Content-Type the request set itself. A list of pairs,
 * not a dictionary, which throws on a name given twice. The multipart content writes its own
 * header, with its own boundary.
 */
const CONTENT_OF_BODY: {
    [T in SnippetBody['type']]: (body: BodyOf<T>, contentType: string | undefined) => string[];
} = {
    none: () => [],
    text: (body, contentType) => [
        `    Content = new StringContent(${quote(body.text)})`,
        ...contentTypeInit(contentType ?? body.contentType),
    ],
    urlencoded: (body, contentType) => [
        '    Content = new FormUrlEncodedContent(new List<KeyValuePair<string, string>>',
        '    {',
        ...body.fields.map(
            ([name, value]) =>
                `        new KeyValuePair<string, string>(${quote(name)}, ${quote(value)}),`,
        ),
        '    })',
        ...contentTypeInit(contentType),
    ],
    form: (body) => [
        '    Content = new MultipartFormDataContent',
        '    {',
        ...body.fields.map((field) => PART_OF_FIELD[field.kind](field)),
        '    }',
    ],
};

function contentOf<T extends SnippetBody['type']>(
    type: T,
    body: BodyOf<T>,
    contentType: string | undefined,
): string[] {
    const lines = CONTENT_OF_BODY[type](body, contentType);
    const last = lines.length - 1;

    return lines.map((line, index) => (index === last ? `${line},` : line));
}

function headerLines(headers: Header[]): string[] {
    if (headers.length === 0) {
        return [];
    }

    const lines = headers.map(([name, value]) => `        { ${quote(name)}, ${quote(value)} },`);

    return ['    Headers =', '    {', ...lines, '    },'];
}

/**
 * The request as C# with HttpClient, written here rather than by the snippet library: the library
 * puts header names, urlencoded fields and multipart names raw inside `"…"`, so a header name of a
 * collection someone else wrote closes the literal and becomes code when the copied program runs.
 */
export function csharpCommandOf(request: SnippetRequest): string {
    const contentType = request.headers.find(isContentType)?.[1];
    const headers = request.headers.filter((header) => !isContentHeader(header));

    return [
        'using System.Net.Http.Headers;',
        '',
        'var client = new HttpClient();',
        'var request = new HttpRequestMessage',
        '{',
        `    Method = new HttpMethod(${quote(request.method)}),`,
        `    RequestUri = new Uri(${quote(request.url)}),`,
        ...headerLines(headers),
        ...contentOf(request.body.type, request.body, contentType),
        '};',
        '',
        'using (var response = await client.SendAsync(request))',
        '{',
        '    response.EnsureSuccessStatusCode();',
        '    var body = await response.Content.ReadAsStringAsync();',
        '    Console.WriteLine(body);',
        '}',
    ].join('\n');
}
