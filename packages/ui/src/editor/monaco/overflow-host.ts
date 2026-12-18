/** What an editor holds of the shared node its floating parts live in. */
type OverflowHold = {
    node: HTMLElement;
    /** Lets the node go; the last editor to release it takes it off the page. */
    release: () => void;
};

let host: HTMLElement | undefined;
let holders = 0;

/**
 * The node the suggestions, hovers and menus of every editor are drawn in. They float over the
 * window by fixed position, which is measured against the window only while no box around the
 * editor contains its own layout: a panel that measures itself by its width (`container-type`)
 * becomes the origin of those positions and shifts every float. Hung from the body, the node has
 * no such box above it. `monaco-editor` is the class Monaco styles its floats under.
 *
 * One node for all the editors, created for the first and removed with the last, so a window
 * with no editor leaves nothing behind.
 */
export function holdOverflowHost(): OverflowHold {
    host ??= document.body.appendChild(
        Object.assign(document.createElement('div'), {
            className: 'monaco-editor',
        }),
    );
    holders += 1;

    const node = host;
    let released = false;

    return {
        node,
        release: () => {
            if (released) {
                return;
            }

            released = true;
            holders -= 1;

            if (holders === 0) {
                node.remove();
                host = undefined;
            }
        },
    };
}
