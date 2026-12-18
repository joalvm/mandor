import { afterEach, describe, expect, it } from 'vitest';

import { holdOverflowHost } from '../../../src/editor/monaco/overflow-host.js';

afterEach(() => {
    document.body.replaceChildren();
});

describe('the node what floats over an editor lives in', () => {
    /** A box that contains its layout becomes the origin of fixed positions: floats leave it. */
    it('hangs from the body, outside every box a panel draws, and carries the class Monaco styles by', () => {
        const hold = holdOverflowHost();

        expect(hold.node.parentElement).toBe(document.body);
        expect(hold.node).toHaveClass('monaco-editor');

        hold.release();
    });

    it('is one node for every editor that holds it', () => {
        const first = holdOverflowHost();
        const second = holdOverflowHost();

        expect(second.node).toBe(first.node);
        expect(document.body.querySelectorAll('.monaco-editor')).toHaveLength(1);

        first.release();
        second.release();
    });

    it('stays while one editor still holds it, and goes with the last', () => {
        const first = holdOverflowHost();
        const second = holdOverflowHost();

        first.release();

        expect(first.node.isConnected).toBe(true);

        second.release();

        expect(first.node.isConnected).toBe(false);
    });

    it('lets one editor release only once', () => {
        const first = holdOverflowHost();
        const second = holdOverflowHost();

        first.release();
        first.release();

        expect(second.node.isConnected).toBe(true);

        second.release();
    });

    it('is born again for the next editor after every one let it go', () => {
        const first = holdOverflowHost();

        first.release();

        const next = holdOverflowHost();

        expect(next.node.isConnected).toBe(true);
        expect(next.node).not.toBe(first.node);

        next.release();
    });
});
