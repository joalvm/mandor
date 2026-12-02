/** What `isLiveStream` reads of a stream: whether a terminal is behind it. */
type Stream = { readonly isTTY?: boolean | undefined };

/**
 * Whether a line may be redrawn in place on the stream: a terminal a person watches, and not a
 * pipe, a CI job (`CI`) or a terminal that cannot move its cursor (`TERM=dumb`). In a log, a
 * line redrawn every tick is a thousand lines.
 */
export function isLiveStream(
    stream: Stream,
    env: Readonly<Record<string, string | undefined>>,
): boolean {
    const ci = env['CI'] !== undefined && env['CI'] !== '';

    return stream.isTTY === true && !ci && env['TERM'] !== 'dumb';
}
