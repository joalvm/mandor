import type { DialedElsewhere, TargetChange } from './dialed-target.js';

/** What the bar says of a socket that is not the one the document describes: its address, or its settings. */
export type ElsewhereWords = {
    button: 'reconnectToAddress' | 'reconnectWithSettings';
    pill: 'stateConnectedElsewhere' | 'stateConnectedPreviousSettings';
};

const WORDS_OF_ADDRESS: ElsewhereWords = {
    button: 'reconnectToAddress',
    pill: 'stateConnectedElsewhere',
};
const WORDS_OF_SETTINGS: ElsewhereWords = {
    button: 'reconnectWithSettings',
    pill: 'stateConnectedPreviousSettings',
};

/** The address says where the socket goes, so when it differs it is what the bar names. */
export function wordsOf({ changes }: DialedElsewhere): ElsewhereWords {
    return changes.includes('address') ? WORDS_OF_ADDRESS : WORDS_OF_SETTINGS;
}

type SettingChange = Exclude<TargetChange, 'address'>;

/** What each group of settings is called when the tooltip names the ones that changed. */
const NAME_OF_CHANGE: Record<SettingChange, 'changeAuth' | 'changeHeaders' | 'changeOptions'> = {
    auth: 'changeAuth',
    headers: 'changeHeaders',
    options: 'changeOptions',
};

function isSetting(change: TargetChange): change is SettingChange {
    return change !== 'address';
}

/** The names of the settings that changed, in the order the groups are read. */
export function settingNamesOf(
    changes: readonly TargetChange[],
): ('changeAuth' | 'changeHeaders' | 'changeOptions')[] {
    return changes.filter(isSetting).map((change) => NAME_OF_CHANGE[change]);
}
