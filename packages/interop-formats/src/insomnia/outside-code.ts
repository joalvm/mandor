/** A reference or a tag: its text is code, not part of the value. */
const CODE = /(\{\{[\s\S]*?\}\}|\{%[\s\S]*?%\})/u;

/** A text rewritten outside its references and tags. */
export function outsideCode(text: string, rewrite: (literal: string) => string): string {
    return (
        text
            // The capture keeps what was split by: every odd part is code.
            .split(CODE)
            .map((part, index) => (index % 2 === 1 ? part : rewrite(part)))
            .join('')
    );
}
