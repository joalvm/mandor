/** Escapes are read a run at a time: one character can take several bytes. */
const ESCAPES = /(?:%[\da-f]{2})+/giu;

/** A `%` that two hex digits make an escape of. */
const STARTS_ESCAPE = /%(?=[\da-f]{2})/giu;

function unescaped(run: string): string {
    try {
        return decodeURIComponent(run);
    } catch {
        return run;
    }
}

/** A literal text, spelled so that no part of it is taken for an escape. */
export function literalEscapes(text: string): string {
    return text.replace(STARTS_ESCAPE, '%25');
}

/** The text its escapes stand for; a run of them that is no text stays. */
export function decodedEscapes(text: string): string {
    return text.replace(ESCAPES, unescaped);
}
