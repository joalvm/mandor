import { describe, expect, it } from 'vitest';

import {
    brokenInputsOf,
    RESAVED,
    resavedRead,
    strayOf,
    variantsOf,
} from './support/broken-input-cases.js';

describe.each(brokenInputsOf('asyncapi', 3))('$label', (input) => {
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
