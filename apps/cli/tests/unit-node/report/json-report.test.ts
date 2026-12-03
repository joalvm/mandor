import { collectionRunSchema, rememberSessionSecrets } from '@mandor/runner';
import { describe, expect, it } from 'vitest';

import { jsonReport } from '../../../src/report/json-report.js';
import { RUN, SECRET } from '../support/runs.js';

describe('the json report', () => {
    it('is the run, read back whole, one line break at its end', () => {
        const text = jsonReport(RUN);

        expect(collectionRunSchema.parse(JSON.parse(text))).toEqual(RUN);
        expect(text.endsWith('}\n')).toBe(true);
    });

    it('hides every secret the run learned', () => {
        rememberSessionSecrets([SECRET]);

        const text = jsonReport({ ...RUN, unreadable: [{ id: 'a', name: 'a', message: SECRET }] });

        expect(text).not.toContain(SECRET);
        expect(text).toContain('[redacted]');
    });
});
