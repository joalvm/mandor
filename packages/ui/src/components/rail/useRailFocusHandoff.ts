import { useEffect, type RefObject } from 'react';

/** What an editor beside the rail takes the keyboard with. */
const TYPABLE = "textarea, input, [contenteditable='true'], [tabindex]:not([tabindex='-1'])";

/** The editor the rail belongs to: the first thing the frame holds, which is never the rail. */
function editorBeside(rail: HTMLElement): HTMLElement | null {
    const editor = rail.parentElement?.firstElementChild;

    return editor?.querySelector<HTMLElement>(TYPABLE) ?? null;
}

/**
 * When the button that holds the focus stops being drawn, the focus goes to the editor instead of
 * falling to the page: an action that no longer applies must not leave the keyboard nowhere.
 * Nothing is told when the browser drops the focus of a removed node, so the rail remembers where
 * it was and looks again after each change of its children.
 */
export function useRailFocusHandoff(rail: RefObject<HTMLElement | null>): void {
    useEffect(() => {
        const root = rail.current;

        if (root === null) {
            return undefined;
        }

        let held: Element | null = null;
        const hold = (event: FocusEvent) => {
            held = event.target instanceof Element ? event.target : null;
        };

        const release = (event: FocusEvent) => {
            if (event.relatedTarget !== null) {
                held = null;
            }
        };

        const observer = new MutationObserver(() => {
            const dropped = held !== null && !held.isConnected;
            const nowhere =
                document.activeElement === null || document.activeElement === document.body;

            if (dropped && nowhere) {
                editorBeside(root)?.focus();
            }

            if (dropped) {
                held = null;
            }
        });

        root.addEventListener('focusin', hold);
        root.addEventListener('focusout', release);
        observer.observe(root, { childList: true, subtree: true });

        return () => {
            root.removeEventListener('focusin', hold);
            root.removeEventListener('focusout', release);
            observer.disconnect();
        };
    }, [rail]);
}
