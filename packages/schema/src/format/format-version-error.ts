/** What a file of the workspace declares a version of: the repo file, or a workspace file to exchange. */
type VersionedFile = 'repo' | 'workspace-file';

const NAME: Record<VersionedFile, string> = {
    repo: 'Repo',
    'workspace-file': 'Workspace file',
};

/** Thrown when a file declares a format version newer than what this build understands. */
export class FormatVersionError extends Error {
    constructor(
        readonly found: number,
        readonly supported: number,
        readonly file: VersionedFile,
    ) {
        super(
            `${NAME[file]} format ${String(found)} is newer than this version reads (${String(supported)})`,
        );
        this.name = 'FormatVersionError';
    }
}
