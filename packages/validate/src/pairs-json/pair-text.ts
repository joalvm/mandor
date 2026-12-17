/** A number as JSON writes it, and nothing else. */
const NUMBER = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/u;

const LINE_BREAKS = /\r\n|\r|\u2028|\u2029/gu;

/** A raw control character: a template holds them, and JSON only reads them escaped. */
const CONTROL = /\p{Cc}/gu;

/** A text as a JSON string literal; U+2028 and U+2029 leave escaped, because Monaco takes them for breaks. */
export function stringLiteral(text: string): string {
    return JSON.stringify(text).replaceAll('\u2028', '\\u2028').replaceAll('\u2029', '\\u2029');
}

/** Whether a value goes in the text without quotes: a boolean, or a number exactly as JSON writes it. */
function isBareScalar(value: string): boolean {
    return value === 'true' || value === 'false' || NUMBER.test(value);
}

/** The value of a row as it stands in the text: bare when it can be, quoted when the row says string. */
export function scalarLiteral(value: string, quoted: boolean | undefined): string {
    return quoted !== true && isBareScalar(value) ? value : stringLiteral(value);
}

/** Every line break of a text as `\n`: the editor changes them the same way. */
export function normalizedBreaks(text: string): string {
    return text.replace(LINE_BREAKS, '\n');
}

/** The text a string literal of the scanner says; a template inside it may hold a raw control character. */
export function decodedString(literal: string): string {
    const escaped = literal.replace(
        CONTROL,
        (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`,
    );
    const decoded: unknown = JSON.parse(escaped);

    return String(decoded);
}
