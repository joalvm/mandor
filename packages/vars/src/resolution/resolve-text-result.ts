import type { ScopeLevelName } from './variable-scope.js';

/** A name that resolved, the level that provided the value, and whether it is secret. */
export type UsedVariable = {
    name: string;
    level: ScopeLevelName;
    /**
     * Whether the level that gave the value declared this name secret. The redaction layer
     * reads it to hide whole the field the name helped build: a header encoded from a token
     * carries no literal token to look for.
     */
    secret: boolean;
};

/** A name nobody defined, with the offsets in the template where it appeared. */
export type MissingVariable = {
    name: string;
    /**
     * Offsets of every `{{name}}` occurrence in the template the caller passed. Empty
     * when the name only surfaced inside the value of another variable: that offset
     * belongs to a text the caller never wrote, and pointing at it would underline the
     * wrong place.
     */
    positions: number[];
};

/** What resolving a template produced: the text, what was used and what was not found. */
export type ResolveTextResult = {
    text: string;
    used: UsedVariable[];
    missing: MissingVariable[];
    /**
     * Secret names left as `{{name}}` because the resolution ran with secrets off. Absent when
     * none was: a resolution with secrets on gives the same result it always gave.
     */
    withheld?: string[];
};

/**
 * What a resolution gathers as its pieces come in: each name once, in the order it first came.
 * The names are indexed, so a template of thousands of distinct names costs as many steps, not
 * their square: a request comes down from an origin like any file.
 */
export type Gathered = {
    used: UsedVariable[];
    missing: MissingVariable[];
    withheld: string[];
    usedNames: Set<string>;
    missingByName: Map<string, MissingVariable>;
    withheldNames: Set<string>;
};

export function gathering(): Gathered {
    return {
        used: [],
        missing: [],
        withheld: [],
        usedNames: new Set(),
        missingByName: new Map(),
        withheldNames: new Set(),
    };
}

/** A name resolves the same way every time within one resolution: its first entry says it all. */
export function gatherUsed(gathered: Gathered, entry: UsedVariable): void {
    if (gathered.usedNames.has(entry.name)) {
        return;
    }

    gathered.usedNames.add(entry.name);
    gathered.used.push(entry);
}

/** One entry per name; every appearance adds its offsets, so the interface paints them all. */
export function gatherMissing(gathered: Gathered, entry: MissingVariable): void {
    const existing = gathered.missingByName.get(entry.name);

    if (existing === undefined) {
        gathered.missingByName.set(entry.name, entry);
        gathered.missing.push(entry);

        return;
    }

    for (const position of entry.positions) {
        existing.positions.push(position);
    }
}

export function gatherWithheld(gathered: Gathered, names: readonly string[] = []): void {
    for (const name of names) {
        if (!gathered.withheldNames.has(name)) {
            gathered.withheldNames.add(name);
            gathered.withheld.push(name);
        }
    }
}

/** The withheld names of what was gathered, or nothing when none was: the field stays absent. */
export function withheldOf(gathered: Gathered): { withheld?: string[] } {
    return gathered.withheld.length === 0 ? {} : { withheld: gathered.withheld };
}
