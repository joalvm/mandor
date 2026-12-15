import { definedOnly } from '@mandor/interop-core';
import type { z } from 'zod';

import type { BrunoAuth } from './bruno-tree.js';
import type { authSchema } from './opencollection-schema.js';

type OcAuth = z.output<typeof authSchema>;
type Scheme = Exclude<NonNullable<OcAuth>, 'inherit'>;

/** The audience has no field in OpenCollection: it travels as a parameter of the token request. */
function audienceOf(auth: Scheme): string | undefined {
    const parameters = auth.additionalParameters?.accessTokenRequest ?? [];

    return parameters.find((parameter) => parameter.name === 'audience')?.value ?? undefined;
}

function oauth2Of(auth: Scheme): BrunoAuth {
    return definedOnly({
        type: 'oauth2',
        flow: auth.flow,
        accessTokenUrl: auth.accessTokenUrl,
        authorizationUrl: auth.authorizationUrl,
        callbackUrl: auth.callbackUrl,
        clientId: auth.credentials?.clientId,
        clientSecret: auth.credentials?.clientSecret,
        placement: auth.credentials?.placement,
        scope: auth.scope,
        audience: audienceOf(auth),
        pkce: auth.pkce !== null && auth.pkce !== undefined && auth.pkce.disabled !== true,
    });
}

const NO_AUTH: BrunoAuth = { type: 'none' };

/** The auth an OpenCollection level asks for, in the flat form the tree keeps it in. */
export function authOfOpenCollection(auth: OcAuth): BrunoAuth | undefined {
    if (auth === null || auth === undefined) {
        return undefined;
    }

    if (auth === 'inherit') {
        return { type: 'inherit' };
    }

    if (auth.type === 'oauth2') {
        return oauth2Of(auth);
    }

    return definedOnly({
        type: auth.type,
        username: auth.username,
        password: auth.password,
        token: auth.token,
        key: auth.key,
        value: auth.value,
        placement: auth.placement,
        accessKeyId: auth.accessKeyId,
        secretAccessKey: auth.secretAccessKey,
        sessionToken: auth.sessionToken,
        service: auth.service,
        region: auth.region,
    });
}

/**
 * The auth a request or a connection of OpenCollection asks for. OpenCollection has `inherit` for
 * the ones that follow their level, so one that writes no `auth` stops there: Bruno has no scheme
 * for no auth, and this is how it says it.
 */
export function requestAuthOf(auth: OcAuth): BrunoAuth {
    return authOfOpenCollection(auth) ?? NO_AUTH;
}
