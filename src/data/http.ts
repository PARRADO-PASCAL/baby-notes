import { fetch } from 'expo/fetch';

import { forgetToken, token } from '../auth/google';

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export type Request = {
  method?: string;
  json?: unknown;
  body?: Uint8Array;
  headers?: Record<string, string>;
};

/** An authorized Google API call. An expired token is renewed once. */
export async function call(email: string | null, scope: string, url: string, request: Request = {}) {
  for (let attempt = 0; ; attempt++) {
    const access = await token(scope, email);
    const response = await fetch(url, {
      method: request.method ?? 'GET',
      headers: {
        Authorization: `Bearer ${access}`,
        ...(request.json === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...request.headers,
      },
      // expo/fetch accepts bytes, which the shared fetch types do not list.
      body: (request.json === undefined ? request.body : JSON.stringify(request.json)) as string | undefined,
    });
    if (response.status === 401 && attempt === 0) {
      await forgetToken(access);
      continue;
    }
    if (!response.ok) throw new HttpError(response.status, await response.text());
    return response;
  }
}
