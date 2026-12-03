import type { ChainLog } from '@mandor/schema';

/**
 * One line of the console of the scripts as text: what a script wrote, or a notice of the run by
 * its code and values. The app turns a notice into a sentence of its language; a terminal and a
 * CI file keep the code, which is what a person searches for.
 */
export function consoleText(log: ChainLog): string {
    if (!('notice' in log)) {
        return log.text;
    }

    const params = Object.entries(log.params ?? {}).map(
        ([name, value]) => `${name}=${String(value)}`,
    );

    return [log.notice, ...params].join(' ');
}
