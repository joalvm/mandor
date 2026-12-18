import { useJsonDraftUnread } from '@mandor/env';
import { useMessages } from '@mandor/i18n';
import type { RequestLine, SendableItem } from '@mandor/schema';
import { StatusDot, TabsList, TabsStrip, TabsTab } from '@mandor/ui';
import type { ComponentType } from 'react';

import { CookiesButton } from '../../../cookies/index.js';
import { jsonTableOf } from '../../lib/json-table-of.js';
import type { RequestSection } from '../../lib/request-section.js';
import { marksOf } from '../../lib/section-marks.js';

type RequestSectionStripProps = {
    request: SendableItem;
    /** The request the strip is of: what the JSON of its tables left half written is kept with it. */
    resource: string;
    /** The sections the request has something to say in, in the order of the strip. */
    sections: readonly RequestSection[];
    /** The sections a check found broken: their mark says so. */
    verdicts: Partial<Record<RequestSection, boolean>>;
};

type SectionTabProps = {
    marks: ReturnType<typeof marksOf>;
    section: RequestSection;
};

/** A section with nothing to add to what the strip already tells of it. */
function QuietTab({ marks, section }: SectionTabProps) {
    const labels = useMessages('requests');

    return <TabsTab label={labels(section)} value={section} {...marks} />;
}

/**
 * A section whose JSON is half written: the rows it holds are those of the last text that could
 * be read, and a dot says so from the strip, since the line under the text is gone with the section.
 * It only points: nothing is held back and nothing asks to be answered.
 */
function UnreadTab({ marks, section }: SectionTabProps) {
    const labels = useMessages('requests');
    const words = useMessages('environment');

    return (
        <TabsTab label={labels(section)} value={section} {...marks}>
            <StatusDot label={words('paramsDraftUnread')} state="warning" />
        </TabsTab>
    );
}

const SECTION_TABS: Readonly<Record<'quiet' | 'unread', ComponentType<SectionTabProps>>> = {
    quiet: QuietTab,
    unread: UnreadTab,
};

const NO_LINES: readonly RequestLine[] = [];

type RequestSectionTabProps = Pick<RequestSectionStripProps, 'request' | 'resource'> & {
    section: RequestSection;
    verdict: boolean | undefined;
};

/** The tab of a section: with the dot of its JSON left half written, when it has a table with one. */
function RequestSectionTab({ request, resource, section, verdict }: RequestSectionTabProps) {
    const table = jsonTableOf(request, section);
    const unread = useJsonDraftUnread(resource, table?.table ?? '', table?.lines ?? NO_LINES);
    const Tab = SECTION_TABS[unread ? 'unread' : 'quiet'];

    return <Tab marks={marksOf(request, section, verdict)} section={section} />;
}

/**
 * The strip of the sections of a request, each tab with the mark of what it holds, and the jar
 * of cookies at its end: the same for every kind of request, whatever its sections.
 */
export function RequestSectionStrip({
    request,
    resource,
    sections,
    verdicts,
}: RequestSectionStripProps) {
    const labels = useMessages('requests');

    return (
        <TabsStrip>
            <TabsList label={labels('sections')}>
                {sections.map((each) => (
                    <RequestSectionTab
                        key={each}
                        request={request}
                        resource={resource}
                        section={each}
                        verdict={verdicts[each]}
                    />
                ))}
            </TabsList>
            <CookiesButton />
        </TabsStrip>
    );
}
