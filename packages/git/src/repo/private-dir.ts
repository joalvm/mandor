/** Secrets and session state live here, inside the repo. Committing them would publish them. */
export const PRIVATE_DIR = '.mandor';

/** The line that keeps the private directory out of every commit, wherever git reads ignore rules. */
export const PRIVATE_RULE = `${PRIVATE_DIR}/`;
