import { useJsonDraftUnread } from '@mandor/env';
import { useMessages } from '@mandor/i18n';
import type { Connection, RequestLine } from '@mandor/schema';
import { originName } from '@mandor/shell';
import { StatusDot } from '@mandor/ui';
import type { ComponentType } from 'react';

import { CONNECTION_PARAMS_TABLE, connectionResource } from '../../lib/connection-resource.js';

type SettingsSectionMarkProps = {
    connection: Connection;
    /** The section of the dialog the entry opens. */
    section: string;
    workspaceId: string;
};

type MarkProps = Omit<SettingsSectionMarkProps, 'section'>;

const NO_PARAMS: RequestLine[] = [];

/**
 * A dot for the entry of Params when its JSON was left with a word it cannot read: the rows the
 * connection holds are the last ones the text said, and the dot points there. It only points:
 * nothing is held back and nothing asks to be answered.
 */
function ParamsDraftMark({ connection, workspaceId }: MarkProps) {
    const words = useMessages('environment');
    const unread = useJsonDraftUnread(
        connectionResource(originName(), workspaceId, connection.id),
        CONNECTION_PARAMS_TABLE,
        connection.params ?? NO_PARAMS,
    );

    if (!unread) {
        return null;
    }

    return <StatusDot label={words('paramsDraftUnread')} state="warning" />;
}

/** The entry of a section that has nothing to point at. */
function NoMark() {
    return null;
}

/** What each section of the dialog says beside its name; a section not named here says nothing. */
const MARKS: Readonly<Record<string, ComponentType<MarkProps>>> = {
    params: ParamsDraftMark,
};

/** What the entry of a section of the settings dialog says beside its name, if anything. */
export function SettingsSectionMark({ section, ...props }: SettingsSectionMarkProps) {
    const Mark = MARKS[section] ?? NoMark;

    return <Mark {...props} />;
}
