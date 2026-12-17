import { outsideCode } from './outside-code.js';

/**
 * The `+` of a query text written another way, outside its references and tags. Insomnia sends a
 * `+` of a parameter as `%2B`, and has no way to send it bare.
 */
export function spellPlus(text: string, spelling: string): string {
    return outsideCode(text, (literal) => literal.replaceAll('+', spelling));
}
