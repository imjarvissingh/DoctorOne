import { api } from '../../../../lib/api';

export async function GET(): Promise<Response> {
  try {
    const data = await (await api()).exportAccount();
    return new Response(JSON.stringify(data, null, 2), {
      headers: {
        'content-type': 'application/json',
        'content-disposition': 'attachment; filename="doctorone-data.json"',
        'cache-control': 'no-store',
      },
    });
  } catch {
    return new Response('Sign in first.', { status: 401 });
  }
}
