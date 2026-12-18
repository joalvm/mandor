import type { PropsWithChildren } from 'react';

/**
 * The air of a body that is not an editor: tables and one line stand off the edges of the card,
 * and a form taller than the panel scrolls inside it instead of running under the card.
 */
export function BodyFields({ children }: PropsWithChildren) {
    return (
        <div
            className="h-full min-h-0 overflow-y-auto px-pad-panel py-pad-control"
            data-part="request-body-fields"
        >
            {children}
        </div>
    );
}
