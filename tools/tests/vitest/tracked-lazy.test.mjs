import { describe, expect, it } from 'vitest';

import { forgetLazyLoads, pendingLazyLoads, trackLazyLoad } from '../../vitest/lazy-loads.ts';
import { LAZY_LOADS, trackLazyForm, unrecognizedLazy } from '../../workspace/lazy-form.mjs';

const HEAD = `import { trackLazyLoad } from '${LAZY_LOADS}';`;

const LOADED = [
    'const RowLoaded = lazy(async () => ({',
    "    default: (await import('./Row.js')).Row,",
    '}));',
].join('\n');

describe('the lazy components of the code under test (trackLazyForm)', () => {
    /**
     * The window loads a component apart the first time something draws it, and a test that
     * draws it and ends is leaving that load running. The load has to pass through the tracker
     * for the run to know it is still on its way.
     */
    it('follows the load of a component written in the form the code uses', () => {
        const tracked = trackLazyForm(LOADED);

        expect(tracked).toBe(
            [
                `${HEAD}const RowLoaded = lazy(async () => ({`,
                "    default: (await trackLazyLoad(import('./Row.js'))).Row,",
                '}));',
            ].join('\n'),
        );
    });

    /** The line of an error is the line of the source: the import goes up on the first one. */
    it('keeps every line where it was', () => {
        const tracked = trackLazyForm(LOADED) ?? '';

        expect(tracked.split('\n')).toHaveLength(LOADED.split('\n').length);
    });

    it('follows every component of a file, whatever the quotes and the commas', () => {
        const code = [
            LOADED,
            'const OtherLoaded = lazy(async () => ({ default: (await import("./Other.js")).Other }));',
        ].join('\n');
        const tracked = trackLazyForm(code) ?? '';

        expect(tracked.match(/trackLazyLoad\(import\(/gu)).toHaveLength(2);
        expect(tracked.match(/^import \{ trackLazyLoad \}/gu)).toHaveLength(1);
    });

    it('leaves a file alone when it holds no component of that form', () => {
        expect(trackLazyForm("const later = import('./Row.js');")).toBeNull();
        expect(trackLazyForm("const table = z.lazy(() => import('./Row.js'));")).toBeNull();
        expect(trackLazyForm("const Row = lazy(() => import('./Row.js'));")).toBeNull();
    });

    it('touches a load only inside the lazy component that awaits it', () => {
        const code = [LOADED, "const later = await import('./Later.js');"].join('\n');

        expect(trackLazyForm(code)).toContain("const later = await import('./Later.js');");
    });
});

describe('the lazy components of a file the run could not follow (unrecognizedLazy)', () => {
    it('names the line of each `lazy(` that is not in the form', () => {
        const code = [LOADED, '', "const Plain = lazy(() => import('./Plain.js'));"].join('\n');

        expect(unrecognizedLazy(code)).toEqual([5]);
    });

    it('passes the form the code uses and the lazy of a schema', () => {
        const code = [LOADED, "const node = z.lazy(() => import('./node.js'));"].join('\n');

        expect(unrecognizedLazy(code)).toEqual([]);
    });
});

describe('the loads in flight (trackLazyLoad)', () => {
    it('hands back the promise it was given', async () => {
        const load = Promise.resolve('loaded');

        expect(trackLazyLoad(load)).toBe(load);
        await load;
    });

    it('counts a load until it resolves', async () => {
        const gate = Promise.withResolvers();
        const load = trackLazyLoad(gate.promise);

        expect(pendingLazyLoads()).toBe(1);

        gate.resolve('loaded');
        await load;

        expect(pendingLazyLoads()).toBe(0);
    });

    it('stops counting a load that fails, and the failure still reaches who awaited it', async () => {
        const gate = Promise.withResolvers();
        const load = trackLazyLoad(gate.promise);

        gate.reject(new Error('chunk lost'));

        await expect(load).rejects.toThrow('chunk lost');
        expect(pendingLazyLoads()).toBe(0);
    });

    it('lets the next test start with none', () => {
        trackLazyLoad(Promise.withResolvers().promise);
        trackLazyLoad(Promise.withResolvers().promise);

        expect(pendingLazyLoads()).toBe(2);

        forgetLazyLoads();

        expect(pendingLazyLoads()).toBe(0);
    });
});
