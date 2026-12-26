import { api } from '../../../../lib/api';

/** A reviewer-checked, one-off download. There is no link that works on its own. */
export async function POST(request: Request): Promise<Response> {
  const origin = request.headers.get('origin');
  // The same comparison Next makes for its own forms. A missing origin is refused.
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  const sameHost = origin !== null && URL.canParse(origin) && new URL(origin).host === host;
  if (!sameHost) {
    return new Response('Not allowed.', { status: 403 });
  }
  const form = await request.formData();
  try {
    const file = await (
      await api()
    ).downloadDocument(String(form.get('claimId')), String(form.get('documentId')));
    return new Response(Buffer.from(file.contentBase64, 'base64'), {
      headers: {
        'content-type': file.mediaType,
        'content-disposition': `attachment; filename="document.${file.mediaType.split('/')[1]}"`,
        'cache-control': 'no-store',
      },
    });
  } catch {
    return new Response('Not available.', { status: 403 });
  }
}
