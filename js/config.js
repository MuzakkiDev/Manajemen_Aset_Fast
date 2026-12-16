/* ============================================================
 * js/config.js
 * Konstanta global. Satu-satunya berkas yang perlu diubah
 * ketika URL Web App Apps Script berubah.
 * ============================================================ */

const APP_CONFIG = Object.freeze({
  /**
   * Konfigurasi Supabase (diisi dari Project Settings > API di dashboard Supabase).
   */
  SUPABASE_URL: "https://qvvpfsndszxdjtgpudfp.supabase.co",
  SUPABASE_ANON_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InF2dnBmc25kc3p4ZGp0Z3B1ZGZwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTEzNTExMTksImV4cCI6MjEwNjkyNzExOX0.VuvLwmjVTpdl9vgwaZcWqvWIk_C8PacK5h1M4m6E2mg",
  STORAGE_BUCKET: "aset-files",

  APP_NAME: "Sistem Manajemen Aset",
  TZ: "Asia/Jakarta",

  PAGE_SIZE: 20,
  PAGE_SIZE_MAX: 100,
  LABEL_MAX: 300,
  WARRANTY_ALERT_DAYS: 60,

  REQUEST_TIMEOUT_MS: 30000,
  UPLOAD_TIMEOUT_MS: 120000,

  UPLOAD_MAX_BYTES: 10 * 1024 * 1024,
  RAW_IMG_MAX_BYTES: 50 * 1024 * 1024,
  IMG_MAX_SIDE: 1280,
  IMG_QUALITY: 0.7,
  IMG_TARGET_BYTES: 300 * 1024,
  ALLOWED_MIME: Object.freeze([
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/pdf",
  ]),

  DOC_JENIS: Object.freeze([
    "Foto",
    "Nota",
    "Garansi",
    "Manual",
    "BAST",
    "Lainnya",
  ]),

  KODE_PATTERN: /^[A-Z0-9-]{4,40}$/,
  SUPABASE_URL_PATTERN: /^https:\/\/[a-z0-9-]+\.supabase\.co$/i,

  ROLE_RANK: Object.freeze({ Viewer: 1, Operator: 2, Admin: 3 }),

  /** Token sesi disimpan di sessionStorage (hilang saat tab ditutup), bukan localStorage. */
  STORAGE_KEYS: Object.freeze({ TOKEN: "aset_token", THEME: "theme" }),
});

window.APP_CONFIG = APP_CONFIG;
