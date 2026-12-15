/**
 * A url refused before any socket dials it, with why: it does not read as a url, or the
 * transport does not dial its scheme. The message says why and names the host at most: it
 * reaches the log, and the refused url may hold a password the user typed into it.
 */
export class SocketUrlError extends Error {
    constructor(
        readonly reason: 'unparsable' | 'scheme',
        message: string,
    ) {
        super(message);
        this.name = 'SocketUrlError';
    }
}
