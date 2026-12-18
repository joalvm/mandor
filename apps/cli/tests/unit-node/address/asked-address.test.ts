import { describe, expect, it } from 'vitest';

import { askedAddress } from '../../../src/address/asked-address.js';
import { UsageError } from '../../../src/cli/usage-error.js';

describe('the address a command was handed', () => {
    it('is the names the app shows, when they are written', () => {
        const address = askedAddress({ address: 'Payments/Orders', id: null }, 'export');

        expect(address.text).toBe('Payments/Orders');
    });

    it('is an id, when --id is written', () => {
        const address = askedAddress({ address: null, id: 'payments/orders' }, 'export');

        expect(address.text).toBe('payments/orders');
    });

    it('is written once, and says what the command does in its refusals', () => {
        const both = { address: 'Payments', id: 'payments' };
        const neither = { address: null, id: null };

        expect(() => askedAddress(both, 'export')).toThrow(UsageError);
        expect(() => askedAddress(both, 'export')).toThrow(
            'Name what to export once: an address or --id, not both.',
        );
        expect(() => askedAddress(neither, 'run')).toThrow(
            'Name what to run: an address, or --id.',
        );
    });
});
