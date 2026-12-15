import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { WORKSPACE_CONTRACT_REVISION } from '../../../packages/schema/src/bundle/bundle-format.ts';
import { refuseUnpublishedContract, revisionWrittenIn } from '../../publish/release-contract.mjs';

describe('the revision of the contract a commit writes', () => {
    /** The plan reads it off the source of the commit it builds, as git shows that file. */
    it('reads the revision the source of this commit writes', () => {
        const file = new URL(
            '../../../packages/schema/src/bundle/bundle-format.ts',
            import.meta.url,
        );

        expect(revisionWrittenIn(readFileSync(file, 'utf8'))).toBe(WORKSPACE_CONTRACT_REVISION);
    });

    it('reads none off a source from before there was a contract', () => {
        expect(revisionWrittenIn('export const BUNDLE_FORMAT = 1;')).toBeUndefined();
    });
});

describe('a build of an unpublished revision', () => {
    it('is refused, naming the revision', () => {
        expect(() => refuseUnpublishedContract({ written: '2.1.0', published: ['2.0.0'] })).toThrow(
            /writes revision 2\.1\.0 of the contract/u,
        );
    });

    it('lets through a published revision, and a build that writes none', () => {
        expect(() =>
            refuseUnpublishedContract({ written: '2.0.0', published: ['2.0.0'] }),
        ).not.toThrow();
        expect(() =>
            refuseUnpublishedContract({ written: undefined, published: [] }),
        ).not.toThrow();
    });
});
