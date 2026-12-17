import { Toolbar, Tooltip } from 'radix-ui';
import { useEffect, useRef, type PropsWithChildren } from 'react';

import { RailSideContext, type RailSide } from './rail-side.js';
import { useRailFocusHandoff } from './useRailFocusHandoff.js';
import { useRailVeil } from './useRailVeil.js';

/** What the pointer rests on a button before its tooltip opens; after one, its neighbours' open at once. */
const TIP_DELAY_MS = 420;

type EditorRailProps = PropsWithChildren<{
    /** How a reader names the bar: the actions of this editor. */
    label: string;
    /** The physical edge of the editor the rail stands on. */
    side?: RailSide | undefined;
}>;

/**
 * The column of buttons beside an editor: one toolbar, so the arrows, Home and End walk it and the
 * Tab key crosses it in one step. It draws only the buttons written inside it and takes no width
 * when there are none. The buttons come in as children, written in the tree like the rest of the
 * screen; the rail owns the rhythm between them, the veil that follows the pointer and the
 * tooltips' pace.
 *
 * It enters from the editor's edge when the side it stands on changes, never when it first mounts.
 */
export function EditorRail({ children, label, side = 'right' }: EditorRailProps) {
    const root = useRef<HTMLDivElement>(null);
    const veil = useRef<HTMLSpanElement>(null);
    const { onPointerLeave, onPointerOver } = useRailVeil(veil);
    const lastSide = useRef(side);

    useRailFocusHandoff(root);
    useEffect(() => {
        if (lastSide.current !== side) {
            lastSide.current = side;
            root.current?.setAttribute('data-arrived', side);
        }
    }, [side]);

    return (
        <RailSideContext.Provider value={side}>
            <Tooltip.Provider delayDuration={TIP_DELAY_MS}>
                <Toolbar.Root
                    aria-label={label}
                    data-part="editor-rail"
                    data-side={side}
                    onPointerLeave={onPointerLeave}
                    onPointerOver={onPointerOver}
                    orientation="vertical"
                    ref={root}
                >
                    <span aria-hidden="true" data-part="editor-rail-veil" ref={veil} />
                    {children}
                </Toolbar.Root>
            </Tooltip.Provider>
        </RailSideContext.Provider>
    );
}
