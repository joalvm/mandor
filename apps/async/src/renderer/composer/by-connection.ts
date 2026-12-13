/** What a composer store holds: the composer of each connection, keyed by the tab that owns it. */
export type ByConnection<T> = Record<string, T | undefined>;

/** The map with one connection's composer put in place, or taken away with `undefined`. */
export function withComposer<T>(
    held: ByConnection<T>,
    connectionId: string,
    composer: T | undefined,
): ByConnection<T> {
    return { ...held, [connectionId]: composer };
}

/** The map with a composer no longer differing from its file; as it was when it holds none. */
export function withComposerSaved<T extends { dirty: boolean }>(
    held: ByConnection<T>,
    connectionId: string,
): ByConnection<T> {
    const composer = held[connectionId];

    return composer === undefined
        ? held
        : withComposer(held, connectionId, { ...composer, dirty: false });
}
