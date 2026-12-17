import { createContext, useContext } from 'react';

/** The physical edge of the editor the rail stands on. Left and right never follow the writing direction. */
export type RailSide = 'left' | 'right';

/** The edge of the rail that faces the text: layers open there, never over the rail's own edge. */
const TOWARD_EDITOR: Record<RailSide, RailSide> = { left: 'right', right: 'left' };

export const RailSideContext = createContext<RailSide>('right');

/** Where the rail around this part stands, and the side its tooltips and palettes open to. */
export function useRailSide(): { side: RailSide; towardEditor: RailSide } {
    const side = useContext(RailSideContext);

    return { side, towardEditor: TOWARD_EDITOR[side] };
}
