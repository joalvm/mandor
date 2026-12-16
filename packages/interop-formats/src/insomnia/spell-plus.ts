/** A reference or a tag: its text is code, not part of the value. */
const CODE = /(\{\{[\s\S]*?\}\}|\{%[\s\S]*?%\})/u;

/**
 * The `+` of a query text written another way, outside its references and tags. Insomnia sends a
 * `+` of a parameter as `%2B`, and has no way to send it bare.
 */
export function spellPlus(text: string, spelling: string): string {
    return (
        text
            // The capture keeps what was split by: every odd part is code.
            .split(CODE)
            .map((part, index) => (index % 2 === 1 ? part : part.replaceAll('+', spelling)))
            .join('')
    );
}
