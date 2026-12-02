import { describe, expect, it } from 'vitest';

import { APP_LABELS, APP_OF_KIND } from '../../../src/repos/app-names.js';

describe('the names of the apps', () => {
    it('names the app of each kind of workspace the way a person knows it', () => {
        expect(APP_LABELS[APP_OF_KIND.sync]).toBe('Request');
        expect(APP_LABELS[APP_OF_KIND.async]).toBe('Realtime');
    });
});
