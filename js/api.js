/* ============================================================
 * js/api.js (Versi Supabase — PostgreSQL RPC + Storage CDN)
 * Antarmuka Api.* 100% kompatibel dengan app.js & upload.js.
 * ============================================================ */

const Api = (() => {
  'use strict';

  class ApiError extends Error {
    constructor(message, code) {
      super(message);
      this.name = 'ApiError';
      this.code = code || 'ERROR';
    }
  }

  function baseUrl() {
    return String(APP_CONFIG.SUPABASE_URL || '').replace(/\/+$/, '');
  }

  function isConfigured() {
    return (
      APP_CONFIG.SUPABASE_URL_PATTERN.test(baseUrl()) &&
      Boolean(APP_CONFIG.SUPABASE_ANON_KEY) &&
      !APP_CONFIG.SUPABASE_ANON_KEY.startsWith('ISI-')
    );
  }

  function getToken() {
    try {
      return sessionStorage.getItem(APP_CONFIG.STORAGE_KEYS.TOKEN) || '';
    } catch (_) {
      return '';
    }
  }

  function setToken(token) {
    try {
      sessionStorage.setItem(APP_CONFIG.STORAGE_KEYS.TOKEN, token);
    } catch (_) { /* penyimpanan tidak tersedia */ }
  }

  function clearToken() {
    try {
      sessionStorage.removeItem(APP_CONFIG.STORAGE_KEYS.TOKEN);
    } catch (_) {}
  }

  function authHeaders(extra) {
    return Object.assign({
      apikey: APP_CONFIG.SUPABASE_ANON_KEY,
      Authorization: 'Bearer ' + APP_CONFIG.SUPABASE_ANON_KEY
    }, extra || {});
  }

  async function rpc(action, payload = {}, timeoutMs = APP_CONFIG.REQUEST_TIMEOUT_MS) {
    if (!isConfigured()) {
      throw new ApiError('SUPABASE_URL dan SUPABASE_ANON_KEY belum diisi di js/config.js.', 'CONFIG');
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    let json;
    try {
      const res = await fetch(baseUrl() + '/rest/v1/rpc/aset_rpc', {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          p_action: action,
          p_token: getToken(),
          p_payload: payload || {}
        }),
        signal: controller.signal,
        cache: 'no-store'
      });
      json = await res.json();
    } catch (err) {
      if (err && err.name === 'AbortError') {
        throw new ApiError('Koneksi terlalu lama. Periksa jaringan lalu coba lagi.', 'TIMEOUT');
      }
      if (err instanceof SyntaxError) {
        throw new ApiError('Respons server Supabase tidak valid.', 'BAD_RESPONSE');
      }
      throw new ApiError('Tidak dapat terhubung ke server Supabase. Periksa koneksi Anda.', 'NETWORK');
    } finally {
      clearTimeout(timer);
    }

    if (!json || typeof json !== 'object') {
      throw new ApiError('Respons server tidak valid.', 'BAD_RESPONSE');
    }

    if (json.success !== true) {
      const error = new ApiError(json.message || 'Permintaan gagal.', json.code || 'ERROR');
      if (error.code === 'UNAUTH') {
        window.dispatchEvent(new CustomEvent('auth:expired'));
      }
      throw error;
    }

    return json;
  }

  async function uploadToStorage(payload, timeoutMs = APP_CONFIG.UPLOAD_TIMEOUT_MS) {
    if (!isConfigured()) {
      throw new ApiError('SUPABASE_URL dan SUPABASE_ANON_KEY belum diisi di js/config.js.', 'CONFIG');
    }
    const bucket = APP_CONFIG.STORAGE_BUCKET || 'aset-files';
    const kode = String(payload.kode_aset || 'ASET').replace(/[^A-Za-z0-9_-]/g, '_');
    const cleanName = String(payload.fileName || 'file').replace(/[^A-Za-z0-9._-]/g, '_');
    const storagePath = kode + '/' + Date.now() + '_' + cleanName;

    let bodyBlob = payload.blob;
    if (!bodyBlob && payload.base64) {
      const bin = atob(payload.base64);
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      bodyBlob = new Blob([arr], { type: payload.mimeType || 'application/octet-stream' });
    }
    if (!bodyBlob) {
      throw new ApiError('Berkas tidak ditemukan untuk diunggah.', 'BAD_REQUEST');
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(baseUrl() + '/storage/v1/object/' + encodeURIComponent(bucket) + '/' + storagePath, {
        method: 'POST',
        headers: authHeaders({
          'Content-Type': payload.mimeType || bodyBlob.type || 'application/octet-stream',
          'x-upsert': 'true'
        }),
        body: bodyBlob,
        signal: controller.signal
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        throw new ApiError('Gagal mengunggah berkas ke Storage: ' + (errText || res.status), 'UPLOAD_FAILED');
      }
    } catch (err) {
      if (err instanceof ApiError) throw err;
      if (err && err.name === 'AbortError') {
        throw new ApiError('Unggah berkas melebihi batas waktu.', 'TIMEOUT');
      }
      throw new ApiError('Gagal menghubungi Supabase Storage.', 'NETWORK');
    } finally {
      clearTimeout(timer);
    }

    const publicUrl = baseUrl() + '/storage/v1/object/public/' + encodeURIComponent(bucket) + '/' + storagePath;
    return rpc('registerFile', {
      kode_aset: payload.kode_aset,
      jenis: payload.jenis,
      fileName: payload.nama_dokumen || payload.fileName,
      file_url: publicUrl,
      storage_path: storagePath
    });
  }

  async function call(action, payload = {}, timeoutMs = APP_CONFIG.REQUEST_TIMEOUT_MS) {
    if (action === 'uploadFile') {
      return uploadToStorage(payload, timeoutMs);
    }
    const res = await rpc(action, payload, timeoutMs);
    if (action === 'deleteDocument' && res.data && res.data.storage_path) {
      const bucket = APP_CONFIG.STORAGE_BUCKET || 'aset-files';
      fetch(baseUrl() + '/storage/v1/object/' + encodeURIComponent(bucket) + '/' + res.data.storage_path, {
        method: 'DELETE',
        headers: authHeaders()
      }).catch(() => {});
    }
    return res;
  }

  return {
    ApiError: ApiError,
    isConfigured: isConfigured,
    call: call,
    getToken: getToken,
    setToken: setToken,
    clearToken: clearToken,

    login: (username, password) => call('login', { username: username, password: password }),
    logout: () => call('logout'),
    me: () => call('me'),
    changePassword: (oldPassword, newPassword) =>
      call('changePassword', { oldPassword: oldPassword, newPassword: newPassword }),
    createUser: (data) => call('createUser', data),
    listUsers: () => call('listUsers'),

    getMaster: () => call('getMaster'),

    listAssets: (params) => call('listAssets', params || {}),
    getAsset: (kode) => call('getAsset', { kode_aset: kode }),
    createAsset: (data) => call('createAsset', data),
    updateAsset: (data) => call('updateAsset', data),
    deleteAsset: (kode) => call('deleteAsset', { kode_aset: kode }),
    restoreAsset: (kode) => call('restoreAsset', { kode_aset: kode }),

    uploadFile: (data) => call('uploadFile', data, APP_CONFIG.UPLOAD_TIMEOUT_MS),
    deleteDocument: (id) => call('deleteDocument', { id: id }),

    listAuditLog: (params) => call('listAuditLog', params || {}),

    listOpname: () => call('listOpname'),
    createOpname: (data) => call('createOpname', data),
    getOpname: (id) => call('getOpname', { id: id }),
    saveOpnameItem: (data) => call('saveOpnameItem', data),
    saveOpnameBatch: (data) => call('saveOpnameBatch', data, 60000),
    finishOpname: (id) => call('finishOpname', { id: id })
  };
})();

window.Api = Api;
window.api = Api;
