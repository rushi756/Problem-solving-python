import { getNeonDatabaseUrl, loadOrSeedNeonState } from '../src/server/neonRepo.js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'GET') {
    res.statusCode = 405;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
    return;
  }

  const dbUrl = getNeonDatabaseUrl();
  res.setHeader('Content-Type', 'application/json');

  if (!dbUrl) {
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: true, configured: false }));
    return;
  }

  try {
    const reqUrl = new URL(req.url ?? '/api/state', 'http://localhost');
    const activeMemberId = reqUrl.searchParams.get('activeMemberId') ?? 'mem-aarav';
    const state = await loadOrSeedNeonState(dbUrl, activeMemberId);
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: true, configured: true, provider: 'neon', state }));
  } catch (err) {
    res.statusCode = 500;
    res.end(
      JSON.stringify({
        ok: false,
        configured: true,
        error: err instanceof Error ? err.message : 'Failed to load Neon database state',
      })
    );
  }
}
