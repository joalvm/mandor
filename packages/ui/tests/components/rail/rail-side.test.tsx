import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { RailSideContext, useRailSide } from '../../../src/components/rail/rail-side.js';

function Probe() {
    const { side, towardEditor } = useRailSide();

    return <output>{`${side}>${towardEditor}`}</output>;
}

describe('the side a rail stands on', () => {
    it('is the right when nobody says otherwise, and layers open to the left', () => {
        render(<Probe />);

        expect(screen.getByRole('status')).toHaveTextContent('right>left');
    });

    it('opens layers toward the editor, which is the opposite edge', () => {
        render(
            <RailSideContext.Provider value="left">
                <Probe />
            </RailSideContext.Provider>,
        );

        expect(screen.getByRole('status')).toHaveTextContent('left>right');
    });
});
