/** An option node left unset, as the value a command reads: null when it was not written. */
export function textOf(value: string | undefined): string | null {
    return value ?? null;
}

/** A repeatable option node left unset, as the list a command reads: empty when not written. */
export function listOf(values: string[] | undefined): string[] {
    return values ?? [];
}

/**
 * A repeatable option that also takes commas, as the names it was given: `--tags a,b --tags c`
 * is `a`, `b` and `c`. A blank between two commas names nothing.
 */
export function commaListOf(values: string[] | undefined): string[] {
    return listOf(values)
        .flatMap((value) => value.split(','))
        .map((name) => name.trim())
        .filter((name) => name !== '');
}
