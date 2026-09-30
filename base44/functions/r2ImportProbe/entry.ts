// TEMPORARY probe: the AWS SDK with a fetch-based request handler (its default
// Node HTTP handler hangs in this runtime). Deleted after the check.
import { secrets } from 'base44:runtime';

const fetchHandler = {
  async handle(request) {
    const url = new URL(`${request.protocol}//${request.hostname}${request.port ? ':' + request.port : ''}${request.path}`);
    const query = request.query || {};
    for (const k of Object.keys(query)) {
      const v = query[k];
      if (Array.isArray(v)) v.forEach((item) => item != null && url.searchParams.append(k, String(item)));
      else if (v != null) url.searchParams.append(k, String(v));
    }
    let body = request.body;
    if (body && typeof body.getReader === 'function') {
      const chunks = [];
      const reader = body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) chunks.push(value);
      }
      const size = chunks.reduce((n, c) => n + c.length, 0);
      const joined = new Uint8Array(size);
      let at = 0;
      for (const c of chunks) { joined.set(c, at); at += c.length; }
      body = joined;
    }
    const res = await fetch(url, {
      method: request.method,
      headers: request.headers,
      body: request.method === 'GET' || request.method === 'HEAD' ? undefined : body,
    });
    return { response: { statusCode: res.status, reason: res.statusText, headers: Object.fromEntries(res.headers), body: res.body } };
  },
};

export default async function (req) {
  const out = {};
  try {
    const { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } = await import('npm:@aws-sdk/client-s3@3.700.0');
    const { getSignedUrl } = await import('npm:@aws-sdk/s3-request-presigner@3.700.0');

    const bucket = secrets.get('R2_BUCKET_NAME');
    const publicDomain = String(secrets.get('R2_PUBLIC_DOMAIN') || '').replace(/\/+$/, '');
    const client = new S3Client({
      region: 'auto',
      endpoint: `https://${secrets.get('R2_ACCOUNT_ID')}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: secrets.get('R2_ACCESS_KEY_ID'),
        secretAccessKey: secrets.get('R2_SECRET_ACCESS_KEY'),
      },
      requestHandler: fetchHandler,
    });

    await client.send(new PutObjectCommand({
      Bucket: bucket,
      Key: 'intake/_checks/probe.txt',
      Body: new TextEncoder().encode('access labs probe'),
      ContentType: 'text/plain',
    }));
    out.put = true;

    const signed = await getSignedUrl(client, new GetObjectCommand({ Bucket: bucket, Key: 'intake/_checks/probe.txt' }), { expiresIn: 300 });
    const res = await fetch(signed);
    out.signedStatus = res.status;
    out.signedBody = (await res.text()).slice(0, 40);

    const publicRes = await fetch(`${publicDomain}/intake/_checks/probe.txt`);
    out.publicStatus = publicRes.status;
    out.publicBody = (await publicRes.text()).slice(0, 40);

    await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: 'intake/_checks/probe.txt' }));
    out.deleted = true;
  } catch (e) {
    out.error = String((e && e.message) || e).slice(0, 400);
    out.errorName = String((e && e.name) || '').slice(0, 80);
  }
  return Response.json(out);
}