/**
 * The open of a socket the person closed before it finished. It is not a failure of the socket:
 * the dial was dropped on purpose, so whoever waited on it has nothing to report as wrong.
 */
export class SocketOpenCancelledError extends Error {
    constructor(readonly connectionId: string) {
        super(`the connection was closed before it opened: ${connectionId}`);
        this.name = 'SocketOpenCancelledError';
    }
}
