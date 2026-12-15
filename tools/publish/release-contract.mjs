import { spawnSync } from 'node:child_process';

/** Where a commit says which revision of the contract of the workspace file it writes. */
const CONTRACT_SOURCE = 'packages/schema/src/bundle/bundle-format.ts';
const WRITTEN_REVISION = /^export const WORKSPACE_CONTRACT_REVISION = '([^']+)';$/mu;

/**
 * A build writes one revision of the contract of the workspace file, and its schema calls itself
 * by the address that revision is published at. Until the revision is published that address
 * answers nothing, so no build that writes it goes out.
 */
export function refuseUnpublishedContract({ written, published }) {
    if (written !== undefined && !published.includes(written)) {
        throw new Error(
            `The build writes revision ${written} of the contract of the workspace file, which is not published: the address of its schema answers nothing. Publish it before a release.`,
        );
    }
}

/** The revision of the contract the source of `bundle-format.ts` says it writes, if it says one. */
export function revisionWrittenIn(source) {
    return WRITTEN_REVISION.exec(source)?.[1];
}

/** The revision of the contract a commit writes, as its own source says; none before there was one. */
export function revisionWrittenAt(sha) {
    const shown = spawnSync('git', ['show', `${sha}:${CONTRACT_SOURCE}`], {
        encoding: 'utf8',
        maxBuffer: 1024 * 1024,
    });

    return shown.status === 0 ? revisionWrittenIn(shown.stdout) : undefined;
}
