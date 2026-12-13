const WRAPPERS = /[[\]!]/g;

/** The named type of a type as GraphQL writes it: `[Episode!]!` is `Episode`. */
export function namedTypeOf(typeLabel: string): string {
    return typeLabel.replace(WRAPPERS, '');
}
