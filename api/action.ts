import { executeNeonAction, getNeonDatabaseUrl, NeonActionPayload } from '../src/server/neonRepo.js';

async function readJsonBody(req: any): Promise<any> {
  if (req.body && typeof req.body === 'object') {
    return req.body;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf-8');
  return raw ? JSON.parse(raw) : {};
}

export default async function handler(req: any, res: any) {
  res.setHeader('Content-Type', 'application/json');

  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
    return;
  }

  const dbUrl = getNeonDatabaseUrl();
  if (!dbUrl) {
    res.statusCode = 503;
    res.end(JSON.stringify({ ok: false, configured: false, error: 'Neon DATABASE_URL is not configured.' }));
    return;
  }

  try {
    const payload = (await readJsonBody(req)) as NeonActionPayload;
    const result = await executeNeonAction(dbUrl, payload);
    res.statusCode = result.ok ? 200 : 400;
    res.end(JSON.stringify(result));
  } catch (err) {
    res.statusCode = 500;
    res.end(
      JSON.stringify({
        ok: false,
        error: err instanceof Error ? err.message : 'Neon database action failed',
      })
    );
  }
}
