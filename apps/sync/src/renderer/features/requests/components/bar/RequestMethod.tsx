import { useMessages } from '@mandor/i18n';
import {
    METHOD_PATTERN,
    REQUEST_ITEM_KIND,
    STANDARD_METHODS,
    type SendableItem,
} from '@mandor/schema';
import { MethodPicker, useToast } from '@mandor/ui';

import { takesQueryNotice } from '../../lib/query-notice.js';

type RequestMethodProps = {
    request: SendableItem;
    onMethod: (method: string) => void;
};

/**
 * The method of a request of HTTP, at the head of its address. A method the schema took but the
 * picker does not list keeps its place in the list, so what the disk says is never a lie the
 * interface cannot show; one the list never offered is typed where the method stands. A GraphQL
 * request has none to choose: it always leaves as a POST. The first QUERY a window picks says it is
 * a new method; the request is kept and sent all the same.
 */
export function RequestMethod({ onMethod, request }: RequestMethodProps) {
    const labels = useMessages('requests');
    const { notify } = useToast();

    if (request.kind !== REQUEST_ITEM_KIND) {
        return null;
    }

    return (
        <MethodPicker
            accepts={(typed) => METHOD_PATTERN.test(typed)}
            label={labels('method')}
            methods={STANDARD_METHODS}
            onValueChange={(method) => {
                if (takesQueryNotice(request.method, method)) {
                    notify({
                        detail: labels('methodQueryNewDetail'),
                        key: 'method-query',
                        title: labels('methodQueryNew'),
                        tone: 'info',
                    });
                }

                onMethod(method);
            }}
            otherField={labels('otherMethodField')}
            otherLabel={labels('otherMethod')}
            value={request.method}
        />
    );
}
