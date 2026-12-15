// The components the window loads apart that a test has drawn and that have not arrived yet. The
// plugin of `vitest.config.ts` (`mandor:tracked-lazy`) wraps the `import()` of each one in
// `trackLazyLoad`, and the setup of every test asks, once the test is over, whether one is still
// on its way: a load that finishes inside another test of the worker lands there as an update
// React never saw coming, and that test fails for something it never did. This way the test that
// left it running is the one that fails.

// Every promise handed to `trackLazyLoad` that has neither resolved nor rejected.
const inFlight = new Set<Promise<unknown>>();

/** Writes a load down until it ends, however it ends, and hands back the same promise. */
export function trackLazyLoad<Loaded>(load: Promise<Loaded>): Promise<Loaded> {
    function done(): void {
        inFlight.delete(load);
    }

    inFlight.add(load);

    // The promise it makes always resolves, so it cannot be the one nobody caught: whoever awaits
    // `load` sees the failure, this only stops counting it.
    void load.then(done, done);

    return load;
}

/** How many loads are still on their way. */
export function pendingLazyLoads(): number {
    return inFlight.size;
}

/** Stops counting what is on its way, so the next test starts with none. */
export function forgetLazyLoads(): void {
    inFlight.clear();
}
