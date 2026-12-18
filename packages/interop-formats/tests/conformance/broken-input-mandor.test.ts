import { describe, expect, it } from 'vitest';

import { ALL_FORMATS } from './all-formats.js';
import {
    brokenInputFiles,
    brokenInputFilesOnDisk,
    brokenInputsOf,
    refusingFormats,
    RESAVED,
    resavedRead,
    strayOf,
    variantsOf,
} from './support/broken-input-cases.js';

describe('what a format refuses to read with', () => {
    // A part with no file would leave its inputs unread, and a file with no part would read twice.
    it('is named for every format of the package, which has a file of tests for each part', () => {
        expect(refusingFormats()).toEqual(ALL_FORMATS.map((entry) => entry.folder).sort());
        expect(brokenInputFilesOnDisk()).toEqual(brokenInputFiles());
    });
});

describe.each(brokenInputsOf('mandor'))('$label', (input) => {
    // One case per variant: the forty of a large input took thirty seconds as one case, against
    // the timeout of any case. The same variants, drawn by the same seed.
    it.each(variantsOf(input))(
        'is read, or refused with the error of its format, with $name',
        async (variant) => {
            expect(await strayOf(input, variant)).toEqual([]);
        },
    );

    it.each(RESAVED)('is read the same with %s', async (_name, resave) => {
        const { plain, resaved } = await resavedRead(input, resave);

        expect(resaved).toEqual(plain);
    });
});
