import { isValidElement, type ReactNode } from 'react';

/** The key an entry of a list of the documentation was given, or its place when it has none. */
export function entryKeyOf(entry: ReactNode, index: number): string {
    return isValidElement(entry) && entry.key !== null ? entry.key : String(index);
}
