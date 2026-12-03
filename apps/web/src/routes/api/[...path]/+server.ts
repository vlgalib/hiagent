import { env } from '$env/dynamic/private';
import type { RequestHandler } from './$types';

const proxy: RequestHandler = async ({ request, url, fetch }) => {
  const internal = new URL(env.HIAGENT_API_INTERNAL ?? 'http://127.0.0.1:3035');
  internal.pathname = url.pathname;
  internal.search = url.search;
  const headers = new Headers();
  for (const name of ['origin', 'content-type', 'cookie', 'user-agent']) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  try {
    const response = await fetch(internal, {
      method: request.method, headers, body: request.method === 'POST' ? await request.arrayBuffer() : undefined,
      redirect: 'manual', signal: AbortSignal.timeout(24_000),
    });
    const output = new Headers({ 'cache-control': 'no-store', 'content-type': response.headers.get('content-type') ?? 'application/json' });
    for (const cookie of response.headers.getSetCookie()) output.append('set-cookie', cookie);
    return new Response(response.body, { status: response.status, headers: output });
  } catch {
    return Response.json({ message: 'HiAgent API is unavailable. Try again shortly.' }, { status: 503 });
  }
};

export const GET = proxy;
export const POST = proxy;
