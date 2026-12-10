// Server-Only Supabase REST Client (zero external dependencies, locked RLS)
// Uses SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY strictly from server environment.

function getConfig() {
  const url = (process.env.SUPABASE_URL || '').trim().replace(/^['"]|['"]$/g, '').replace(/\/+$/, '');
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim().replace(/^['"]|['"]$/g, '');
  return { url, serviceKey, configured: Boolean(url && serviceKey) };
}

function isSupabaseConfigured() {
  return getConfig().configured;
}

async function supabaseRequest(path, { method = 'GET', query = '', body, prefer } = {}) {
  const { url, serviceKey, configured } = getConfig();
  if (!configured) {
    return { ok: false, status: 503, data: null, error: 'Supabase not configured' };
  }

  const endpoint = `${url}/rest/v1/${path}${query ? `?${query}` : ''}`;
  const headers = {
    apikey: serviceKey,
    'Content-Type': 'application/json'
  };
  // New Supabase Secret keys (sb_secret_...) are NOT JWTs and must only be passed in `apikey`
  if (!serviceKey.startsWith('sb_secret_')) {
    headers.Authorization = `Bearer ${serviceKey}`;
  }
  if (prefer) {
    headers.Prefer = prefer;
  }

  const res = await fetch(endpoint, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });

  const text = await res.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!res.ok) {
    return {
      ok: false,
      status: res.status,
      data: null,
      error: (data && (data.message || data.error)) || `Supabase error (${res.status})`
    };
  }

  return { ok: true, status: res.status, data };
}

async function selectRows(table, query = '') {
  return supabaseRequest(table, { method: 'GET', query });
}

async function insertRow(table, row) {
  return supabaseRequest(table, {
    method: 'POST',
    body: row,
    prefer: 'return=representation'
  });
}

async function upsertRow(table, row, onConflict) {
  const query = onConflict ? `on_conflict=${encodeURIComponent(onConflict)}` : '';
  return supabaseRequest(table, {
    method: 'POST',
    query,
    body: row,
    prefer: 'resolution=merge-duplicates,return=representation'
  });
}

async function updateRows(table, query, patch) {
  return supabaseRequest(table, {
    method: 'PATCH',
    query,
    body: patch,
    prefer: 'return=representation'
  });
}

async function deleteRows(table, query) {
  return supabaseRequest(table, {
    method: 'DELETE',
    query,
    prefer: 'return=representation'
  });
}

module.exports = {
  isSupabaseConfigured,
  selectRows,
  insertRow,
  upsertRow,
  updateRows,
  deleteRows
};
