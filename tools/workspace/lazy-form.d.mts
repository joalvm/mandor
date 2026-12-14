/** The name the rewritten code imports the tracker by; the config of the runner resolves it. */
export const LAZY_LOADS: string;

/** The code with the load of every `lazy` component followed, or `null` when it holds none. */
export function trackLazyForm(code: string): string | null;

/** The lines of the `lazy(` calls that are not written in the form `trackLazyForm` follows. */
export function unrecognizedLazy(code: string): number[];
