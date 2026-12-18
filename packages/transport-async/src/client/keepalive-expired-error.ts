/** What Mandor raises when it cuts an open socket because the pong of a ping never came. */
export class KeepaliveExpiredError extends Error {
    constructor() {
        super('The server did not answer the keepalive in time');
        this.name = 'KeepaliveExpiredError';
    }
}
