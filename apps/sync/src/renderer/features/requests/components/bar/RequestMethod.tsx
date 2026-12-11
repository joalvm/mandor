import { useMessages } from '@mandor/i18n';
import {
    METHOD_PATTERN,
    REQUEST_ITEM_KIND,
    STANDARD_METHODS,
    type SendableItem,
} from '@mandor/schema';
import { MethodPicker } from '@mandor/ui';

type RequestMethodProps = {
    request: SendableItem;
    onMethod: (method: string) => void;
};

/**
 * The method of a request of HTTP, at the head of its address. A method the schema took but the
 * picker does not list keeps its place in the list, so what the disk says is never a lie the
 * interface cannot show; one the list never offered is typed where the method stands. A GraphQL
 * request has none to choose: it always leaves as a POST.
 */
export function RequestMethod({ onMethod, request }: RequestMethodProps) {
    const labels = useMessages('requests');

    if (request.kind !== REQUEST_ITEM_KIND) {
        return null;
    }

    return (
        <MethodPicker
            accepts={(typed) => METHOD_PATTERN.test(typed)}
            label={labels('method')}
            methods={STANDARD_METHODS}
            onValueChange={onMethod}
            otherField={labels('otherMethodField')}
            otherLabel={labels('otherMethod')}
            value={request.method}
        />
    );
}
