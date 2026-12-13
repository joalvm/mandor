/**
 * What a window keeps of a few versions, each made once and handed to whoever reads it again: the
 * oldest read leaves when one more than it keeps arrives. A version names what it holds, so two
 * readers of one version share one value.
 */
export function versionMemo<T>(kept: number): (version: string, make: () => T) => T {
    /** The values made so far, the one read longest ago first. */
    const made = new Map<string, { value: T }>();

    return (version, make) => {
        const held = made.get(version) ?? { value: make() };

        made.delete(version);
        made.set(version, held);

        for (const oldest of [...made.keys()].slice(0, Math.max(0, made.size - kept))) {
            made.delete(oldest);
        }

        return held.value;
    };
}
