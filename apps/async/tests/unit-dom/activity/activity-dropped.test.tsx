import { MessagesProvider } from '@mandor/i18n';
import { byPart } from '@mandor/ui/testing';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { ActivityDropped } from '../../../src/renderer/activity/components/panel/ActivityDropped.js';

function draw(count: number, language: 'en' | 'es' = 'es') {
    render(
        <MessagesProvider preferences={{ language }}>
            <ActivityDropped count={count} />
        </MessagesProvider>,
    );
}

afterEach(() => {
    cleanup();
});

describe('the line that says how many events the timeline let go of', () => {
    /** A timeline that dropped nothing has nothing to say about it. */
    it('is not there while nothing was dropped', () => {
        draw(0);

        expect(document.querySelector('[data-part="activity-dropped"]')).toBeNull();
    });

    it('says the number of events that are no longer kept', () => {
        draw(100);

        expect(byPart('activity-dropped')).toHaveTextContent(
            '100 eventos anteriores ya no se guardan',
        );
    });

    it('says one in the singular, and says it in English too', () => {
        draw(1);

        expect(byPart('activity-dropped')).toHaveTextContent('1 evento anterior ya no se guarda');

        cleanup();
        draw(1, 'en');

        expect(byPart('activity-dropped')).toHaveTextContent('1 earlier event is no longer kept');

        cleanup();
        draw(100, 'en');

        expect(byPart('activity-dropped')).toHaveTextContent(
            '100 earlier events are no longer kept',
        );
    });
});
