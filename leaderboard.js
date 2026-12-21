export function validateRows(value) {
  if (!Array.isArray(value) || value.length > 10) throw new Error('Nieprawidłowa odpowiedź rankingu.');
  return value.map(row => {
    if (typeof row?.nickname !== 'string' || [...row.nickname].length < 1 || [...row.nickname].length > 24
        || !Number.isInteger(row.score) || row.score < 0 || row.score > 999999
        || typeof row.created_at !== 'string' || !Number.isFinite(Date.parse(row.created_at))) {
      throw new Error('Nieprawidłowa odpowiedź rankingu.');
    }
    return { nickname: row.nickname, score: row.score, created_at: row.created_at };
  });
}

export function readConfig(config) {
  if (config?.mode === 'local') return { endpoint: '/rest/v1/rpc/leaderboard', headers: {}, local: true };
  if (!config?.supabaseUrl || !config?.publicKey) return null;
  const url = new URL(config.supabaseUrl);
  if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('Nieprawidłowy adres usługi rankingu.');
  }
  const headers = { apikey: config.publicKey };
  if (config.publicKey.startsWith('eyJ')) headers.Authorization = `Bearer ${config.publicKey}`;
  return { endpoint: `${url.origin}/rest/v1/rpc/leaderboard`, headers, local: false };
}

export async function fetchRanking(config, fetcher = fetch) {
  const response = await fetcher(config.endpoint, { method: 'POST',
    headers: { ...config.headers, 'Content-Type': 'application/json' }, body: '{}',
    signal: AbortSignal.timeout(10000), cache: 'no-store', credentials: 'omit' });
  if (!response.ok) throw new Error('Nie udało się pobrać wyników. Spróbuj ponownie za chwilę.');
  return validateRows(await response.json());
}
