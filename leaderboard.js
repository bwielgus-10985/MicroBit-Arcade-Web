// Public, read-only scoreboards. No service-role credentials are ever used.
export function validateRows(value, legacy = false) {
  if (!Array.isArray(value) || value.length > 10000) {
    throw new Error('Nieprawidłowa odpowiedź rankingu.');
  }
  return value.map((row, index) => {
    if (typeof row?.nickname !== 'string' || [...row.nickname].length < 1
        || [...row.nickname].length > 24
        || !Number.isInteger(row.score) || row.score < 0 || row.score > 999999
        || typeof row.created_at !== 'string' || !Number.isFinite(Date.parse(row.created_at))
        || (!legacy && (!Number.isInteger(row.place) || row.place < 1
            || typeof row.player_id !== 'string'
            || !/^[A-Za-z0-9_-]{1,16}$/.test(row.player_id)))) {
      throw new Error('Nieprawidłowa odpowiedź rankingu.');
    }
    return {
      place: legacy ? index + 1 : row.place,
      player_id: legacy ? null : row.player_id,
      nickname: row.nickname,
      score: row.score,
      created_at: row.created_at,
      legacy,
    };
  });
}

export function readConfig(config) {
  if (config?.mode === 'local') return {
    endpoint: '/rest/v1/rpc/leaderboard_v2',
    legacyEndpoint: '/rest/v1/rpc/leaderboard',
    headers: {}, local: true,
  };
  if (!config?.supabaseUrl || !config?.publicKey) return null;
  const url = new URL(config.supabaseUrl);
  if (url.protocol !== 'https:' || url.username || url.password
      || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('Nieprawidłowy adres usługi rankingu.');
  }
  const headers = { apikey: config.publicKey };
  if (config.publicKey.startsWith('eyJ')) headers.Authorization = `Bearer ${config.publicKey}`;
  return {
    endpoint: `${url.origin}/rest/v1/rpc/leaderboard_v2`,
    legacyEndpoint: `${url.origin}/rest/v1/rpc/leaderboard`,
    headers, local: false,
  };
}

async function postRanking(endpoint, config, fetcher) {
  return fetcher(endpoint, {
    method: 'POST',
    headers: { ...config.headers, 'Content-Type': 'application/json' },
    body: '{}',
    signal: AbortSignal.timeout(10000),
    cache: 'no-store',
    credentials: 'omit',
  });
}

export async function fetchRanking(config, fetcher = fetch) {
  let response = await postRanking(config.endpoint, config, fetcher);
  // When the new RPC has not yet been applied, retain the old working
  // leaderboard instead of showing an empty page.
  if (response.status === 404 && config.legacyEndpoint) {
    const fallback = await postRanking(config.legacyEndpoint, config, fetcher);
    if (!fallback.ok) throw new Error('Ranking jest chwilowo niedostępny.');
    return validateRows(await fallback.json(), true);
  }
  if (!response.ok) throw new Error('Nie udało się pobrać wyników.');
  return validateRows(await response.json(), false);
}
