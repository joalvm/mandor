import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
    vi.useRealTimers();
    document.body.replaceChildren();
});

function nextFrame(): Promise<number> {
    return new Promise((resolve) => requestAnimationFrame(resolve));
}

// The frames of the window outlive a test that faked the clock: jsdom would otherwise start the
// timeout that draws them on the fake clock and wait for it, and no frame would come again in the
// worker. The window of the test environment is set up for it in `tools/vitest/frames.ts`.
describe('the frames of the window', () => {
    it('still come after a test changed the focused document on a fake clock', async () => {
        const field = document.createElement('input');

        document.body.append(field);
        field.focus();
        // The focus itself asks for a fix on the real clock: once it ran, nothing waits.
        await nextFrame();
        vi.useFakeTimers();
        // A change of the document while something has the focus asks jsdom to fix the focus up.
        field.setAttribute('hidden', '');
        document.body.append(document.createElement('p'));
        vi.useRealTimers();

        await expect(nextFrame()).resolves.toBeTypeOf('number');
    }, 2_000);

    // The editor asks for its next frame only once the last one came: one lost to a fake clock
    // would leave every editor of the worker without frames. The config keeps frames off the clock.
    it('are not faked by a fake clock, so one asked for meanwhile still comes', async () => {
        const drawn = vi.fn();

        vi.useFakeTimers();
        requestAnimationFrame(drawn);
        vi.useRealTimers();

        await vi.waitFor(() => {
            expect(drawn).toHaveBeenCalledOnce();
        });
    }, 2_000);

    it('still come after a frame was asked for on a fake clock that faked no frames', async () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        requestAnimationFrame(() => undefined);
        vi.useRealTimers();

        await expect(nextFrame()).resolves.toBeTypeOf('number');
    }, 2_000);

    // jsdom answers the media queries in the update that draws the frames. With nothing focused, the
    // query is the only one that asks for it.
    it('still come after a change of the document had a media query asked again on a fake clock', async () => {
        const query = window.matchMedia('(min-width: 1px)');
        const changed = vi.fn();

        query.addEventListener('change', changed);
        await nextFrame();
        vi.useFakeTimers();
        document.body.append(document.createElement('style'));
        vi.useRealTimers();

        await expect(nextFrame()).resolves.toBeTypeOf('number');
        query.removeEventListener('change', changed);
    }, 2_000);
});
