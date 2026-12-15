/** The one method an emitter of either version of the library offers to say something happened. */
type Emitter = { emit(event: string, ...args: unknown[]): unknown };

/** What the engine under a socket tells of its move from polling to a websocket. */
type Engine = {
    on(event: string, listener: () => void): unknown;
    /** What carries the session now: the polling, until the move ends. */
    readonly transport: Emitter;
};

/** What holds the engine of a socket, which exists only once the socket dialled. */
export type EngineHolder = {
    on(event: string, listener: () => void): unknown;
    readonly engine: Engine;
};

/**
 * Ends a connection whose move to a websocket broke halfway. Socket.IO opens by polling and moves
 * while it is already open; once the server accepts, the engine stops polling, and if the
 * websocket drops before the move ends it never polls again. The connection would read open with
 * nothing underneath until its heartbeat gave up, the best part of a minute later, and what was
 * sent meanwhile would go nowhere. Failing the transport it was left with makes it a drop like any
 * other, known at once and retried. A move that broke before being accepted left the polling
 * working, and changes nothing.
 */
export function dropStalledUpgrade(holder: EngineHolder): void {
    holder.on('open', () => {
        const { engine } = holder;
        let accepted = false;

        engine.on('upgrading', () => {
            accepted = true;
        });
        engine.on('upgradeError', () => {
            if (accepted) {
                engine.transport.emit('error', new Error('the websocket broke while moving to it'));
            }
        });
    });
}
