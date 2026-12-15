import { describe, expect, it } from 'vitest';

import {
    BUNDLE_FORMAT,
    WORKSPACE_CONTRACT_REVISION,
    WORKSPACE_SCHEMA_ID,
} from '../../src/bundle/bundle-format.js';

describe('BUNDLE_FORMAT', () => {
    it('is the version a bundle of this build writes', () => {
        expect(BUNDLE_FORMAT).toBe(2);
    });
});

describe('WORKSPACE_CONTRACT_REVISION', () => {
    it('is the revision of the published contract, a semantic version of its own', () => {
        expect(WORKSPACE_CONTRACT_REVISION).toBe('2.0.0');
    });

    /** A reader of the format before it changed cannot read the file after: the major says so. */
    it('moves its major with the format the file declares, and with nothing else', () => {
        expect(Number(WORKSPACE_CONTRACT_REVISION.split('.')[0])).toBe(BUNDLE_FORMAT);
    });
});

describe('WORKSPACE_SCHEMA_ID', () => {
    it('is the address of the schema of this revision on the site of Mandor', () => {
        expect(WORKSPACE_SCHEMA_ID).toBe(
            'https://joalvm.github.io/mandor/schemas/workspace/2.0.0/workspace.schema.json',
        );
    });
});
