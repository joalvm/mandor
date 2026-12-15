/**
 * Highest format of a workspace bundle this build can read and the one it writes. A reader
 * accepts this one and every one before it, and names the newer one it cannot read. Version 1 has
 * flat folders: it lost its tree when it was written, and reads as it was. Version 2 nests them, and
 * a reader of 1 would drop what hangs below the first level without saying so.
 */
export const BUNDLE_FORMAT = 2;

/**
 * The revision of the contract of the workspace file, as it is published: a semantic version of
 * its own, apart from the format the file declares and from the version of each app. A patch
 * changes descriptions and examples, a minor adds optional keys, and a major is a new
 * `BUNDLE_FORMAT`: a reader of the one before can no longer read the file.
 */
export const WORKSPACE_CONTRACT_REVISION = '2.0.0';

/**
 * The revisions of the contract that are published, oldest first. Its files sit at the address of
 * its schema and never change again: a test compares them with the sums written when it went out.
 * A revision enters this list once its folder is complete, with its `CHANGELOG.md` and `LICENSE`.
 * The folder of a revision not listed yet is still being written, and the site does not serve it.
 */
export const PUBLISHED_CONTRACT_REVISIONS: readonly string[] = ['2.0.0'];

/** Where the schema of this revision is published, and what the schema calls itself. */
export const WORKSPACE_SCHEMA_ID = `https://joalvm.github.io/mandor/schemas/workspace/${WORKSPACE_CONTRACT_REVISION}/workspace.schema.json`;
