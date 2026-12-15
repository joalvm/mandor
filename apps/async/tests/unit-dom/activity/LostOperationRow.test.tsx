import { MessagesProvider } from '@mandor/i18n';
import { render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';

import { ConnectionMessageRow } from '../../../src/renderer/activity/components/row/ConnectionMessageRow.js';
import { LostOperationRow } from '../../../src/renderer/activity/components/row/LostOperationRow.js';
import { messageEntryOf } from '../support/activity-entries.js';

const LOST = {
    data: '',
    direction: 'out',
    graphql: { message: 'lost', operationId: 'op-1' },
} as const;

/** The `operationLost` text, in the English the providers of the tests speak. */
const OPERATION_LOST =
    'Result unknown: the connection dropped before the server answered. It was not sent again.';

function lostEntry(origin?: string) {
    return messageEntryOf({ ...LOST, ...(origin === undefined ? {} : { origin }) });
}

function draw(row: ReactElement) {
    return render(<MessagesProvider preferences={{ language: 'en' }}>{row}</MessagesProvider>);
}

describe('the row of an operation the socket lost', () => {
    it('says the result is unknown and that it was not sent again, named after the operation', () => {
        draw(<LostOperationRow entry={lostEntry('Save order')} />);

        expect(screen.getByText(OPERATION_LOST)).toBeVisible();
        expect(screen.getByText('Save order')).toHaveAttribute('data-part', 'activity-name');
    });

    it('calls an operation nobody named an anonymous operation', () => {
        draw(<LostOperationRow entry={lostEntry()} />);

        expect(screen.getByText('Anonymous operation')).toBeVisible();
    });

    /** What the server never said is not an arrow in or out, and not a fault: it has no direction glyph. */
    it('is the row the timeline draws for the frame, with neither arrow nor a fault mark', () => {
        draw(<ConnectionMessageRow entry={lostEntry('Save order')} />);

        expect(screen.getByText(OPERATION_LOST)).toBeVisible();
        expect(screen.queryByRole('img')).toBeNull();
    });
});
