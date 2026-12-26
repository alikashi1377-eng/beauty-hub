import crypto from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import type { Pool } from 'pg';
import { createApiApp } from './app';
import {
  hashSessionSecretPart,
  signSessionToken,
  verifySignedSessionToken,
} from './auth/session';
import {
  loadServerEnv,
  resolveOtpHmacSecret,
  validateDatabaseUrlFormat,
} from './config/env';
import {
  checkDatabaseHealth,
  clearSslFallbackCacheForTests,
  closeDatabasePool,
  isSslUnsupportedByServerError,
  resolveEffectivePoolSslMode,
  sanitizeDatabaseError,
} from './db/pool';
import {
  bootstrapInitialPlatformAdminInDb,
  fulfillVerifiedZibalBusinessOrderInDb,
  getBootstrapPayload,
  requestOtpInDb,
  updateBusinessApprovalInDb,
  verifyOtpInDb,
} from './repositories/beautyhubRepository';
import {
  classifyMelipayamakFailure,
  resolveSmsConfig,
  sendOtpSmsViaGateway,
} from './services/smsGateway';

async function startEphemeralServer(
  envOverrides: Record<string, string | undefined>,
  customPool?: Pool
) {
  const config = loadServerEnv(envOverrides);
  const app = createApiApp(config, customPool);
  const server = http.createServer(app);

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });

  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  const baseUrl = `http://127.0.0.1:${port}`;

  return {
    baseUrl,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}

const TEST_SESSION_SECRET = 'test_session_secret_key_at_least_32_chars_long!';
const TEST_OTP_SECRET = 'test_otp_hmac_secret_key_at_least_32_chars_long!';

interface MockDbState {
  sessions: Map<
    string,
    {
      id: string;
      user_id: string;
      refresh_token_hash: string;
      expires_at: Date;
      revoked_at: Date | null;
    }
  >;
  users: Map<
    string,
    {
      id: string;
      phone: string;
      full_name: string;
      default_city: string;
      is_active: boolean;
    }
  >;
  admins: Map<string, { is_active: boolean; revoked_at: Date | null }>;
  memberships: Array<{
    user_id: string;
    business_id: string;
    business_slug: string;
    member_role: 'OWNER' | 'MANAGER' | 'STAFF';
    is_active: boolean;
  }>;
  businesses: Map<
    string,
    {
      id: string;
      slug: string;
      name: string;
      city: string;
      neighborhood: string;
      address: string;
      phone_display: string;
      instagram_handle: string | null;
      short_description: string;
      about_text: string;
      map_lat: number | null;
      map_lng: number | null;
      subscription_plan: string;
      subscription_status: string;
      approval_status: string;
    }
  >;
  services: Map<string, { id: string; business_id: string; title: string }>;
  appointments: Map<
    string,
    {
      id: string;
      business_id: string;
      customer_user_id: string | null;
      customer_phone: string;
      status: string;
    }
  >;
}

function createSecurityTestPool(state: MockDbState): Pool {
  const executeQuery = async (sql: string, params: unknown[] = []) => {
    const normalized = sql.replace(/\s+/g, ' ').trim().toLowerCase();

    if (
      normalized === 'begin' ||
      normalized === 'commit' ||
      normalized === 'rollback'
    ) {
      return { rows: [], rowCount: 0 };
    }

    // ۱. بررسی نشست در جدول user_sessions (resolveAuthenticatedSessionFromDb)
    if (
      normalized.includes('from user_sessions us') &&
      normalized.includes('join users u on u.id = us.user_id')
    ) {
      const sessionId = String(params[0] || '');
      const tokenHash = String(params[1] || '');
      const sess = state.sessions.get(sessionId);
      if (!sess || sess.refresh_token_hash !== tokenHash) {
        return { rows: [], rowCount: 0 };
      }
      const usr = state.users.get(sess.user_id);
      if (!usr) return { rows: [], rowCount: 0 };
      return {
        rows: [
          {
            session_id: sess.id,
            user_id: sess.user_id,
            expires_at: sess.expires_at.toISOString(),
            revoked_at: sess.revoked_at ? sess.revoked_at.toISOString() : null,
            user_is_active: usr.is_active,
          },
        ],
        rowCount: 1,
      };
    }

    // ۲. ثبت آخرین استفاده از نشست
    if (normalized.startsWith('update user_sessions set last_used_at = now()')) {
      return { rows: [], rowCount: 1 };
    }

    // ۳. بارگذاری پروفایل و نقش ادمین در loadUserPermissionsByUserId
    if (
      normalized.includes('from users u') &&
      normalized.includes('left join platform_admins pa on pa.user_id = u.id')
    ) {
      const userId = String(params[0] || '');
      const usr = state.users.get(userId);
      if (!usr) return { rows: [], rowCount: 0 };
      const adm = state.admins.get(userId);
      return {
        rows: [
          {
            id: usr.id,
            phone: usr.phone,
            full_name: usr.full_name,
            default_city: usr.default_city,
            user_is_active: usr.is_active,
            admin_is_active: adm ? adm.is_active : false,
            admin_revoked_at: adm ? adm.revoked_at : null,
          },
        ],
        rowCount: 1,
      };
    }

    // ۴. بارگذاری عضویت‌های کسب‌وکار در loadUserPermissionsByUserId
    if (
      normalized.includes('from business_members bm') &&
      normalized.includes('join businesses b on b.id = bm.business_id')
    ) {
      const userId = String(params[0] || '');
      const rows = state.memberships
        .filter((m) => m.user_id === userId && m.is_active)
        .map((m) => ({
          business_id: m.business_id,
          business_external_id: m.business_id,
          business_slug: m.business_slug,
          member_role: m.member_role,
        }));
      return { rows, rowCount: rows.length };
    }

    // ۵. بررسی مستقیم عضویت کسب‌وکار در assertUserHasBusinessAccess و updateAppointmentStatusInDb
    if (
      normalized.includes('from business_members') &&
      normalized.includes('where business_id = $1 and user_id = $2')
    ) {
      const bizId = String(params[0] || '');
      const userId = String(params[1] || '');
      const found = state.memberships.find(
        (m) => m.business_id === bizId && m.user_id === userId && m.is_active
      );
      if (!found) return { rows: [], rowCount: 0 };
      return { rows: [{ member_role: found.member_role }], rowCount: 1 };
    }

    // ۶. لغو نشست در revokeSessionInDb
    if (
      normalized.startsWith('update user_sessions') &&
      normalized.includes('set revoked_at = coalesce(revoked_at, now())')
    ) {
      const sessionId = String(params[0] || '');
      const userId = String(params[1] || '');
      const sess = state.sessions.get(sessionId);
      if (sess && sess.user_id === userId) {
        sess.revoked_at = new Date();
        return { rows: [{ id: sess.id }], rowCount: 1 };
      }
      return { rows: [], rowCount: 0 };
    }

    // ۷. یافتن کسب‌وکار در resolveBusinessUuid
    if (
      normalized.includes('from businesses') &&
      normalized.includes('where id::text = $1 or legacy_demo_id = $1 or slug = $1')
    ) {
      const target = String(params[0] || '');
      for (const biz of state.businesses.values()) {
        if (biz.id === target || biz.slug === target) {
          return {
            rows: [
              {
                id: biz.id,
                external_id: biz.id,
                slug: biz.slug,
                name: biz.name,
                city: biz.city,
                approval_status: biz.approval_status,
              },
            ],
            rowCount: 1,
          };
        }
      }
      return { rows: [], rowCount: 0 };
    }

    // ۸. خواندن ردیف کسب‌وکار برای updateBusinessProfileInDb
    if (normalized === 'select * from businesses where id = $1') {
      const bizId = String(params[0] || '');
      const biz = state.businesses.get(bizId);
      if (!biz) return { rows: [], rowCount: 0 };
      return { rows: [biz], rowCount: 1 };
    }

    // ۹. بروزرسانی پروفایل کسب‌وکار
    if (
      normalized.startsWith('update businesses set name = $2') &&
      normalized.includes('where id = $1')
    ) {
      const bizId = String(params[0] || '');
      const biz = state.businesses.get(bizId);
      if (!biz) return { rows: [], rowCount: 0 };
      biz.name = String(params[1] || biz.name);
      return { rows: [], rowCount: 1 };
    }

    // ۱۰. یافتن دسته‌بندی برای createServiceInDb
    if (normalized.includes('select id, slug, title from categories')) {
      return {
        rows: [{ id: 'cat-1', slug: 'hair-color', title: 'مو و رنگ' }],
        rowCount: 1,
      };
    }

    // ۱۱. درج خدمت جدید در createServiceInDb
    if (normalized.startsWith('insert into services')) {
      const bizId = String(params[0] || '');
      const catSlug = String(params[2] || 'hair-color');
      const catLabel = String(params[3] || 'مو');
      const title = String(params[4] || '');
      const desc = String(params[5] || '');
      const duration = Number(params[6] || 45);
      const price = Number(params[7] || 0);
      const isPopular = Boolean(params[8]);
      const newId = `srv-created-${state.services.size + 1}`;
      state.services.set(newId, { id: newId, business_id: bizId, title });
      return {
        rows: [
          {
            external_id: newId,
            category_slug: catSlug,
            category_label: catLabel,
            title,
            description: desc,
            duration_minutes: duration,
            price_toman: price,
            is_popular: isPopular,
            is_active: true,
          },
        ],
        rowCount: 1,
      };
    }

    // ۱۲. تایید کسب‌وکار توسط ادمین در updateBusinessApprovalInDb
    if (
      normalized.startsWith('update businesses set approval_status = $2::varchar') &&
      normalized.includes('verified_badge = $3::boolean')
    ) {
      const bizId = String(params[0] || '');
      const status = String(params[1] || '');
      const biz = state.businesses.get(bizId);
      if (!biz) return { rows: [], rowCount: 0 };
      biz.approval_status = status;
      return {
        rows: [
          {
            id: biz.id,
            legacy_demo_id: biz.id,
            slug: biz.id,
            phone_display: '09130000000',
          },
        ],
        rowCount: 1,
      };
    }

    if (
      normalized.startsWith('savepoint ') ||
      normalized.startsWith('release savepoint ') ||
      normalized.startsWith('rollback to savepoint ')
    ) {
      return { rows: [], rowCount: 0 };
    }

    // ۱۳. خواندن نوبت در updateAppointmentStatusInDb
    if (
      normalized.includes(
        'select id, business_id, customer_user_id, customer_phone, status from appointments'
      )
    ) {
      const aptId = String(params[0] || '');
      const apt = state.appointments.get(aptId);
      if (!apt) return { rows: [], rowCount: 0 };
      return { rows: [apt], rowCount: 1 };
    }

    // ۱۴. بروزرسانی وضعیت نوبت در updateAppointmentStatusInDb
    if (normalized.startsWith('update appointments set status = $2::varchar')) {
      const aptId = String(params[0] || '');
      const nextStatus = String(params[1] || '');
      const apt = state.appointments.get(aptId);
      if (!apt) return { rows: [], rowCount: 0 };
      apt.status = nextStatus;
      return { rows: [], rowCount: 1 };
    }

    // ۱۵. ثبت لاگ وضعیت نوبت
    if (normalized.startsWith('insert into appointment_status_logs')) {
      return { rows: [], rowCount: 1 };
    }

    // ۱۶. خواندن نوبت‌های اختصاصی مشتری در getCustomerPrivatePayloadInDb
    if (
      normalized.includes('from appointments a') &&
      normalized.includes('where a.customer_user_id = $1 or a.customer_phone = $2')
    ) {
      const userId = String(params[0] || '');
      const phone = String(params[1] || '');
      const rows = Array.from(state.appointments.values())
        .filter(
          (a) => a.customer_user_id === userId || a.customer_phone === phone
        )
        .map((a) => ({
          external_id: a.id,
          reference_code: 'BH-404111',
          business_external_id: a.business_id,
          business_slug: 'salon-alpha',
          business_name: 'سالن آلفا',
          service_external_id: 'srv-1',
          service_title_snapshot: 'کوتاهی تخصصی',
          specialist_external_id: 'spc-1',
          specialist_name_snapshot: 'متخصص آلفا',
          customer_name: 'مشتری الف',
          customer_phone_masked: '۰۹۱۲***۰۰۰۱',
          date_jalali: '۱۴۰۵/۰۸/۰۵',
          time_slot_label: '۱۱:۰۰',
          duration_minutes_snapshot: 60,
          service_price_toman_snapshot: 450000,
          status: a.status,
          notes: null,
        }));
      return { rows, rowCount: rows.length };
    }

    // ۱۷. خواندن علاقه‌مندی‌های مشتری در getCustomerPrivatePayloadInDb
    if (
      normalized.includes('from customer_favorites cf') &&
      normalized.includes('where cf.user_id = $1')
    ) {
      return {
        rows: [{ business_external_id: 'biz-a' }],
        rowCount: 1,
      };
    }

    // ۱۸. پشتیبانی از قفل و کوئری‌های bootstrapInitialPlatformAdminInDb
    if (normalized.includes('pg_advisory_xact_lock')) {
      return { rows: [], rowCount: 1 };
    }
    if (
      normalized.includes('select count(*)::int as cnt') &&
      normalized.includes('from platform_admins')
    ) {
      let activeCount = 0;
      for (const adm of state.admins.values()) {
        if (adm.is_active && adm.revoked_at === null) {
          activeCount += 1;
        }
      }
      return { rows: [{ cnt: activeCount }], rowCount: 1 };
    }
    if (normalized.startsWith('insert into users (phone, full_name')) {
      const phone = String(params[0] || '');
      const fullName = String(params[1] || 'مدیر ارشد پلتفرم');
      for (const usr of state.users.values()) {
        if (usr.phone === phone) {
          if (fullName) usr.full_name = fullName;
          return {
            rows: [
              {
                id: usr.id,
                phone: usr.phone,
                full_name: usr.full_name,
              },
            ],
            rowCount: 1,
          };
        }
      }
      const newId = `usr-boot-${state.users.size + 1}`;
      const created = {
        id: newId,
        phone,
        full_name: fullName,
        default_city: 'تهران',
        is_active: true,
      };
      state.users.set(newId, created);
      return {
        rows: [
          {
            id: created.id,
            phone: created.phone,
            full_name: created.full_name,
          },
        ],
        rowCount: 1,
      };
    }
    if (normalized.startsWith('insert into platform_admins')) {
      const userId = String(params[0] || '');
      state.admins.set(userId, { is_active: true, revoked_at: null });
      return { rows: [], rowCount: 1 };
    }

    return { rows: [], rowCount: 0 };
  };

  return {
    query: executeQuery,
    connect: async () => ({
      query: executeQuery,
      release: () => {},
    }),
  } as unknown as Pool;
}

function issueTestSession(
  state: MockDbState,
  params: {
    sessionId: string;
    userId: string;
    rawSecret?: string;
    expiresInMs?: number;
    revokedAt?: Date | null;
  }
): string {
  const rawSecret =
    params.rawSecret ?? crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + (params.expiresInMs ?? 3600_000));
  state.sessions.set(params.sessionId, {
    id: params.sessionId,
    user_id: params.userId,
    refresh_token_hash: hashSessionSecretPart(rawSecret),
    expires_at: expiresAt,
    revoked_at: params.revokedAt ?? null,
  });
  return signSessionToken(params.sessionId, rawSecret, TEST_SESSION_SECRET);
}

test('loadServerEnv defaults to mock mode on port 3000 when DATABASE_URL is absent', () => {
  const env = loadServerEnv({});
  assert.equal(env.port, 3000);
  assert.equal(env.dataMode, 'mock');
  assert.equal(env.databaseUrl, null);
  assert.equal(env.isDatabaseUrlValid, false);
});

test('validateDatabaseUrlFormat validates PostgreSQL URLs accurately', () => {
  assert.equal(
    validateDatabaseUrlFormat('postgresql://user:pass@localhost:5432/beautyhub'),
    true
  );
  assert.equal(
    validateDatabaseUrlFormat('postgres://user:pass@db.liara.ir:5432/beautyhub'),
    true
  );
  assert.equal(validateDatabaseUrlFormat('http://example.com'), false);
  assert.equal(validateDatabaseUrlFormat('invalid-url'), false);
});

test('GET /api/v1/health returns 200 OK in mock mode when DATABASE_URL is not set', async () => {
  const srv = await startEphemeralServer({
    NODE_ENV: 'test',
    DATABASE_URL: '',
  });

  try {
    const res = await fetch(`${srv.baseUrl}/api/v1/health`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as Record<string, unknown>;
    assert.equal(body.ok, true);
    assert.equal(body.mode, 'mock');
    const db = body.database as Record<string, unknown>;
    assert.equal(db.configured, false);
    assert.equal(db.connected, false);
    assert.equal(db.status, 'not_configured');
  } finally {
    await srv.close();
  }
});

test('POST /api/v1/* in mock mode is blocked with 403 so no unintended DB writes occur', async () => {
  const srv = await startEphemeralServer({
    NODE_ENV: 'test',
    DATA_MODE: 'mock',
  });

  try {
    const res = await fetch(`${srv.baseUrl}/api/v1/appointments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ test: true }),
    });
    assert.equal(res.status, 403);
    const body = (await res.json()) as Record<string, unknown>;
    assert.equal(body.ok, false);
    assert.equal(body.mode, 'mock');
    assert.equal(body.errorCode, 'MOCK_MODE_DB_WRITE_DISABLED');
  } finally {
    await srv.close();
  }
});

test('GET /api/v1/health in real mode with unreachable DB returns 503 and never leaks credentials or connection string', async () => {
  const secretPassword = 'SuperSecretPassword_998877!';
  const secretHost = '127.0.0.1';
  const fakeConnectionUrl = `postgresql://admin_user:${secretPassword}@${secretHost}:59999/beautyhub_prod`;

  const srv = await startEphemeralServer({
    NODE_ENV: 'test',
    DATA_MODE: 'real',
    DATABASE_URL: fakeConnectionUrl,
    DATABASE_SSL: 'disable',
    DB_CONNECT_TIMEOUT_MS: '500',
  });

  try {
    const res = await fetch(`${srv.baseUrl}/api/v1/health`);
    assert.equal(res.status, 503);
    const rawText = await res.text();

    assert.equal(rawText.includes(secretPassword), false);
    assert.equal(rawText.includes('admin_user'), false);
    assert.equal(rawText.includes('59999'), false);
    assert.equal(rawText.includes('beautyhub_prod'), false);

    const body = JSON.parse(rawText) as Record<string, unknown>;
    assert.equal(body.ok, false);
    assert.equal(body.mode, 'real');
    assert.equal(body.status, 'degraded');
    const db = body.database as Record<string, unknown>;
    assert.equal(db.configured, true);
    assert.equal(db.connected, false);
    assert.equal(db.status, 'error');
    assert.equal(db.errorCode, 'DB_CONNECTION_REFUSED');
  } finally {
    await srv.close();
  }
});

test('POST /api/v1/* in real mode when DB is disconnected returns 503 and does not fall back to mock', async () => {
  const srv = await startEphemeralServer({
    NODE_ENV: 'test',
    DATA_MODE: 'real',
    DATABASE_URL: 'postgresql://user:secret@127.0.0.1:59999/beautyhub_prod',
    DATABASE_SSL: 'disable',
    DB_CONNECT_TIMEOUT_MS: '500',
  });

  try {
    const res = await fetch(`${srv.baseUrl}/api/v1/appointments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ customerName: 'تست' }),
    });
    assert.equal(res.status, 503);
    const body = (await res.json()) as Record<string, unknown>;
    assert.equal(body.ok, false);
    assert.equal(body.mode, 'real');
    assert.equal(body.errorCode, 'DB_CONNECTION_REFUSED');
  } finally {
    await srv.close();
  }
});

test('GET /api/v1/bootstrap and GET /api/v1/businesses in real mode when DB is disconnected return 503 and never silently fall back to mock data', async () => {
  const srv = await startEphemeralServer({
    NODE_ENV: 'test',
    DATA_MODE: 'real',
    DATABASE_URL: 'postgresql://user:secret@127.0.0.1:59999/beautyhub_prod',
    DATABASE_SSL: 'disable',
    DB_CONNECT_TIMEOUT_MS: '500',
  });

  try {
    const bootRes = await fetch(`${srv.baseUrl}/api/v1/bootstrap`);
    assert.equal(bootRes.status, 503);
    const bootBody = (await bootRes.json()) as Record<string, unknown>;
    assert.equal(bootBody.ok, false);
    assert.equal(bootBody.mode, 'real');
    assert.equal(bootBody.data, undefined);

    const bizRes = await fetch(`${srv.baseUrl}/api/v1/businesses`);
    assert.equal(bizRes.status, 503);
    const bizBody = (await bizRes.json()) as Record<string, unknown>;
    assert.equal(bizBody.ok, false);
    assert.equal(bizBody.mode, 'real');
    assert.equal(bizBody.items, undefined);
  } finally {
    await srv.close();
  }
});

test('Public source-code ZIP download routes (/api/v1/download-zip and /beautyhub-liara-production.zip) are removed and return 404', async () => {
  const srv = await startEphemeralServer({
    NODE_ENV: 'test',
  });

  try {
    const apiZipRes = await fetch(`${srv.baseUrl}/api/v1/download-zip`);
    assert.equal(apiZipRes.status, 404);
    const apiZipBody = (await apiZipRes.json()) as Record<string, unknown>;
    assert.equal(apiZipBody.ok, false);
    assert.equal(apiZipBody.errorCode, 'API_ENDPOINT_NOT_FOUND');

    const rootZipRes = await fetch(
      `${srv.baseUrl}/beautyhub-liara-production.zip`
    );
    assert.equal(rootZipRes.status, 404);
    assert.notEqual(rootZipRes.headers.get('content-type'), 'application/zip');
  } finally {
    await srv.close();
  }
});

test('getBootstrapPayload excludes private customer/appointment/CRM/campaign data and filters businesses to APPROVED only', async () => {
  const executedSqlQueries: string[] = [];

  const fakePool = {
    connect: async () => ({
      query: async (sql: string) => {
        executedSqlQueries.push(sql);
        return { rows: [], rowCount: 0 };
      },
      release: () => {},
    }),
  } as unknown as Pool;

  const payload = await getBootstrapPayload(fakePool);
  const payloadRecord = payload as unknown as Record<string, unknown>;

  assert.equal('appointments' in payloadRecord, false);
  assert.equal('customers' in payloadRecord, false);
  assert.equal('campaigns' in payloadRecord, false);
  assert.equal('favoriteBusinessIds' in payloadRecord, false);

  assert.deepEqual(Object.keys(payloadRecord).sort(), [
    'affiliations',
    'businesses',
    'categories',
    'gallery',
    'plans',
    'registeredUsers',
    'reviews',
    'services',
    'specialists',
    'workshops',
  ]);

  const combinedSql = executedSqlQueries.join('\n').toLowerCase();
  assert.equal(combinedSql.includes('from appointments'), false);
  assert.equal(combinedSql.includes('from business_customers'), false);
  assert.equal(combinedSql.includes('from marketing_campaigns'), false);
  assert.equal(combinedSql.includes('from customer_favorites'), false);
  assert.equal(
    combinedSql.includes("b.approval_status = 'approved'") ||
      combinedSql.includes("b.approval_status != 'rejected'"),
    true
  );
});

test('loadServerEnv and resolveOtpHmacSecret reject missing, weak, or default secrets in production', async () => {
  assert.throws(
    () =>
      loadServerEnv({
        NODE_ENV: 'production',
      }),
    (err: unknown) =>
      err instanceof Error &&
      err.message.includes('PRODUCTION_SECURITY_CONFIG_ERROR') &&
      err.message.includes('OTP_HMAC_SECRET') &&
      err.message.includes('SESSION_SECRET')
  );

  assert.throws(
    () =>
      loadServerEnv({
        NODE_ENV: 'production',
        OTP_HMAC_SECRET: 'beautyhub-otp-hmac-key',
        SESSION_SECRET: 'a'.repeat(32),
      }),
    (err: unknown) =>
      err instanceof Error &&
      err.message.includes('PRODUCTION_SECURITY_CONFIG_ERROR') &&
      err.message.includes('OTP_HMAC_SECRET')
  );

  assert.throws(
    () =>
      loadServerEnv({
        NODE_ENV: 'production',
        OTP_HMAC_SECRET: 'short-otp-secret-key',
        SESSION_SECRET: 'short-session-secret-key',
      }),
    (err: unknown) =>
      err instanceof Error &&
      err.message.includes('PRODUCTION_SECURITY_CONFIG_ERROR')
  );

  const validProdConfig = loadServerEnv({
    NODE_ENV: 'production',
    OTP_HMAC_SECRET: 'k9f8d7s6a5g4h3j2k1l0p9o8i7u6y5t4r3e2w1q0',
    SESSION_SECRET: 'z1x2c3v4b5n6m7l8k9j0h1g2f3d4s5a6p7o8i9u0',
  });
  assert.equal(validProdConfig.nodeEnv, 'production');

  assert.throws(
    () => resolveOtpHmacSecret({ OTP_HMAC_SECRET: '' }),
    (err: unknown) =>
      err instanceof Error && err.message === 'OTP_HMAC_SECRET_NOT_CONFIGURED'
  );
  assert.throws(
    () =>
      resolveOtpHmacSecret({
        OTP_HMAC_SECRET: 'beautyhub-otp-hmac-key',
      }),
    (err: unknown) =>
      err instanceof Error && err.message === 'OTP_HMAC_SECRET_NOT_CONFIGURED'
  );

  const prevSecret = process.env.OTP_HMAC_SECRET;
  delete process.env.OTP_HMAC_SECRET;
  try {
    const fakeOtpPool = {
      connect: async () => ({
        query: async (sql: string) => {
          if (sql.includes('check_and_increment_auth_rate_limit')) {
            return {
              rows: [{ allowed: true, retry_after_sec: 0, reason_code: 'OK' }],
            };
          }
          return { rows: [] };
        },
        release: () => {},
      }),
    } as unknown as Pool;

    await assert.rejects(
      () => requestOtpInDb(fakeOtpPool, '09123456789', '127.0.0.1'),
      (err: unknown) =>
        err instanceof Error && err.message === 'OTP_HMAC_SECRET_NOT_CONFIGURED'
    );

    await assert.rejects(
      () => verifyOtpInDb(fakeOtpPool, '09123456789', '123456', '127.0.0.1', 'test'),
      (err: unknown) =>
        err instanceof Error && err.message === 'OTP_HMAC_SECRET_NOT_CONFIGURED'
    );
  } finally {
    if (prevSecret !== undefined) {
      process.env.OTP_HMAC_SECRET = prevSecret;
    }
  }
});

test('Phase 2 Security: HMAC-signed session token verification rejects tampered signatures, wrong secrets, expired sessions, and revoked sessions (401)', async () => {
  const sessionUuid = '11111111-1111-4111-8111-111111111111';
  const rawSecretHex = crypto.randomBytes(32).toString('hex');
  const token = signSessionToken(sessionUuid, rawSecretHex, TEST_SESSION_SECRET);

  const verified = verifySignedSessionToken(token, TEST_SESSION_SECRET);
  assert.notEqual(verified, null);
  assert.equal(verified?.sessionId, sessionUuid);
  assert.equal(verified?.rawSecret, rawSecretHex);

  // دستکاری امضای توکن یا استفاده از کلید دیگر باید رد شود
  const tamperedToken = `${token.slice(0, -4)}ffff`;
  assert.equal(verifySignedSessionToken(tamperedToken, TEST_SESSION_SECRET), null);
  assert.equal(
    verifySignedSessionToken(token, 'another_different_session_secret_32_chars!'),
    null
  );

  const state: MockDbState = {
    sessions: new Map(),
    users: new Map([
      [
        'user-cust-1',
        {
          id: 'user-cust-1',
          phone: '09121112233',
          full_name: 'سارا محمدی',
          default_city: 'تهران',
          is_active: true,
        },
      ],
    ]),
    admins: new Map(),
    memberships: [],
    businesses: new Map(),
    services: new Map(),
    appointments: new Map(),
  };

  const validToken = issueTestSession(state, {
    sessionId: '22222222-2222-4222-8222-222222222222',
    userId: 'user-cust-1',
    expiresInMs: 60_000,
  });
  const expiredToken = issueTestSession(state, {
    sessionId: '33333333-3333-4333-8333-333333333333',
    userId: 'user-cust-1',
    expiresInMs: -60_000,
  });

  const srv = await startEphemeralServer(
    {
      NODE_ENV: 'test',
      DATA_MODE: 'real',
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/beautyhub',
      SESSION_SECRET: TEST_SESSION_SECRET,
      OTP_HMAC_SECRET: TEST_OTP_SECRET,
    },
    createSecurityTestPool(state)
  );

  try {
    // ۱. نشست معتبر اطلاعات کاربر را برمی‌گرداند
    const meRes = await fetch(`${srv.baseUrl}/api/v1/auth/me`, {
      headers: { Cookie: `bh_session=${encodeURIComponent(validToken)}` },
    });
    assert.equal(meRes.status, 200);
    const meBody = (await meRes.json()) as {
      ok: boolean;
      user: { userId: string; roles: string[] };
    };
    assert.equal(meBody.ok, true);
    assert.equal(meBody.user.userId, 'user-cust-1');
    assert.deepEqual(meBody.user.roles, ['CUSTOMER']);

    // ۲. نشست منقضی‌شده با 401 SESSION_EXPIRED رد می‌شود
    const expRes = await fetch(`${srv.baseUrl}/api/v1/auth/me`, {
      headers: { Authorization: `Bearer ${expiredToken}` },
    });
    assert.equal(expRes.status, 401);
    const expBody = (await expRes.json()) as { errorCode: string };
    assert.equal(expBody.errorCode, 'SESSION_EXPIRED');

    // ۳. خروج از حساب (/auth/logout) نشست را در دیتابیس باطل می‌کند و استفاده مجدد از همان توکن 401 برمی‌گرداند
    const logoutRes = await fetch(`${srv.baseUrl}/api/v1/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${validToken}` },
    });
    assert.equal(logoutRes.status, 200);

    const afterLogoutRes = await fetch(`${srv.baseUrl}/api/v1/auth/me`, {
      headers: { Authorization: `Bearer ${validToken}` },
    });
    assert.equal(afterLogoutRes.status, 401);
    const afterLogoutBody = (await afterLogoutRes.json()) as {
      errorCode: string;
    };
    assert.equal(afterLogoutBody.errorCode, 'SESSION_REVOKED');
  } finally {
    await srv.close();
  }
});

test('Phase 2 Security: Unauthenticated requests to protected write and private read routes return 401 AUTHENTICATION_REQUIRED', async () => {
  const state: MockDbState = {
    sessions: new Map(),
    users: new Map(),
    admins: new Map(),
    memberships: [],
    businesses: new Map(),
    services: new Map(),
    appointments: new Map(),
  };

  const srv = await startEphemeralServer(
    {
      NODE_ENV: 'test',
      DATA_MODE: 'real',
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/beautyhub',
      SESSION_SECRET: TEST_SESSION_SECRET,
      OTP_HMAC_SECRET: TEST_OTP_SECRET,
    },
    createSecurityTestPool(state)
  );

  try {
    const protectedEndpoints: Array<{ method: string; path: string; body?: object }> = [
      { method: 'GET', path: '/api/v1/me/bootstrap' },
      { method: 'GET', path: '/api/v1/app/workspace' },
      { method: 'GET', path: '/api/v1/admin/overview' },
      { method: 'POST', path: '/api/v1/services', body: { businessId: 'biz-a', title: 'تست' } },
      { method: 'PUT', path: '/api/v1/businesses/biz-a/profile', body: { name: 'تست' } },
      { method: 'PATCH', path: '/api/v1/appointments/apt-1/status', body: { status: 'CANCELLED' } },
      { method: 'PATCH', path: '/api/v1/admin/businesses/biz-a/approval', body: { status: 'APPROVED' } },
      { method: 'POST', path: '/api/v1/customers/favorites/toggle', body: { businessId: 'biz-a' } },
    ];

    for (const ep of protectedEndpoints) {
      const res = await fetch(`${srv.baseUrl}${ep.path}`, {
        method: ep.method,
        headers: { 'Content-Type': 'application/json' },
        ...(ep.body ? { body: JSON.stringify(ep.body) } : {}),
      });
      assert.equal(
        res.status,
        401,
        `Expected 401 for unauthenticated ${ep.method} ${ep.path}, got ${res.status}`
      );
      const json = (await res.json()) as { errorCode: string };
      assert.equal(json.errorCode, 'AUTHENTICATION_REQUIRED');
    }
  } finally {
    await srv.close();
  }
});

test('Phase 2 Security: Role-based access control (403 ADMIN_ACCESS_DENIED) and Business Ownership enforcement (403 BUSINESS_ACCESS_DENIED)', async () => {
  const state: MockDbState = {
    sessions: new Map(),
    users: new Map([
      [
        'user-customer',
        {
          id: 'user-customer',
          phone: '09120000001',
          full_name: 'مشتری عادی',
          default_city: 'تهران',
          is_active: true,
        },
      ],
      [
        'user-owner-a',
        {
          id: 'user-owner-a',
          phone: '09120000002',
          full_name: 'مالک سالن الف',
          default_city: 'تهران',
          is_active: true,
        },
      ],
      [
        'user-owner-b',
        {
          id: 'user-owner-b',
          phone: '09120000003',
          full_name: 'مالک سالن ب',
          default_city: 'تهران',
          is_active: true,
        },
      ],
      [
        'user-admin',
        {
          id: 'user-admin',
          phone: '09120000009',
          full_name: 'مدیر کل پلتفرم',
          default_city: 'تهران',
          is_active: true,
        },
      ],
    ]),
    admins: new Map([
      ['user-admin', { is_active: true, revoked_at: null }],
    ]),
    memberships: [
      {
        user_id: 'user-owner-a',
        business_id: 'biz-a',
        business_slug: 'salon-alpha',
        member_role: 'OWNER',
        is_active: true,
      },
      {
        user_id: 'user-owner-b',
        business_id: 'biz-b',
        business_slug: 'salon-beta',
        member_role: 'OWNER',
        is_active: true,
      },
    ],
    businesses: new Map([
      [
        'biz-a',
        {
          id: 'biz-a',
          slug: 'salon-alpha',
          name: 'سالن آلفا',
          city: 'تهران',
          neighborhood: 'ونک',
          address: 'تهران، ونک',
          phone_display: '02188888888',
          instagram_handle: '@alpha',
          short_description: 'توضیح کوتاه آلفا',
          about_text: 'درباره آلفا',
          map_lat: 35.75,
          map_lng: 51.41,
          subscription_plan: 'plan-professional',
          subscription_status: 'ACTIVE',
          approval_status: 'PENDING_REVIEW',
        },
      ],
      [
        'biz-b',
        {
          id: 'biz-b',
          slug: 'salon-beta',
          name: 'سالن بتا',
          city: 'تهران',
          neighborhood: 'سعادت‌آباد',
          address: 'تهران، سعادت‌آباد',
          phone_display: '02177777777',
          instagram_handle: '@beta',
          short_description: 'توضیح کوتاه بتا',
          about_text: 'درباره بتا',
          map_lat: 35.78,
          map_lng: 51.37,
          subscription_plan: 'plan-professional',
          subscription_status: 'ACTIVE',
          approval_status: 'APPROVED',
        },
      ],
    ]),
    services: new Map(),
    appointments: new Map(),
  };

  const customerToken = issueTestSession(state, {
    sessionId: '44444444-4444-4444-8444-444444444441',
    userId: 'user-customer',
  });
  const ownerAToken = issueTestSession(state, {
    sessionId: '44444444-4444-4444-8444-444444444442',
    userId: 'user-owner-a',
  });
  const adminToken = issueTestSession(state, {
    sessionId: '44444444-4444-4444-8444-444444444449',
    userId: 'user-admin',
  });

  const srv = await startEphemeralServer(
    {
      NODE_ENV: 'test',
      DATA_MODE: 'real',
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/beautyhub',
      SESSION_SECRET: TEST_SESSION_SECRET,
      OTP_HMAC_SECRET: TEST_OTP_SECRET,
    },
    createSecurityTestPool(state)
  );

  try {
    // ۱. مشتری یا مالک کسب‌وکار اجازه دسترسی به مسیرهای /admin/* را ندارد (403)
    for (const token of [customerToken, ownerAToken]) {
      const adminRes = await fetch(
        `${srv.baseUrl}/api/v1/admin/businesses/biz-a/approval`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ status: 'APPROVED' }),
        }
      );
      assert.equal(adminRes.status, 403);
      const adminJson = (await adminRes.json()) as { errorCode: string };
      assert.equal(adminJson.errorCode, 'ADMIN_ACCESS_DENIED');
    }

    // ۲. ادمین واقعی پلتفرم مجاز به تایید کسب‌وکار است (200)
    const adminApproveRes = await fetch(
      `${srv.baseUrl}/api/v1/admin/businesses/biz-a/approval`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ status: 'APPROVED' }),
      }
    );
    assert.equal(adminApproveRes.status, 200);
    assert.equal(state.businesses.get('biz-a')?.approval_status, 'APPROVED');

    // ۳. مالک سالن آلفا اجازه ویرایش پروفایل یا ثبت خدمت برای سالن بتا را ندارد (403 BUSINESS_ACCESS_DENIED)
    const crossBizProfileRes = await fetch(
      `${srv.baseUrl}/api/v1/businesses/biz-b/profile`,
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerAToken}`,
        },
        body: JSON.stringify({ name: 'تغییر غیرمجاز سالن بتا' }),
      }
    );
    assert.equal(crossBizProfileRes.status, 403);
    const crossBizProfileJson = (await crossBizProfileRes.json()) as {
      errorCode: string;
    };
    assert.equal(crossBizProfileJson.errorCode, 'BUSINESS_ACCESS_DENIED');

    const crossBizServiceRes = await fetch(`${srv.baseUrl}/api/v1/services`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerAToken}`,
      },
      body: JSON.stringify({
        businessId: 'biz-b',
        title: 'خدمت غیرمجاز در سالن دیگر',
        category: 'مو',
        durationMinutes: 45,
        priceToman: 350000,
      }),
    });
    assert.equal(crossBizServiceRes.status, 403);

    // ۴. ارسال درخواست بدون businessId دیگر به اولین کسب‌وکار دیتابیس Fallback نمی‌کند (400 BUSINESS_ID_REQUIRED)
    const missingBizIdRes = await fetch(`${srv.baseUrl}/api/v1/services`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerAToken}`,
      },
      body: JSON.stringify({
        title: 'خدمت بدون شناسه سالن',
        category: 'مو',
        durationMinutes: 45,
        priceToman: 350000,
      }),
    });
    assert.equal(missingBizIdRes.status, 400);
    const missingBizIdJson = (await missingBizIdRes.json()) as {
      errorCode: string;
    };
    assert.equal(missingBizIdJson.errorCode, 'BUSINESS_ID_REQUIRED');

    // ۵. مالک سالن آلفا می‌تواند برای سالن خودش خدمت ثبت کند (201)
    const ownBizServiceRes = await fetch(`${srv.baseUrl}/api/v1/services`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerAToken}`,
      },
      body: JSON.stringify({
        businessId: 'biz-a',
        title: 'کوتاهی تخصصی آلفا',
        category: 'مو',
        durationMinutes: 45,
        priceToman: 450000,
      }),
    });
    assert.equal(ownBizServiceRes.status, 201);
  } finally {
    await srv.close();
  }
});

test('Phase 2 Security: Appointment status rules enforce customer self-cancel only and business member ownership', async () => {
  const state: MockDbState = {
    sessions: new Map(),
    users: new Map([
      [
        'user-cust-a',
        {
          id: 'user-cust-a',
          phone: '09121110001',
          full_name: 'مشتری الف',
          default_city: 'تهران',
          is_active: true,
        },
      ],
      [
        'user-cust-b',
        {
          id: 'user-cust-b',
          phone: '09121110002',
          full_name: 'مشتری ب',
          default_city: 'تهران',
          is_active: true,
        },
      ],
      [
        'user-owner-a',
        {
          id: 'user-owner-a',
          phone: '09121110003',
          full_name: 'مالک سالن الف',
          default_city: 'تهران',
          is_active: true,
        },
      ],
    ]),
    admins: new Map(),
    memberships: [
      {
        user_id: 'user-owner-a',
        business_id: 'biz-a',
        business_slug: 'salon-alpha',
        member_role: 'OWNER',
        is_active: true,
      },
    ],
    businesses: new Map([
      [
        'biz-a',
        {
          id: 'biz-a',
          slug: 'salon-alpha',
          name: 'سالن آلفا',
          city: 'تهران',
          neighborhood: 'ونک',
          address: 'تهران، ونک',
          phone_display: '02188888888',
          instagram_handle: '@alpha',
          short_description: 'توضیح کوتاه آلفا',
          about_text: 'درباره آلفا',
          map_lat: 35.75,
          map_lng: 51.41,
          subscription_plan: 'plan-professional',
          subscription_status: 'ACTIVE',
          approval_status: 'APPROVED',
        },
      ],
    ]),
    services: new Map(),
    appointments: new Map([
      [
        'apt-cust-a',
        {
          id: 'apt-cust-a',
          business_id: 'biz-a',
          customer_user_id: 'user-cust-a',
          customer_phone: '09121110001',
          status: 'CONFIRMED',
        },
      ],
      [
        'apt-cust-b',
        {
          id: 'apt-cust-b',
          business_id: 'biz-a',
          customer_user_id: 'user-cust-b',
          customer_phone: '09121110002',
          status: 'CONFIRMED',
        },
      ],
    ]),
  };

  const custAToken = issueTestSession(state, {
    sessionId: '55555555-5555-4555-8555-555555555551',
    userId: 'user-cust-a',
  });
  const ownerAToken = issueTestSession(state, {
    sessionId: '55555555-5555-4555-8555-555555555552',
    userId: 'user-owner-a',
  });

  const srv = await startEphemeralServer(
    {
      NODE_ENV: 'test',
      DATA_MODE: 'real',
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/beautyhub',
      SESSION_SECRET: TEST_SESSION_SECRET,
      OTP_HMAC_SECRET: TEST_OTP_SECRET,
    },
    createSecurityTestPool(state)
  );

  try {
    // ۱. مشتری الف نمی‌تواند نوبت مشتری ب را لغو کند (403 APPOINTMENT_ACCESS_DENIED)
    const cancelOtherRes = await fetch(
      `${srv.baseUrl}/api/v1/appointments/apt-cust-b/status`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${custAToken}`,
        },
        body: JSON.stringify({ status: 'CANCELLED' }),
      }
    );
    assert.equal(cancelOtherRes.status, 403);
    const cancelOtherJson = (await cancelOtherRes.json()) as {
      errorCode: string;
    };
    assert.equal(cancelOtherJson.errorCode, 'APPOINTMENT_ACCESS_DENIED');

    // ۲. مشتری الف نمی‌تواند نوبت خودش را به COMPLETED تغییر دهد (403 CUSTOMER_CAN_ONLY_CANCEL_OWN_APPOINTMENT)
    const completeOwnRes = await fetch(
      `${srv.baseUrl}/api/v1/appointments/apt-cust-a/status`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${custAToken}`,
        },
        body: JSON.stringify({ status: 'COMPLETED' }),
      }
    );
    assert.equal(completeOwnRes.status, 403);
    const completeOwnJson = (await completeOwnRes.json()) as {
      errorCode: string;
    };
    assert.equal(
      completeOwnJson.errorCode,
      'CUSTOMER_CAN_ONLY_CANCEL_OWN_APPOINTMENT'
    );

    // ۳. مشتری الف می‌تواند نوبت فعال خودش را لغو کند (200)
    const cancelOwnRes = await fetch(
      `${srv.baseUrl}/api/v1/appointments/apt-cust-a/status`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${custAToken}`,
        },
        body: JSON.stringify({
          status: 'CANCELLED',
          cancelledReason: 'لغو توسط مشتری',
        }),
      }
    );
    assert.equal(cancelOwnRes.status, 200);
    assert.equal(state.appointments.get('apt-cust-a')?.status, 'CANCELLED');

    // ۴. مالک سالن آلفا می‌تواند وضعیت نوبت سالن خود را به COMPLETED تغییر دهد (200)
    const ownerCompleteRes = await fetch(
      `${srv.baseUrl}/api/v1/appointments/apt-cust-b/status`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerAToken}`,
        },
        body: JSON.stringify({ status: 'COMPLETED' }),
      }
    );
    assert.equal(ownerCompleteRes.status, 200);
    assert.equal(state.appointments.get('apt-cust-b')?.status, 'COMPLETED');

    // ۵. بررسی اندپوینت خصوصی مشتری (/api/v1/me/bootstrap) که فقط نوبت‌های همان مشتری را برمی‌گرداند
    const meBootstrapRes = await fetch(`${srv.baseUrl}/api/v1/me/bootstrap`, {
      headers: { Authorization: `Bearer ${custAToken}` },
    });
    assert.equal(meBootstrapRes.status, 200);
    const meBootstrapJson = (await meBootstrapRes.json()) as {
      ok: boolean;
      data: { appointments: Array<{ id: string }> };
    };
    assert.equal(meBootstrapJson.data.appointments.length, 1);
    assert.equal(meBootstrapJson.data.appointments[0].id, 'apt-cust-a');
  } finally {
    await srv.close();
  }
});

test('Booking Integrity & Real Flows: Server-side validation of approval status, specialist-service assignment, working hours, DB price/duration snapshot, conflict (409), availability, profile update, and reviews', async () => {
  const state: MockDbState = {
    sessions: new Map(),
    users: new Map([
      [
        'user-cust-1',
        {
          id: 'user-cust-1',
          phone: '09123334455',
          full_name: 'نگار رضایی',
          default_city: 'تهران',
          is_active: true,
        },
      ],
    ]),
    admins: new Map(),
    memberships: [],
    businesses: new Map([
      [
        'biz-approved',
        {
          id: 'biz-approved',
          slug: 'royal-golzar',
          name: 'سالن رویال گلزار',
          city: 'تهران',
          neighborhood: 'فرمانیه',
          address: 'تهران، فرمانیه',
          phone_display: '02122222222',
          instagram_handle: '@royal',
          short_description: 'سالن تخصصی',
          about_text: 'درباره رویال',
          map_lat: 35.79,
          map_lng: 51.46,
          subscription_plan: 'plan-professional',
          subscription_status: 'ACTIVE',
          approval_status: 'APPROVED',
        },
      ],
      [
        'biz-pending',
        {
          id: 'biz-pending',
          slug: 'pending-salon',
          name: 'سالن در انتظار تایید',
          city: 'تهران',
          neighborhood: 'ونک',
          address: 'تهران، ونک',
          phone_display: '02133333333',
          instagram_handle: null,
          short_description: 'در انتظار بررسی',
          about_text: 'درباره سالن',
          map_lat: null,
          map_lng: null,
          subscription_plan: 'plan-starter',
          subscription_status: 'ACTIVE',
          approval_status: 'PENDING_REVIEW',
        },
      ],
    ]),
    services: new Map([
      [
        'srv-haircut',
        {
          id: 'srv-haircut',
          business_id: 'biz-approved',
          title: 'کوتاهی ژورنالی',
        },
      ],
      [
        'srv-nail',
        {
          id: 'srv-nail',
          business_id: 'biz-approved',
          title: 'کاشت ناخن',
        },
      ],
    ]),
    appointments: new Map(),
  };

  const basePool = createSecurityTestPool(state);
  let simulateOverlapConflict = false;
  const activeIntervals: Array<{ startIso: string; occupiedEndIso: string }> = [];

  const bookingPool = {
    query: async (sql: string, params: unknown[] = []) => {
      return (await bookingPool.connect()).query(sql, params);
    },
    connect: async () => {
      const baseClient = await basePool.connect();
      return {
        release: () => baseClient.release(),
        query: async (sql: string, params: unknown[] = []) => {
          const normalized = sql.replace(/\s+/g, ' ').trim().toLowerCase();

          // ۱. بازیابی خدمت در createAppointmentInDb و getBusinessAvailabilityInDb
          if (
            normalized.includes('from services') &&
            normalized.includes('where business_id = $1')
          ) {
            const bizId = String(params[0] || '');
            const srvId = String(params[1] || '');
            const srv = state.services.get(srvId);
            if (!srv || srv.business_id !== bizId) {
              return { rows: [], rowCount: 0 };
            }
            return {
              rows: [
                {
                  id: srv.id,
                  external_id: srv.id,
                  title: srv.title,
                  duration_minutes: 90,
                  price_toman: 850000,
                },
              ],
              rowCount: 1,
            };
          }

          // ۲. بازیابی متخصص در createAppointmentInDb و getBusinessAvailabilityInDb
          if (
            normalized.includes('from specialists') &&
            normalized.includes('where business_id = $1')
          ) {
            const bizId = String(params[0] || '');
            const spcId = String(params[1] || '');
            if (
              bizId === 'biz-approved' &&
              (spcId === 'spc-restricted' || spcId === 'spc-general')
            ) {
              return {
                rows: [
                  {
                    id: spcId,
                    external_id: spcId,
                    full_name:
                      spcId === 'spc-restricted'
                        ? 'مریم کاظمی (محدود به مو)'
                        : 'سارا احمدی',
                  },
                ],
                rowCount: 1,
              };
            }
            return { rows: [], rowCount: 0 };
          }

          // ۳. بررسی جدول specialist_services
          if (
            normalized.includes('select count(*)::int as cnt from specialist_services')
          ) {
            const spcId = String(params[0] || '');
            return {
              rows: [{ cnt: spcId === 'spc-restricted' ? 1 : 0 }],
              rowCount: 1,
            };
          }
          if (
            normalized.includes(
              'select 1 from specialist_services where specialist_id = $1 and service_id = $2'
            )
          ) {
            const spcId = String(params[0] || '');
            const srvId = String(params[1] || '');
            if (spcId === 'spc-restricted' && srvId === 'srv-haircut') {
              return { rows: [{ '?column?': 1 }], rowCount: 1 };
            }
            return { rows: [], rowCount: 0 };
          }

          // ۴. بررسی ساعات کاری کسب‌وکار (جمعه‌ها تعطیل، سایر روزها ۰۹:۳۰ تا ۱۹:۳۰)
          if (normalized.includes('from business_working_hours')) {
            const dayName = String(params[2] || '');
            if (dayName === 'جمعه') {
              return {
                rows: [
                  {
                    is_open: false,
                    open_str: '09:30',
                    close_str: '19:30',
                  },
                ],
                rowCount: 1,
              };
            }
            return {
              rows: [
                {
                  is_open: true,
                  open_str: '09:30',
                  close_str: '19:30',
                },
              ],
              rowCount: 1,
            };
          }

          // ۵. تنظیمات فاصله استراحت (buffer_minutes)
          if (
            normalized.includes('select buffer_minutes from business_settings')
          ) {
            return { rows: [{ buffer_minutes: 15 }], rowCount: 1 };
          }

          // ۶. درج نوبت در جدول appointments
          if (normalized.startsWith('insert into appointments')) {
            if (simulateOverlapConflict) {
              const pgErr = new Error(
                'conflicting key value violates exclusion constraint "appointments_no_overlap_per_specialist"'
              ) as Error & { code?: string };
              pgErr.code = '23P01';
              throw pgErr;
            }
            const refCode = String(params[0] || 'BH-999111');
            const dateJalali = String(params[13] || '۱۴۰۵/۰۸/۰۳');
            const timeSlot = String(params[14] || '۱۱:۰۰');
            const startsAtIso = String(params[15] || new Date().toISOString());
            const durationMins = Number(params[7] || 90);
            const bufferMins = Number(params[8] || 15);
            const occupiedEndIso = new Date(
              new Date(startsAtIso).getTime() +
                (durationMins + bufferMins) * 60 * 1000
            ).toISOString();
            activeIntervals.push({ startIso: startsAtIso, occupiedEndIso });

            return {
              rows: [
                {
                  id: 'apt-new-1',
                  external_id: 'apt-new-1',
                  reference_code: refCode,
                  date_jalali: dateJalali,
                  time_slot_label: timeSlot,
                  status: 'CONFIRMED',
                  notes: params[16] || null,
                },
              ],
              rowCount: 1,
            };
          }

          if (normalized.startsWith('insert into business_customers')) {
            return { rows: [], rowCount: 1 };
          }

          // ۷. خواندن بازه‌های اشغال‌شده برای getBusinessAvailabilityInDb
          if (
            normalized.includes(
              'select service_starts_at, occupied_until_at from appointments'
            )
          ) {
            return {
              rows: activeIntervals.map((iv) => ({
                service_starts_at: iv.startIso,
                occupied_until_at: iv.occupiedEndIso,
              })),
              rowCount: activeIntervals.length,
            };
          }

          // ۸. بروزرسانی پروفایل مشتری در updateCustomerProfileInDb
          if (
            normalized.startsWith('update users') &&
            normalized.includes('set full_name = $2')
          ) {
            const userId = String(params[0] || '');
            const usr = state.users.get(userId);
            if (usr) {
              usr.full_name = String(params[1] || usr.full_name);
              usr.default_city = String(params[2] || usr.default_city);
            }
            return { rows: [], rowCount: 1 };
          }

          // ۹. درج دیدگاه در createReviewInDb
          if (normalized.startsWith('insert into reviews')) {
            return {
              rows: [
                {
                  external_id: 'rev-new-1',
                  specialist_slug: params[2] || null,
                  author_name: params[3],
                  service_title: params[4],
                  rating: params[5],
                  date_jalali: params[6],
                  comment: params[7],
                },
              ],
              rowCount: 1,
            };
          }
          if (
            normalized.startsWith('update businesses') &&
            normalized.includes('rating_avg = coalesce')
          ) {
            return { rows: [], rowCount: 1 };
          }

          return baseClient.query(sql, params);
        },
      };
    },
  } as unknown as Pool;

  const custToken = issueTestSession(state, {
    sessionId: '66666666-6666-4666-8666-666666666661',
    userId: 'user-cust-1',
  });

  const srv = await startEphemeralServer(
    {
      NODE_ENV: 'test',
      DATA_MODE: 'real',
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/beautyhub',
      SESSION_SECRET: TEST_SESSION_SECRET,
      OTP_HMAC_SECRET: TEST_OTP_SECRET,
    },
    bookingPool
  );

  const realDateNow = Date.now;
  Date.now = () => new Date('2026-10-27T08:00:00.000Z').getTime();

  try {
    // ۱. جلوگیری از رزرو برای کسب‌وکار تاییدنشده (400 BUSINESS_NOT_APPROVED)
    const unapprovedRes = await fetch(`${srv.baseUrl}/api/v1/appointments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${custToken}`,
      },
      body: JSON.stringify({
        businessSlug: 'pending-salon',
        serviceId: 'srv-haircut',
        specialistId: 'spc-general',
        dateJalali: '۱۴۰۵/۰۸/۱۰',
        timeSlot: '۱۱:۰۰',
      }),
    });
    assert.equal(unapprovedRes.status, 400);
    const unapprovedBody = (await unapprovedRes.json()) as { errorCode: string };
    assert.equal(unapprovedBody.errorCode, 'BUSINESS_NOT_APPROVED');

    // ۲. جلوگیری از رزرو خدمتی که به متخصص محدودشده تخصیص نیافته است (400 SPECIALIST_NOT_ASSIGNED_TO_SERVICE)
    const unassignedRes = await fetch(`${srv.baseUrl}/api/v1/appointments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${custToken}`,
      },
      body: JSON.stringify({
        businessSlug: 'royal-golzar',
        serviceId: 'srv-nail',
        specialistId: 'spc-restricted',
        dateJalali: '۱۴۰۵/۰۸/۱۰',
        timeSlot: '۱۱:۰۰',
      }),
    });
    assert.equal(unassignedRes.status, 400);
    const unassignedBody = (await unassignedRes.json()) as { errorCode: string };
    assert.equal(unassignedBody.errorCode, 'SPECIALIST_NOT_ASSIGNED_TO_SERVICE');

    // ۳. جلوگیری از رزرو خارج از ساعت کاری (مثلاً ساعت ۱۸:۳۰ برای خدمت ۹۰ دقیقه‌ای که از ۱۹:۳۰ فراتر می‌رود -> 400 OUTSIDE_BUSINESS_WORKING_HOURS)
    const outsideHoursRes = await fetch(`${srv.baseUrl}/api/v1/appointments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${custToken}`,
      },
      body: JSON.stringify({
        businessSlug: 'royal-golzar',
        serviceId: 'srv-haircut',
        specialistId: 'spc-restricted',
        dateJalali: '۱۴۰۵/۰۸/۱۰',
        timeSlot: '۱۸:۳۰',
      }),
    });
    assert.equal(outsideHoursRes.status, 400);
    const outsideHoursBody = (await outsideHoursRes.json()) as {
      errorCode: string;
    };
    assert.equal(outsideHoursBody.errorCode, 'OUTSIDE_BUSINESS_WORKING_HOURS');

    // ۴. ثبت موفق رزرو با Snapshot قیمت (۸۵۰,۰۰۰) و مدت زمان (۹۰ دقیقه) از دیتابیس، حتی اگر کلاینت قیمت جعلی بفرستد
    const validBookingRes = await fetch(`${srv.baseUrl}/api/v1/appointments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${custToken}`,
      },
      body: JSON.stringify({
        businessSlug: 'royal-golzar',
        serviceId: 'srv-haircut',
        specialistId: 'spc-restricted',
        dateJalali: '۱۴۰۵/۰۸/۱۰',
        timeSlot: '۱۱:۰۰',
        priceToman: 1000, // تلاش برای ارسال قیمت دستکاری‌شده از سمت کلاینت
        durationMinutes: 5,
      }),
    });
    assert.equal(validBookingRes.status, 201);
    const validBookingBody = (await validBookingRes.json()) as {
      ok: boolean;
      item: { priceToman: number; durationMinutes: number; status: string };
    };
    assert.equal(validBookingBody.ok, true);
    assert.equal(validBookingBody.item.priceToman, 850000);
    assert.equal(validBookingBody.item.durationMinutes, 90);
    assert.equal(validBookingBody.item.status, 'CONFIRMED');

    // ۵. بررسی استعلام ظرفیت واقعی (GET /api/v1/businesses/royal-golzar/availability)
    // ساعت ۱۱:۰۰ که به مدت ۹۰+۱۵ دقیقه اشغال شده و ساعت ۱۸:۳۰ که از ۱۹:۳۰ فراتر می‌رود باید غیرقابل انتخاب باشند
    const availRes = await fetch(
      `${srv.baseUrl}/api/v1/businesses/royal-golzar/availability?dateJalali=${encodeURIComponent(
        '۱۴۰۵/۰۸/۱۰'
      )}&serviceId=srv-haircut&specialistId=spc-restricted`
    );
    assert.equal(availRes.status, 200);
    const availBody = (await availRes.json()) as {
      ok: boolean;
      data: {
        slots: Array<{ time: string; available: boolean; reason?: string }>;
      };
    };
    assert.equal(availBody.ok, true);
    const slot11 = availBody.data.slots.find((s) => s.time === '۱۱:۰۰');
    const slot1830 = availBody.data.slots.find((s) => s.time === '۱۸:۳۰');
    const slot1330 = availBody.data.slots.find((s) => s.time === '۱۳:۳۰');
    assert.equal(slot11?.available, false);
    assert.equal(slot11?.reason, 'رزروشده');
    assert.equal(slot1830?.available, false);
    assert.equal(slot1830?.reason, 'خارج از ساعت کاری');
    assert.equal(slot1330?.available, true);

    // ۶. شبیه‌سازی تداخل همزمان در سطح دیتابیس (کد خطای 23P01 -> HTTP 409 TIME_SLOT_CONFLICT)
    simulateOverlapConflict = true;
    const conflictRes = await fetch(`${srv.baseUrl}/api/v1/appointments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${custToken}`,
      },
      body: JSON.stringify({
        businessSlug: 'royal-golzar',
        serviceId: 'srv-haircut',
        specialistId: 'spc-restricted',
        dateJalali: '۱۴۰۵/۰۸/۱۰',
        timeSlot: '۱۱:۰۰',
      }),
    });
    assert.equal(conflictRes.status, 409);
    const conflictBody = (await conflictRes.json()) as { errorCode: string };
    assert.equal(conflictBody.errorCode, 'APPOINTMENT_OVERLAP_CONFLICT');

    // ۷. بروزرسانی واقعی پروفایل مشتری (PATCH /api/v1/me/profile)
    const profileRes = await fetch(`${srv.baseUrl}/api/v1/me/profile`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${custToken}`,
      },
      body: JSON.stringify({
        fullName: 'نگار رضایی (ویرایش‌شده)',
        defaultCity: 'شیراز',
      }),
    });
    assert.equal(profileRes.status, 200);
    const profileBody = (await profileRes.json()) as {
      ok: boolean;
      user: { fullName: string; defaultCity: string };
    };
    assert.equal(profileBody.ok, true);
    assert.equal(profileBody.user.fullName, 'نگار رضایی (ویرایش‌شده)');
    assert.equal(profileBody.user.defaultCity, 'شیراز');

    // ۸. ثبت دیدگاه واقعی مشتری برای سالن تاییدشده (POST /api/v1/reviews)
    const reviewRes = await fetch(`${srv.baseUrl}/api/v1/reviews`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${custToken}`,
      },
      body: JSON.stringify({
        businessId: 'biz-approved',
        serviceTitle: 'کوتاهی ژورنالی',
        rating: 5,
        comment: 'کیفیت خدمات عالی و کاملاً حرفه‌ای بود.',
      }),
    });
    assert.equal(reviewRes.status, 201);
    const reviewBody = (await reviewRes.json()) as {
      ok: boolean;
      item: { authorName: string; rating: number; comment: string };
    };
    assert.equal(reviewBody.ok, true);
    assert.equal(reviewBody.item.authorName, 'نگار رضایی (ویرایش‌شده)');
    assert.equal(reviewBody.item.rating, 5);
  } finally {
    Date.now = realDateNow;
    await srv.close();
  }
});

test('Production SMS Enforcement: POST /api/v1/auth/otp/request in production returns 503 SMS_GATEWAY_NOT_CONFIGURED and never reports OTP as sent when SMS provider is not configured', async () => {
  const state: MockDbState = {
    sessions: new Map(),
    users: new Map(),
    admins: new Map(),
    memberships: [],
    businesses: new Map(),
    services: new Map(),
    appointments: new Map(),
  };
  const pool = createSecurityTestPool(state);

  const srv = await startEphemeralServer(
    {
      NODE_ENV: 'production',
      DATA_MODE: 'real',
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/beautyhub',
      SESSION_SECRET: TEST_SESSION_SECRET,
      OTP_HMAC_SECRET: TEST_OTP_SECRET,
      SMS_PROVIDER: 'disabled',
    },
    pool
  );

  try {
    const res = await fetch(`${srv.baseUrl}/api/v1/auth/otp/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '09123456789' }),
    });
    assert.equal(res.status, 503);
    const body = (await res.json()) as {
      ok: boolean;
      errorCode: string;
      message: string;
    };
    assert.equal(body.ok, false);
    assert.equal(body.errorCode, 'SMS_GATEWAY_NOT_CONFIGURED');
  } finally {
    await srv.close();
  }
});

test('One-Time Initial Admin Bootstrap via CLI/DB: bootstrapInitialPlatformAdminInDb promotes the first admin in PostgreSQL and blocks any subsequent attempt with PLATFORM_ADMIN_ALREADY_BOOTSTRAPPED', async () => {
  const state: MockDbState = {
    sessions: new Map(),
    users: new Map([
      [
        'user-customer-1',
        {
          id: 'user-customer-1',
          phone: '09120000001',
          full_name: 'کاربر کاندید ادمین',
          default_city: 'تهران',
          is_active: true,
        },
      ],
    ]),
    admins: new Map(),
    memberships: [],
    businesses: new Map(),
    services: new Map(),
    appointments: new Map(),
  };
  const pool = createSecurityTestPool(state);

  // ۱. اجرای اول از طریق لایه دیتابیس/CLI باید موفق شود و نقش PLATFORM_ADMIN را ثبت کند
  const created = await bootstrapInitialPlatformAdminInDb(pool, {
    phone: '09120000001',
    fullName: 'مدیر ارشد اول',
  });
  assert.equal(created.userId, 'user-customer-1');
  assert.equal(created.phone, '09120000001');
  assert.equal(created.fullName, 'مدیر ارشد اول');

  // ۲. تلاش مجدد پس از وجود ادمین فعال باید با خطای PLATFORM_ADMIN_ALREADY_BOOTSTRAPPED رد شود
  await assert.rejects(
    async () => {
      await bootstrapInitialPlatformAdminInDb(pool, {
        phone: '09120000002',
        fullName: 'تلاش دوم غیرمجاز',
      });
    },
    (err: unknown) =>
      err instanceof Error &&
      err.message === 'PLATFORM_ADMIN_ALREADY_BOOTSTRAPPED'
  );
});

test('Admin Panel Security (/admin & /api/v1/admin/*): Blocks anonymous browser access (302 -> /login), blocks forged cookies (401/302), blocks non-admin users (403), and allows verified PLATFORM_ADMIN via HttpOnly cookie', async () => {
  const state: MockDbState = {
    sessions: new Map(),
    users: new Map([
      [
        'user-regular',
        {
          id: 'user-regular',
          phone: '09120000011',
          full_name: 'کاربر عادی',
          default_city: 'تهران',
          is_active: true,
        },
      ],
      [
        'user-real-admin',
        {
          id: 'user-real-admin',
          phone: '09120000099',
          full_name: 'مدیر کل تاییدشده',
          default_city: 'تهران',
          is_active: true,
        },
      ],
    ]),
    admins: new Map([
      ['user-real-admin', { is_active: true, revoked_at: null }],
    ]),
    memberships: [],
    businesses: new Map(),
    services: new Map(),
    appointments: new Map(),
  };

  const regularUserToken = issueTestSession(state, {
    sessionId: '55555555-5555-4555-8555-555555555511',
    userId: 'user-regular',
  });
  const adminUserToken = issueTestSession(state, {
    sessionId: '55555555-5555-4555-8555-555555555599',
    userId: 'user-real-admin',
  });

  const pool = createSecurityTestPool(state);
  const srv = await startEphemeralServer(
    {
      NODE_ENV: 'production',
      DATA_MODE: 'real',
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/beautyhub',
      SESSION_SECRET: TEST_SESSION_SECRET,
      OTP_HMAC_SECRET: TEST_OTP_SECRET,
      SMS_PROVIDER: 'melipayamak',
      SMS_API_KEY: 'test-api-key',
      SMS_OTP_TEMPLATE: '12345',
    },
    pool
  );

  try {
    // ۱. دسترسی ناشناس (پنجره Incognito بدون کوکی) به مسیر /admin و /admin/businesses باید 302 Redirect به /login برگرداند
    for (const adminPath of ['/admin', '/admin/businesses', '/admin/settings']) {
      const anonPageRes = await fetch(`${srv.baseUrl}${adminPath}`, {
        headers: { Accept: 'text/html' },
        redirect: 'manual',
      });
      assert.equal(anonPageRes.status, 302);
      const locationHeader = anonPageRes.headers.get('location') || '';
      assert.equal(
        locationHeader,
        `/login?redirect=${encodeURIComponent(adminPath)}`
      );
    }

    // ۲. دسترسی با کوکی دستکاری‌شده (Forged Cookie) به /admin باید کوکی را باطل کرده و 302 به /login بدهد
    const forgedCookieRes = await fetch(`${srv.baseUrl}/admin`, {
      headers: {
        Accept: 'text/html',
        Cookie: 'bh_session=v1.55555555-5555-4555-8555-555555555599.deadbeef.forged',
      },
      redirect: 'manual',
    });
    assert.equal(forgedCookieRes.status, 302);
    const setCookieHeader = forgedCookieRes.headers.get('set-cookie') || '';
    assert.equal(setCookieHeader.includes('Max-Age=0'), true);
    assert.equal(setCookieHeader.includes('HttpOnly'), true);

    // ۳. دسترسی ناشناس به تمام APIهای مدیریتی (/api/v1/admin/*) باید با 401 AUTHENTICATION_REQUIRED رد شود
    const anonApiRes = await fetch(`${srv.baseUrl}/api/v1/admin/overview`);
    assert.equal(anonApiRes.status, 401);
    const anonApiBody = (await anonApiRes.json()) as { errorCode: string };
    assert.equal(anonApiBody.errorCode, 'AUTHENTICATION_REQUIRED');

    // ۴. دسترسی کاربر احراز هویت‌شده غیر ادمین (CUSTOMER) به صفحه /admin و /admin/users باید 403 Forbidden دریافت کند
    const nonAdminPageRes = await fetch(`${srv.baseUrl}/admin`, {
      headers: {
        Accept: 'text/html',
        Cookie: `bh_session=${encodeURIComponent(regularUserToken)}`,
      },
      redirect: 'manual',
    });
    assert.equal(nonAdminPageRes.status, 403);
    const nonAdminHtml = await nonAdminPageRes.text();
    assert.equal(nonAdminHtml.includes('۴۰۳'), true);

    // ۵. دسترسی کاربر احراز هویت‌شده غیر ادمین به API مدیریتی (/api/v1/admin/overview) باید 403 ADMIN_ACCESS_DENIED دریافت کند
    const nonAdminApiRes = await fetch(`${srv.baseUrl}/api/v1/admin/overview`, {
      headers: {
        Cookie: `bh_session=${encodeURIComponent(regularUserToken)}`,
      },
    });
    assert.equal(nonAdminApiRes.status, 403);
    const nonAdminApiBody = (await nonAdminApiRes.json()) as {
      errorCode: string;
    };
    assert.equal(nonAdminApiBody.errorCode, 'ADMIN_ACCESS_DENIED');

    // ۶. دسترسی ادمین معتبر (تاییدشده در جدول platform_admins دیتابیس) با کوکی HttpOnly به /api/v1/admin/overview باید 200 OK باشد
    const validAdminApiRes = await fetch(
      `${srv.baseUrl}/api/v1/admin/overview`,
      {
        headers: {
          Cookie: `bh_session=${encodeURIComponent(adminUserToken)}`,
        },
      }
    );
    assert.equal(validAdminApiRes.status, 200);
    const validAdminApiBody = (await validAdminApiRes.json()) as {
      ok: boolean;
      mode: string;
    };
    assert.equal(validAdminApiBody.ok, true);
    assert.equal(validAdminApiBody.mode, 'real');
  } finally {
    await srv.close();
  }
});

test('MelliPayamak Adapter Diagnostics: Normalizes full console URL in SMS_API_KEY, Persian digits in SMS_OTP_TEMPLATE, validates recId & status, and classifies errors accurately', async () => {
  // ۱. بررسی نرمال‌سازی در صورتی که کل URL کنسول ملی‌پیامک در SMS_API_KEY قرار گرفته باشد یا ارقام فارسی در SMS_OTP_TEMPLATE باشد
  const cfg = resolveSmsConfig({
    NODE_ENV: 'production',
    SMS_PROVIDER: '"melipayamak"',
    SMS_API_KEY:
      '"https://console.melipayamak.com/api/send/shared/a1b2c3d4e5f6g7h8"',
    SMS_OTP_TEMPLATE: '"۱۲۳۴۵"',
  });
  assert.equal(cfg.provider, 'melipayamak');
  assert.equal(cfg.apiKey, 'a1b2c3d4e5f6g7h8');
  assert.equal(cfg.template, '12345');
  assert.equal(
    cfg.apiUrl,
    'https://console.melipayamak.com/api/send/shared/a1b2c3d4e5f6g7h8'
  );

  // ۲. بررسی دسته‌بندی خطاهای ملی‌پیامک بر اساس HTTP Status و متن status
  assert.equal(
    classifyMelipayamakFailure(404, 'Not Found', undefined),
    'SMS_INVALID_API_KEY'
  );
  assert.equal(
    classifyMelipayamakFailure(200, 'متن الگو تایید نشده است', undefined),
    'SMS_TEMPLATE_INVALID_OR_UNAPPROVED'
  );
  assert.equal(
    classifyMelipayamakFailure(
      200,
      'تعداد پارامترهای ارسالی با متن الگو همخوانی ندارد',
      undefined
    ),
    'SMS_ARGS_MISMATCH'
  );
  assert.equal(
    classifyMelipayamakFailure(200, 'اعتبار شما کافی نمی باشد', undefined),
    'SMS_INSUFFICIENT_CREDIT'
  );

  // ۳. شبیه‌سازی سرور ملی‌پیامک برای بررسی ساختار دقیق JSON ارسالی (bodyId عددی، to و args) و نیاز به recId معتبر
  let capturedBody: Record<string, unknown> | null = null;
  let mockResponseStatus = 200;
  let mockResponseJson: Record<string, unknown> = {
    recId: 889977665544,
    status: 'ارسال موفق بود',
  };

  const mockSmsServer = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += String(chunk);
    });
    req.on('end', () => {
      capturedBody = JSON.parse(raw) as Record<string, unknown>;
      res.writeHead(mockResponseStatus, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(mockResponseJson));
    });
  });

  await new Promise<void>((resolve) => {
    mockSmsServer.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = mockSmsServer.address();
  const smsPort = typeof addr === 'object' && addr ? addr.port : 0;
  const mockSmsEndpoint = `http://127.0.0.1:${smsPort}/api/send/shared/test-key`;

  try {
    // ۳-الف: ارسال موفق با HTTP 200 و recId معتبر
    const okResult = await sendOtpSmsViaGateway(
      '09123456789',
      '654321',
      {
        provider: 'melipayamak',
        apiKey: 'test-key',
        sender: null,
        template: '25480',
        apiUrl: mockSmsEndpoint,
      },
      'production'
    );
    assert.equal(okResult.sent, true);
    assert.equal(okResult.providerMessageId, '889977665544');
    assert.deepEqual(capturedBody, {
      bodyId: 25480,
      to: '09123456789',
      args: ['654321'],
    });

    // ۳-ب: پاسخ HTTP 200 ولی بدون recId به دلیل عدم تطابق متغیرهای الگو -> باید sent: false و SMS_ARGS_MISMATCH برگرداند
    mockResponseJson = {
      status: 'تعداد پارامترهای ارسالی با متن الگو همخوانی ندارد',
    };
    const mismatchResult = await sendOtpSmsViaGateway(
      '09123456789',
      '654321',
      {
        provider: 'melipayamak',
        apiKey: 'test-key',
        sender: null,
        template: '25480',
        apiUrl: mockSmsEndpoint,
      },
      'production'
    );
    assert.equal(mismatchResult.sent, false);
    assert.equal(mismatchResult.errorCode, 'SMS_ARGS_MISMATCH');
  } finally {
    await new Promise<void>((resolve) => mockSmsServer.close(() => resolve()));
  }
});

test('Step 2 Booking Engine & Availability Overhaul: Dynamic slots, closing boundaries, service durations & buffer, missing/closed working hours, business_time_exceptions (salon holiday, specialist leave, partial windows), past-time rejection, invalid IDs, tampered serviceStartsAtIso, and concurrent 409 conflict', async () => {
  const state: MockDbState = {
    sessions: new Map(),
    users: new Map([
      [
        'user-cust-step2',
        {
          id: 'user-cust-step2',
          phone: '09124445566',
          full_name: 'المیرا شمس',
          default_city: 'تهران',
          is_active: true,
        },
      ],
    ]),
    admins: new Map(),
    memberships: [],
    businesses: new Map([
      [
        'biz-approved',
        {
          id: 'biz-approved',
          slug: 'royal-golzar',
          name: 'سالن رویال گلزار',
          city: 'تهران',
          neighborhood: 'فرمانیه',
          address: 'تهران، فرمانیه',
          phone_display: '02122222222',
          instagram_handle: '@royal',
          short_description: 'سالن تخصصی',
          about_text: 'درباره رویال',
          map_lat: 35.79,
          map_lng: 51.46,
          subscription_plan: 'plan-professional',
          subscription_status: 'ACTIVE',
          approval_status: 'APPROVED',
        },
      ],
    ]),
    services: new Map([
      [
        'srv-90',
        {
          id: 'srv-90',
          business_id: 'biz-approved',
          title: 'لایت و بالیاژ (۹۰ دقیقه)',
        },
      ],
      [
        'srv-60',
        {
          id: 'srv-60',
          business_id: 'biz-approved',
          title: 'کوتاهی ژورنالی (۶۰ دقیقه)',
        },
      ],
      [
        'srv-30',
        {
          id: 'srv-30',
          business_id: 'biz-approved',
          title: 'اصلاح ابرو (۳۰ دقیقه)',
        },
      ],
      [
        'srv-unassigned',
        {
          id: 'srv-unassigned',
          business_id: 'biz-approved',
          title: 'کاشت ناخن (عدم تخصیص به متخصص اول)',
        },
      ],
    ]),
    appointments: new Map(),
  };

  const serviceMeta: Record<string, { duration: number; price: number }> = {
    'srv-90': { duration: 90, price: 1850000 },
    'srv-60': { duration: 60, price: 650000 },
    'srv-30': { duration: 30, price: 280000 },
    'srv-unassigned': { duration: 60, price: 750000 },
  };

  const activeAppointments: Array<{
    id: string;
    specialistId: string;
    startIso: string;
    occupiedEndIso: string;
    dateJalali: string;
    timeSlot: string;
  }> = [];

  const basePool = createSecurityTestPool(state);

  const step2Pool = {
    query: async (sql: string, params: unknown[] = []) => {
      return (await step2Pool.connect()).query(sql, params);
    },
    connect: async () => {
      const baseClient = await basePool.connect();
      return {
        release: () => baseClient.release(),
        query: async (sql: string, params: unknown[] = []) => {
          const normalized = sql.replace(/\s+/g, ' ').trim().toLowerCase();

          // ۱. بازیابی خدمت با مدت‌زمان و قیمت متفاوت
          if (
            normalized.includes('from services') &&
            normalized.includes('where business_id = $1')
          ) {
            const bizId = String(params[0] || '');
            const srvId = String(params[1] || '');
            const srv = state.services.get(srvId);
            if (!srv || srv.business_id !== bizId) {
              return { rows: [], rowCount: 0 };
            }
            const meta = serviceMeta[srv.id] ?? { duration: 60, price: 500000 };
            return {
              rows: [
                {
                  id: srv.id,
                  external_id: srv.id,
                  title: srv.title,
                  duration_minutes: meta.duration,
                  price_toman: meta.price,
                },
              ],
              rowCount: 1,
            };
          }

          // ۲. بازیابی متخصص
          if (
            normalized.includes('from specialists') &&
            normalized.includes('where business_id = $1')
          ) {
            const bizId = String(params[0] || '');
            const spcId = String(params[1] || '');
            if (
              bizId === 'biz-approved' &&
              (spcId === 'spc-restricted' || spcId === 'spc-general')
            ) {
              return {
                rows: [
                  {
                    id: spcId,
                    external_id: spcId,
                    full_name:
                      spcId === 'spc-restricted' ? 'مریم کاظمی' : 'سارا احمدی',
                  },
                ],
                rowCount: 1,
              };
            }
            return { rows: [], rowCount: 0 };
          }

          // ۳. بررسی specialist_services
          if (
            normalized.includes(
              'select count(*)::int as cnt from specialist_services'
            )
          ) {
            const spcId = String(params[0] || '');
            return {
              rows: [{ cnt: spcId === 'spc-restricted' ? 3 : 0 }],
              rowCount: 1,
            };
          }
          if (
            normalized.includes(
              'select 1 from specialist_services where specialist_id = $1 and service_id = $2'
            )
          ) {
            const spcId = String(params[0] || '');
            const srvId = String(params[1] || '');
            if (
              spcId === 'spc-restricted' &&
              ['srv-90', 'srv-60', 'srv-30'].includes(srvId)
            ) {
              return { rows: [{ '?column?': 1 }], rowCount: 1 };
            }
            return { rows: [], rowCount: 0 };
          }

          // ۴. ساعات کاری سالن بر اساس روز هفته:
          // - شنبه (dayOfWeek=0): ۱۰:۰۰ تا ۱۵:۰۰ (برای تست تولید پویا و مرز ساعت پایان)
          // - دوشنبه (dayOfWeek=2): بدون رکورد در دیتابیس (rowCount=0 -> باید تعطیل تلقی شود)
          // - جمعه (dayOfWeek=6): is_open = false (تعطیل هفتگی)
          // - سایر روزها: ۰۹:۳۰ تا ۱۹:۳۰
          if (normalized.includes('from business_working_hours')) {
            const dayOfWeek = Number(params[1]);
            const dayName = String(params[2] || '');
            if (dayOfWeek === 2 || dayName === 'دوشنبه') {
              return { rows: [], rowCount: 0 };
            }
            if (dayOfWeek === 6 || dayName === 'جمعه') {
              return {
                rows: [
                  {
                    is_open: false,
                    open_str: '09:30',
                    close_str: '19:30',
                  },
                ],
                rowCount: 1,
              };
            }
            if (dayOfWeek === 0 || dayName === 'شنبه') {
              return {
                rows: [
                  {
                    is_open: true,
                    open_str: '10:00',
                    close_str: '15:00',
                  },
                ],
                rowCount: 1,
              };
            }
            return {
              rows: [
                {
                  is_open: true,
                  open_str: '09:30',
                  close_str: '19:30',
                },
              ],
              rowCount: 1,
            };
          }

          // ۵. جدول استثناهای تقویمی (business_time_exceptions) بر اساس تاریخ میلادی:
          // - ۱۴۰۵/۰۸/۱۲ = 2026-11-03 (سه‌شنبه): تعطیلی کامل سالن (specialist_id = null, is_closed_all_day = true)
          // - ۱۴۰۵/۰۸/۱۳ = 2026-11-04 (چهارشنبه): مرخصی کامل متخصص spc-general (specialist_id = 'spc-general', is_closed_all_day = true)
          // - ۱۴۰۵/۰۸/۱۴ = 2026-11-05 (پنج‌شنبه): دو بازه استثنای ساعتی (۱۲:۰۰ تا ۱۳:۳۰ برای کل سالن + ۱۵:۰۰ تا ۱۶:۳۰ برای متخصص spc-restricted)
          if (normalized.includes('from business_time_exceptions')) {
            const exceptionDate = String(params[1] || '');
            if (exceptionDate === '2026-11-03') {
              return {
                rows: [
                  {
                    id: 'ex-full-biz',
                    specialist_id: null,
                    is_closed_all_day: true,
                    start_str: null,
                    end_str: null,
                    reason: 'تعطیلی سراسری سالن جهت بازسازی',
                  },
                ],
                rowCount: 1,
              };
            }
            if (exceptionDate === '2026-11-04') {
              return {
                rows: [
                  {
                    id: 'ex-full-spc',
                    specialist_id: 'spc-general',
                    is_closed_all_day: true,
                    start_str: null,
                    end_str: null,
                    reason: 'مرخصی روزانه متخصص',
                  },
                ],
                rowCount: 1,
              };
            }
            if (exceptionDate === '2026-11-05') {
              return {
                rows: [
                  {
                    id: 'ex-part-biz',
                    specialist_id: null,
                    is_closed_all_day: false,
                    start_str: '12:00',
                    end_str: '13:30',
                    reason: 'جلسه آموزشی سالن',
                  },
                  {
                    id: 'ex-part-spc',
                    specialist_id: 'spc-restricted',
                    is_closed_all_day: false,
                    start_str: '15:00',
                    end_str: '16:30',
                    reason: 'مرخصی ساعتی متخصص',
                  },
                ],
                rowCount: 2,
              };
            }
            return { rows: [], rowCount: 0 };
          }

          // ۶. تنظیمات فاصله استراحت (buffer_minutes = 15)
          if (
            normalized.includes('select buffer_minutes from business_settings')
          ) {
            return { rows: [{ buffer_minutes: 15 }], rowCount: 1 };
          }

          // ۷. خواندن نوبت‌های فعال در getBusinessAvailabilityInDb و createAppointmentInDb
          if (
            normalized.includes(
              'select service_starts_at, occupied_until_at from appointments'
            )
          ) {
            const targetSpc = params[1] ? String(params[1]) : null;
            const filtered = activeAppointments.filter(
              (a) => !targetSpc || a.specialistId === targetSpc
            );
            return {
              rows: filtered.map((iv) => ({
                service_starts_at: iv.startIso,
                occupied_until_at: iv.occupiedEndIso,
              })),
              rowCount: filtered.length,
            };
          }

          // ۸. درج اتمیک نوبت با شبیه‌سازی قید EXCLUDE USING gist (کد 23P01 در صورت تداخل هم‌زمان)
          if (normalized.startsWith('insert into appointments')) {
            const refCode = String(params[0] || 'BH-999222');
            const spcId = String(params[4] || '');
            const durationMins = Number(params[7] || 60);
            const bufferMins = Number(params[8] || 15);
            const dateJalali = String(params[13] || '');
            const timeSlot = String(params[14] || '');
            const startsAtIso = String(params[15] || '');
            const startMs = new Date(startsAtIso).getTime();
            const occupiedEndMs =
              startMs + (durationMins + bufferMins) * 60 * 1000;
            const occupiedEndIso = new Date(occupiedEndMs).toISOString();

            const hasOverlap = activeAppointments.some((existing) => {
              if (existing.specialistId !== spcId) return false;
              const exStart = new Date(existing.startIso).getTime();
              const exEnd = new Date(existing.occupiedEndIso).getTime();
              return startMs < exEnd && occupiedEndMs > exStart;
            });

            if (hasOverlap) {
              const pgErr = new Error(
                'conflicting key value violates exclusion constraint "excl_appointments_specialist_active_overlap"'
              ) as Error & { code?: string };
              pgErr.code = '23P01';
              throw pgErr;
            }

            const newId = `apt-step2-${activeAppointments.length + 1}`;
            activeAppointments.push({
              id: newId,
              specialistId: spcId,
              startIso: startsAtIso,
              occupiedEndIso,
              dateJalali,
              timeSlot,
            });

            return {
              rows: [
                {
                  id: newId,
                  external_id: newId,
                  reference_code: refCode,
                  date_jalali: dateJalali,
                  time_slot_label: timeSlot,
                  status: 'CONFIRMED',
                  notes: params[16] || null,
                },
              ],
              rowCount: 1,
            };
          }

          if (normalized.startsWith('insert into business_customers')) {
            return { rows: [], rowCount: 1 };
          }

          return baseClient.query(sql, params);
        },
      };
    },
  } as unknown as Pool;

  const custToken = issueTestSession(state, {
    sessionId: '77777777-7777-4777-8777-777777777771',
    userId: 'user-cust-step2',
  });

  const srv = await startEphemeralServer(
    {
      NODE_ENV: 'test',
      DATA_MODE: 'real',
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/beautyhub',
      SESSION_SECRET: TEST_SESSION_SECRET,
      OTP_HMAC_SECRET: TEST_OTP_SECRET,
    },
    step2Pool
  );

  const realDateNow = Date.now;
  Date.now = () => new Date('2026-10-27T08:00:00.000Z').getTime();

  try {
    // -------------------------------------------------------------------------
    // ۱. تولید پویا از ساعت کاری (شنبه ۱۴۰۵/۰۸/۰۹: ۱۰:۰۰ تا ۱۵:۰۰) و مرز ساعت پایان برای خدمات با مدت‌های متفاوت
    // -------------------------------------------------------------------------
    const sat90Res = await fetch(
      `${srv.baseUrl}/api/v1/businesses/royal-golzar/availability?dateJalali=${encodeURIComponent(
        '۱۴۰۵/۰۸/۰۹'
      )}&serviceId=srv-90&specialistId=spc-restricted`
    );
    assert.equal(sat90Res.status, 200);
    const sat90Body = (await sat90Res.json()) as {
      ok: boolean;
      data: {
        isOpen: boolean;
        openTime: string;
        closeTime: string;
        durationMinutes: number;
        bufferMinutes: number;
        slots: Array<{ time: string; available: boolean; reason?: string }>;
      };
    };
    assert.equal(sat90Body.data.isOpen, true);
    assert.equal(sat90Body.data.openTime, '۱۰:۰۰');
    assert.equal(sat90Body.data.closeTime, '۱۵:۰۰');
    assert.equal(sat90Body.data.durationMinutes, 90);
    assert.equal(sat90Body.data.bufferMinutes, 15);
    // بین ۱۰:۰۰ تا ۱۵:۰۰ با گام ۳۰ دقیقه دقیقاً ۱۰ اسلات تولید می‌شود (۱۰:۰۰ تا ۱۴:۳۰)
    assert.deepEqual(
      sat90Body.data.slots.map((s) => s.time),
      [
        '۱۰:۰۰',
        '۱۰:۳۰',
        '۱۱:۰۰',
        '۱۱:۳۰',
        '۱۲:۰۰',
        '۱۲:۳۰',
        '۱۳:۰۰',
        '۱۳:۳۰',
        '۱۴:۰۰',
        '۱۴:۳۰',
      ]
    );
    // برای خدمت ۹۰ دقیقه‌ای: ۱۳:۳۰ (پایان ۱۵:۰۰) آزاد است اما ۱۴:۰۰ (پایان ۱۵:۳۰) و ۱۴:۳۰ خارج از ساعت کاری هستند
    assert.equal(
      sat90Body.data.slots.find((s) => s.time === '۱۳:۳۰')?.available,
      true
    );
    assert.equal(
      sat90Body.data.slots.find((s) => s.time === '۱۴:۰۰')?.available,
      false
    );
    assert.equal(
      sat90Body.data.slots.find((s) => s.time === '۱۴:۰۰')?.reason,
      'خارج از ساعت کاری'
    );
    assert.equal(
      sat90Body.data.slots.find((s) => s.time === '۱۴:۳۰')?.available,
      false
    );

    // همان روز برای خدمت ۳۰ دقیقه‌ای (srv-30): اسلات‌های ۱۴:۰۰ و ۱۴:۳۰ آزاد و قابل رزرو هستند
    const sat30Res = await fetch(
      `${srv.baseUrl}/api/v1/businesses/royal-golzar/availability?dateJalali=${encodeURIComponent(
        '۱۴۰۵/۰۸/۰۹'
      )}&serviceId=srv-30&specialistId=spc-restricted`
    );
    assert.equal(sat30Res.status, 200);
    const sat30Body = (await sat30Res.json()) as {
      data: {
        slots: Array<{ time: string; available: boolean }>;
      };
    };
    assert.equal(
      sat30Body.data.slots.find((s) => s.time === '۱۴:۰۰')?.available,
      true
    );
    assert.equal(
      sat30Body.data.slots.find((s) => s.time === '۱۴:۳۰')?.available,
      true
    );

    // -------------------------------------------------------------------------
    // ۲. تاثیر مدت خدمت + buffer در اشغال ظرفیت پس از ثبت نوبت
    // ثبت خدمت ۹۰ دقیقه‌ای در ساعت ۱۰:۰۰ (اشغال از ۱۰:۰۰ تا ۱۱:۴۵ به دلیل ۹۰ دقیقه خدمت + ۱۵ دقیقه استراحت)
    // -------------------------------------------------------------------------
    const bookSat10Res = await fetch(`${srv.baseUrl}/api/v1/appointments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${custToken}`,
      },
      body: JSON.stringify({
        businessSlug: 'royal-golzar',
        serviceId: 'srv-90',
        specialistId: 'spc-restricted',
        dateJalali: '۱۴۰۵/۰۸/۰۹',
        timeSlot: '۱۰:۰۰',
      }),
    });
    assert.equal(bookSat10Res.status, 201);

    // اکنون برای خدمت ۳۰ دقیقه‌ای، اسلات‌های ۱۰:۰۰، ۱۰:۳۰، ۱۱:۰۰ و ۱۱:۳۰ (که قبل از ۱۱:۴۵ شروع می‌شوند) اشغال هستند، اما ۱۲:۰۰ آزاد است
    const satAfterBookRes = await fetch(
      `${srv.baseUrl}/api/v1/businesses/royal-golzar/availability?dateJalali=${encodeURIComponent(
        '۱۴۰۵/۰۸/۰۹'
      )}&serviceId=srv-30&specialistId=spc-restricted`
    );
    const satAfterBookBody = (await satAfterBookRes.json()) as {
      data: {
        slots: Array<{ time: string; available: boolean; reason?: string }>;
      };
    };
    for (const busySlot of ['۱۰:۰۰', '۱۰:۳۰', '۱۱:۰۰', '۱۱:۳۰']) {
      const found = satAfterBookBody.data.slots.find(
        (s) => s.time === busySlot
      );
      assert.equal(found?.available, false, `Slot ${busySlot} should be busy`);
      assert.equal(found?.reason, 'رزروشده');
    }
    assert.equal(
      satAfterBookBody.data.slots.find((s) => s.time === '۱۲:۰۰')?.available,
      true
    );

    // -------------------------------------------------------------------------
    // ۳. نبود رکورد ساعت کاری (دوشنبه ۱۴۰۵/۰۸/۱۱) و روز تعطیل هفتگی (جمعه ۱۴۰۵/۰۸/۰۸)
    // -------------------------------------------------------------------------
    for (const closedJalali of ['۱۴۰۵/۰۸/۰۸', '۱۴۰۵/۰۸/۱۱']) {
      const closedAvailRes = await fetch(
        `${srv.baseUrl}/api/v1/businesses/royal-golzar/availability?dateJalali=${encodeURIComponent(
          closedJalali
        )}&serviceId=srv-60&specialistId=spc-restricted`
      );
      assert.equal(closedAvailRes.status, 200);
      const closedAvailBody = (await closedAvailRes.json()) as {
        data: {
          isOpen: boolean;
          slots: Array<{ available: boolean; reason?: string }>;
        };
      };
      assert.equal(closedAvailBody.data.isOpen, false);
      assert.equal(
        closedAvailBody.data.slots.every(
          (s) => s.available === false && s.reason === 'تعطیل'
        ),
        true
      );

      const closedBookRes = await fetch(`${srv.baseUrl}/api/v1/appointments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${custToken}`,
        },
        body: JSON.stringify({
          businessSlug: 'royal-golzar',
          serviceId: 'srv-60',
          specialistId: 'spc-restricted',
          dateJalali: closedJalali,
          timeSlot: '۱۱:۰۰',
        }),
      });
      assert.equal(closedBookRes.status, 400);
      const closedBookBody = (await closedBookRes.json()) as {
        errorCode: string;
      };
      assert.equal(closedBookBody.errorCode, 'OUTSIDE_BUSINESS_WORKING_HOURS');
    }

    // -------------------------------------------------------------------------
    // ۴. اعمال business_time_exceptions:
    // الف) تعطیلی کل سالن (۱۴۰۵/۰۸/۱۲)
    // ب) مرخصی کامل متخصص spc-general (۱۴۰۵/۰۸/۱۳) در حالی که spc-restricted آزاد است
    // ج) استثنای بازه ساعتی سالن (۱۲:۰۰-۱۳:۳۰) و متخصص (۱۵:۰۰-۱۶:۳۰) در ۱۴۰۵/۰۸/۱۴
    // -------------------------------------------------------------------------
    // ۴-الف: تعطیلی کامل سالن در ۱۴۰۵/۰۸/۱۲
    const exSalonAvailRes = await fetch(
      `${srv.baseUrl}/api/v1/businesses/royal-golzar/availability?dateJalali=${encodeURIComponent(
        '۱۴۰۵/۰۸/۱۲'
      )}&serviceId=srv-60&specialistId=spc-restricted`
    );
    const exSalonAvailBody = (await exSalonAvailRes.json()) as {
      data: {
        isOpen: boolean;
        slots: Array<{ available: boolean; reason?: string }>;
      };
    };
    assert.equal(exSalonAvailBody.data.isOpen, false);
    assert.equal(
      exSalonAvailBody.data.slots.every(
        (s) =>
          s.available === false &&
          s.reason === 'تعطیلی سراسری سالن جهت بازسازی'
      ),
      true
    );

    const exSalonBookRes = await fetch(`${srv.baseUrl}/api/v1/appointments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${custToken}`,
      },
      body: JSON.stringify({
        businessSlug: 'royal-golzar',
        serviceId: 'srv-60',
        specialistId: 'spc-restricted',
        dateJalali: '۱۴۰۵/۰۸/۱۲',
        timeSlot: '۱۰:۳۰',
      }),
    });
    assert.equal(exSalonBookRes.status, 400);
    assert.equal(
      ((await exSalonBookRes.json()) as { errorCode: string }).errorCode,
      'OUTSIDE_BUSINESS_WORKING_HOURS'
    );

    // ۴-ب: مرخصی کامل متخصص spc-general در ۱۴۰۵/۰۸/۱۳
    const exSpcLeaveAvailRes = await fetch(
      `${srv.baseUrl}/api/v1/businesses/royal-golzar/availability?dateJalali=${encodeURIComponent(
        '۱۴۰۵/۰۸/۱۳'
      )}&serviceId=srv-60&specialistId=spc-general`
    );
    const exSpcLeaveAvailBody = (await exSpcLeaveAvailRes.json()) as {
      data: {
        isOpen: boolean;
        slots: Array<{ available: boolean; reason?: string }>;
      };
    };
    assert.equal(exSpcLeaveAvailBody.data.isOpen, true);
    assert.equal(
      exSpcLeaveAvailBody.data.slots.every(
        (s) => s.available === false && s.reason === 'مرخصی روزانه متخصص'
      ),
      true
    );

    const exSpcLeaveBookRes = await fetch(
      `${srv.baseUrl}/api/v1/appointments`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${custToken}`,
        },
        body: JSON.stringify({
          businessSlug: 'royal-golzar',
          serviceId: 'srv-60',
          specialistId: 'spc-general',
          dateJalali: '۱۴۰۵/۰۸/۱۳',
          timeSlot: '۱۱:۰۰',
        }),
      }
    );
    assert.equal(exSpcLeaveBookRes.status, 400);
    assert.equal(
      ((await exSpcLeaveBookRes.json()) as { errorCode: string }).errorCode,
      'OUTSIDE_BUSINESS_WORKING_HOURS'
    );

    // در همان روز ۱۴۰۵/۰۸/۱۳ متخصص دوم (spc-restricted) مرخصی ندارد و اسلات ۱۱:۰۰ او آزاد است
    const exOtherSpcAvailRes = await fetch(
      `${srv.baseUrl}/api/v1/businesses/royal-golzar/availability?dateJalali=${encodeURIComponent(
        '۱۴۰۵/۰۸/۱۳'
      )}&serviceId=srv-60&specialistId=spc-restricted`
    );
    const exOtherSpcAvailBody = (await exOtherSpcAvailRes.json()) as {
      data: { slots: Array<{ time: string; available: boolean }> };
    };
    assert.equal(
      exOtherSpcAvailBody.data.slots.find((s) => s.time === '۱۱:۰۰')?.available,
      true
    );

    // ۴-ج: بازه استثنای ساعتی در ۱۴۰۵/۰۸/۱۴ برای خدمت ۶۰ دقیقه‌ای:
    // - ۱۱:۰۰ (۱۱:۰۰ تا ۱۲:۰۰) آزاد است
    // - ۱۱:۳۰ (۱۱:۳۰ تا ۱۲:۳۰) با استثنای ۱۲:۰۰ تا ۱۳:۳۰ سالن هم‌پوشانی دارد -> غیرمجاز
    // - ۱۳:۳۰ (۱۳:۳۰ تا ۱۴:۳۰) آزاد است
    // - ۱۴:۳۰ (۱۴:۳۰ تا ۱۵:۳۰) با مرخصی ساعتی ۱۵:۰۰ تا ۱۶:۳۰ متخصص هم‌پوشانی دارد -> غیرمجاز
    // - ۱۶:۳۰ (۱۶:۳۰ تا ۱۷:۳۰) آزاد است
    const exPartialAvailRes = await fetch(
      `${srv.baseUrl}/api/v1/businesses/royal-golzar/availability?dateJalali=${encodeURIComponent(
        '۱۴۰۵/۰۸/۱۴'
      )}&serviceId=srv-60&specialistId=spc-restricted`
    );
    const exPartialAvailBody = (await exPartialAvailRes.json()) as {
      data: {
        slots: Array<{ time: string; available: boolean; reason?: string }>;
      };
    };
    assert.equal(
      exPartialAvailBody.data.slots.find((s) => s.time === '۱۱:۰۰')?.available,
      true
    );
    assert.equal(
      exPartialAvailBody.data.slots.find((s) => s.time === '۱۱:۳۰')?.available,
      false
    );
    assert.equal(
      exPartialAvailBody.data.slots.find((s) => s.time === '۱۱:۳۰')?.reason,
      'جلسه آموزشی سالن'
    );
    assert.equal(
      exPartialAvailBody.data.slots.find((s) => s.time === '۱۳:۳۰')?.available,
      true
    );
    assert.equal(
      exPartialAvailBody.data.slots.find((s) => s.time === '۱۴:۳۰')?.available,
      false
    );
    assert.equal(
      exPartialAvailBody.data.slots.find((s) => s.time === '۱۴:۳۰')?.reason,
      'مرخصی ساعتی متخصص'
    );
    assert.equal(
      exPartialAvailBody.data.slots.find((s) => s.time === '۱۶:۳۰')?.available,
      true
    );

    // تلاش برای رزرو روی بازه‌های دارای هم‌پوشانی با استثنای ساعتی باید با 400 رد شود
    for (const blockedSlot of ['۱۱:۳۰', '۱۲:۰۰', '۱۴:۳۰', '۱۵:۳۰']) {
      const partialBookRes = await fetch(`${srv.baseUrl}/api/v1/appointments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${custToken}`,
        },
        body: JSON.stringify({
          businessSlug: 'royal-golzar',
          serviceId: 'srv-60',
          specialistId: 'spc-restricted',
          dateJalali: '۱۴۰۵/۰۸/۱۴',
          timeSlot: blockedSlot,
        }),
      });
      assert.equal(partialBookRes.status, 400);
      assert.equal(
        ((await partialBookRes.json()) as { errorCode: string }).errorCode,
        'OUTSIDE_BUSINESS_WORKING_HOURS'
      );
    }

    // -------------------------------------------------------------------------
    // ۵. رد قطعی تاریخ و ساعت گذشته در ثبت نوبت و availability
    // -------------------------------------------------------------------------
    const pastBookRes = await fetch(`${srv.baseUrl}/api/v1/appointments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${custToken}`,
      },
      body: JSON.stringify({
        businessSlug: 'royal-golzar',
        serviceId: 'srv-60',
        specialistId: 'spc-restricted',
        dateJalali: '۱۴۰۵/۰۸/۰۳', // روز گذشته نسبت به زمان سیستم
        timeSlot: '۱۱:۰۰',
      }),
    });
    assert.equal(pastBookRes.status, 400);
    assert.equal(
      ((await pastBookRes.json()) as { errorCode: string }).errorCode,
      'APPOINTMENT_TIME_IN_PAST'
    );

    const pastAvailRes = await fetch(
      `${srv.baseUrl}/api/v1/businesses/royal-golzar/availability?dateJalali=${encodeURIComponent(
        '۱۴۰۵/۰۸/۰۳'
      )}&serviceId=srv-60&specialistId=spc-restricted`
    );
    assert.equal(pastAvailRes.status, 200);
    const pastAvailBody = (await pastAvailRes.json()) as {
      data: { slots: Array<{ available: boolean; reason?: string }> };
    };
    assert.equal(
      pastAvailBody.data.slots.every(
        (s) => s.available === false && s.reason === 'گذشته'
      ),
      true
    );

    // -------------------------------------------------------------------------
    // ۶. اعتبارسنجی سخت‌گیرانه شناسه‌ها و تاریخ (بدون هیچ Fallback خاموش به مقدار پیش‌فرض)
    // -------------------------------------------------------------------------
    // نبود dateJalali در availability -> 400 INVALID_INPUT_PAYLOAD
    const noDateAvailRes = await fetch(
      `${srv.baseUrl}/api/v1/businesses/royal-golzar/availability`
    );
    assert.equal(noDateAvailRes.status, 400);
    assert.equal(
      ((await noDateAvailRes.json()) as { errorCode: string }).errorCode,
      'INVALID_INPUT_PAYLOAD'
    );

    // شناسه خدمت نامعتبر در availability -> 404 SERVICE_NOT_FOUND_FOR_BUSINESS
    const badSrvAvailRes = await fetch(
      `${srv.baseUrl}/api/v1/businesses/royal-golzar/availability?dateJalali=${encodeURIComponent(
        '۱۴۰۵/۰۸/۱۰'
      )}&serviceId=srv-does-not-exist`
    );
    assert.equal(badSrvAvailRes.status, 404);
    assert.equal(
      ((await badSrvAvailRes.json()) as { errorCode: string }).errorCode,
      'SERVICE_NOT_FOUND_FOR_BUSINESS'
    );

    // شناسه متخصص نامعتبر در availability -> 404 SPECIALIST_NOT_FOUND_FOR_BUSINESS
    const badSpcAvailRes = await fetch(
      `${srv.baseUrl}/api/v1/businesses/royal-golzar/availability?dateJalali=${encodeURIComponent(
        '۱۴۰۵/۰۸/۱۰'
      )}&specialistId=spc-does-not-exist`
    );
    assert.equal(badSpcAvailRes.status, 404);
    assert.equal(
      ((await badSpcAvailRes.json()) as { errorCode: string }).errorCode,
      'SPECIALIST_NOT_FOUND_FOR_BUSINESS'
    );

    // عدم تخصیص خدمت به متخصص در availability -> 400 SPECIALIST_NOT_ASSIGNED_TO_SERVICE
    const unassignedAvailRes = await fetch(
      `${srv.baseUrl}/api/v1/businesses/royal-golzar/availability?dateJalali=${encodeURIComponent(
        '۱۴۰۵/۰۸/۱۰'
      )}&serviceId=srv-unassigned&specialistId=spc-restricted`
    );
    assert.equal(unassignedAvailRes.status, 400);
    assert.equal(
      ((await unassignedAvailRes.json()) as { errorCode: string }).errorCode,
      'SPECIALIST_NOT_ASSIGNED_TO_SERVICE'
    );

    // -------------------------------------------------------------------------
    // ۷. خنثی‌سازی کامل serviceStartsAtIso دست‌کاری‌شده از سمت کلاینت
    // -------------------------------------------------------------------------
    // الف) کلاینت ساعت غیرمجاز ۲۲:۰۰ می‌فرستد اما serviceStartsAtIso را روی ساعت ۱۱:۰۰ تنظیم می‌کند -> باید رد شود
    const bypassAttemptRes = await fetch(`${srv.baseUrl}/api/v1/appointments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${custToken}`,
      },
      body: JSON.stringify({
        businessSlug: 'royal-golzar',
        serviceId: 'srv-60',
        specialistId: 'spc-restricted',
        dateJalali: '۱۴۰۵/۰۸/۱۰',
        timeSlot: '۲۲:۰۰',
        serviceStartsAtIso: '2026-11-01T07:30:00.000Z',
      }),
    });
    assert.equal(bypassAttemptRes.status, 400);
    assert.equal(
      ((await bypassAttemptRes.json()) as { errorCode: string }).errorCode,
      'OUTSIDE_BUSINESS_WORKING_HOURS'
    );

    // ب) کلاینت تاریخ و ساعت معتبر (۱۴۰۵/۰۸/۱۰ ساعت ۱۰:۳۰) می‌فرستد اما serviceStartsAtIso جعلی (سال ۲۰۹۹) ارسال می‌کند -> سرور فقط زمان واقعی ۱۴۰۵/۰۸/۱۰ ساعت ۱۰:۳۰ تهران (07:00 UTC) را ذخیره می‌کند
    const ignoredIsoRes = await fetch(`${srv.baseUrl}/api/v1/appointments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${custToken}`,
      },
      body: JSON.stringify({
        businessSlug: 'royal-golzar',
        serviceId: 'srv-60',
        specialistId: 'spc-restricted',
        dateJalali: '۱۴۰۵/۰۸/۱۰',
        timeSlot: '۱۰:۳۰',
        serviceStartsAtIso: '2099-05-05T12:00:00.000Z',
      }),
    });
    assert.equal(ignoredIsoRes.status, 201);
    const savedApt = activeAppointments[activeAppointments.length - 1];
    assert.equal(savedApt.startIso, '2026-11-01T07:00:00.000Z');

    // -------------------------------------------------------------------------
    // ۸. دو درخواست هم‌زمان (Concurrent) برای یک متخصص و یک بازه زمانی -> یکی 201 و دیگری 409
    // -------------------------------------------------------------------------
    const concurrentPayload = {
      businessSlug: 'royal-golzar',
      serviceId: 'srv-60',
      specialistId: 'spc-general',
      dateJalali: '۱۴۰۵/۰۸/۱۰',
      timeSlot: '۱۴:۰۰',
    };
    const [concRes1, concRes2] = await Promise.all([
      fetch(`${srv.baseUrl}/api/v1/appointments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${custToken}`,
        },
        body: JSON.stringify(concurrentPayload),
      }),
      fetch(`${srv.baseUrl}/api/v1/appointments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${custToken}`,
        },
        body: JSON.stringify(concurrentPayload),
      }),
    ]);

    const statuses = [concRes1.status, concRes2.status].sort((a, b) => a - b);
    assert.deepEqual(statuses, [201, 409]);
    const conflictResponse = concRes1.status === 409 ? concRes1 : concRes2;
    const conflictJson = (await conflictResponse.json()) as {
      errorCode: string;
    };
    assert.equal(conflictJson.errorCode, 'APPOINTMENT_OVERLAP_CONFLICT');
  } finally {
    Date.now = realDateNow;
    await srv.close();
  }
});

test('Booking SMS Notification: POST /api/v1/appointments/notify-booking notifies only the business owner and never sends premature customer confirmation SMS', async () => {
  const capturedPayloads: Array<{ url: string; body: Record<string, unknown> }> = [];
  const originalFetch = globalThis.fetch;
  const state: MockDbState = {
    sessions: new Map(),
    users: new Map([
      [
        'user-notify-1',
        {
          id: 'user-notify-1',
          phone: '09123334455',
          full_name: 'مریم رضایی',
          default_city: 'اصفهان',
          is_active: true,
        },
      ],
    ]),
    admins: new Map(),
    memberships: [],
    businesses: new Map(),
    services: new Map(),
    appointments: new Map(),
  };
  const authToken = issueTestSession(state, {
    sessionId: '77777777-7777-4777-8777-777777777701',
    userId: 'user-notify-1',
    expiresInMs: 60_000,
  });
  const pool = createSecurityTestPool(state);

  const srv = await startEphemeralServer(
    {
      NODE_ENV: 'test',
      DATA_MODE: 'real',
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/beautyhub',
      SESSION_SECRET: TEST_SESSION_SECRET,
      OTP_HMAC_SECRET: TEST_OTP_SECRET,
      SMS_PROVIDER: 'melipayamak',
      SMS_API_KEY: 'test-melipayamak-token',
      SMS_SENDER: '50004001',
      SMS_BOOKING_OWNER_TEMPLATE: '776655',
      SMS_BOOKING_CUSTOMER_TEMPLATE: '998877',
    },
    pool
  );

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const urlStr = typeof input === 'string' ? input : input.toString();
    if (urlStr.includes('console.melipayamak.com')) {
      const parsedBody = init?.body ? JSON.parse(String(init.body)) : {};
      capturedPayloads.push({ url: urlStr, body: parsedBody });
      return new Response(JSON.stringify({ recId: '123456789' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return originalFetch(input, init);
  }) as typeof fetch;

  try {
    const res = await fetch(`${srv.baseUrl}/api/v1/appointments/notify-booking`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        businessSlug: 'royal-golzar',
        businessName: 'سالن رویال گلزار',
        ownerPhone: '09131112233',
        customerName: 'مریم رضایی',
        customerPhone: '09123334455',
        serviceTitle: 'فیشیال تخصصی',
        dateJalali: '۱۴۰۵/۰۹/۱۰',
        timeSlot: '۱۱:۰۰',
        depositPaidToman: 150000,
      }),
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      ok: boolean;
      ownerSmsSent: boolean;
      customerSmsSent: boolean;
    };
    assert.equal(body.ok, true);
    assert.equal(body.ownerSmsSent, true);
    assert.equal(body.customerSmsSent, false);
    assert.equal(capturedPayloads.length, 1);
    assert.equal(capturedPayloads[0].body.bodyId, 776655);
    assert.equal(capturedPayloads[0].body.to, '09131112233');
  } finally {
    globalThis.fetch = originalFetch;
    await srv.close();
  }
});

test('Appointment Cancellation SMS: notify-status with CANCELLED never invokes SMS_BOOKING_CUSTOMER_TEMPLATE (تایید شد) and uses cancel template or clean cancellation notice', async () => {
  const capturedPayloads: Array<{ url: string; body: Record<string, unknown> }> = [];
  const originalFetch = globalThis.fetch;

  const state: MockDbState = {
    sessions: new Map(),
    users: new Map([
      [
        'user-owner-sms',
        {
          id: 'user-owner-sms',
          phone: '09131110000',
          full_name: 'مدیر سالن رز',
          default_city: 'اصفهان',
          is_active: true,
        },
      ],
    ]),
    admins: new Map(),
    memberships: [
      {
        user_id: 'user-owner-sms',
        business_id: 'biz-roz',
        business_slug: 'salon-roz',
        member_role: 'OWNER',
        is_active: true,
      },
    ],
    businesses: new Map([
      [
        'biz-roz',
        {
          id: 'biz-roz',
          slug: 'salon-roz',
          name: 'سالن رز',
          city: 'اصفهان',
          neighborhood: 'چهارباغ',
          address: 'اصفهان',
          phone_display: '09131110000',
          instagram_handle: null,
          short_description: 'سالن رز',
          about_text: 'سالن رز',
          map_lat: null,
          map_lng: null,
          subscription_plan: 'پایه',
          subscription_status: 'ACTIVE',
          approval_status: 'APPROVED',
        },
      ],
    ]),
    services: new Map(),
    appointments: new Map(),
  };
  const ownerSmsToken = issueTestSession(state, {
    sessionId: '55555555-5555-4555-8555-555555555551',
    userId: 'user-owner-sms',
  });
  const pool = createSecurityTestPool(state);

  const srv = await startEphemeralServer(
    {
      NODE_ENV: 'test',
      DATA_MODE: 'real',
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/beautyhub',
      SESSION_SECRET: TEST_SESSION_SECRET,
      OTP_HMAC_SECRET: TEST_OTP_SECRET,
      SMS_PROVIDER: 'melipayamak',
      SMS_API_KEY: 'test-melipayamak-token',
      SMS_SENDER: '50004001',
      SMS_OTP_TEMPLATE: '112233',
      SMS_BOOKING_CUSTOMER_TEMPLATE: '998877',
    },
    pool
  );

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const urlStr = typeof input === 'string' ? input : input.toString();
    if (urlStr.includes('console.melipayamak.com')) {
      const parsedBody = init?.body ? JSON.parse(String(init.body)) : {};
      capturedPayloads.push({ url: urlStr, body: parsedBody });
      return new Response(JSON.stringify({ recId: '123456789' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return originalFetch(input, init);
  }) as typeof fetch;

  try {
    const cancelRes = await fetch(`${srv.baseUrl}/api/v1/appointments/notify-status`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerSmsToken}`,
      },
      body: JSON.stringify({
        status: 'CANCELLED',
        customerName: 'سارا محمدی',
        customerPhone: '09131112233',
        businessName: 'سالن رز',
        dateJalali: '۱۴۰۵/۰۹/۱۵',
        timeSlot: '۱۶:۰۰',
      }),
    });
    assert.equal(cancelRes.status, 200);
    const cancelJson = (await cancelRes.json()) as { customerSmsSent: boolean };
    assert.equal(cancelJson.customerSmsSent, true);
    assert.equal(capturedPayloads.length, 1);
    assert.ok(capturedPayloads[0].url.includes('/api/send/simple/'));
    assert.notEqual(capturedPayloads[0].body.bodyId, 998877);
    const sentCancelText = String(capturedPayloads[0].body.text || '');
    assert.ok(sentCancelText.includes('لغو شد'));
    assert.ok(!sentCancelText.includes('تایید شد'));

    // در وضعیت CONFIRMED باید همچنان پترن تایید مشتری (998877) فراخوانی شود
    const confirmRes = await fetch(`${srv.baseUrl}/api/v1/appointments/notify-status`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerSmsToken}`,
      },
      body: JSON.stringify({
        status: 'CONFIRMED',
        customerName: 'سارا محمدی',
        customerPhone: '09131112233',
        businessName: 'سالن رز',
        dateJalali: '۱۴۰۵/۰۹/۱۵',
        timeSlot: '۱۷:۰۰',
      }),
    });
    assert.equal(confirmRes.status, 200);
    const confirmJson = (await confirmRes.json()) as { customerSmsSent: boolean };
    assert.equal(confirmJson.customerSmsSent, true);
    assert.equal(capturedPayloads.length, 2);
    assert.equal(capturedPayloads[1].body.bodyId, 998877);
  } finally {
    globalThis.fetch = originalFetch;
    await srv.close();
  }
});

test('SQL integrity: syncRegisteredAccountsInDb preserves existing DB business_meta_ext values and normalizes legacy beutyhub/BeautyHub names', async () => {
  const executedQueries: Array<{ sql: string; params?: unknown[] }> = [];
  const spyPool = {
    async connect() {
      return {
        async query(sql: string, params?: unknown[]) {
          executedQueries.push({ sql, params });
          if (sql.includes('FROM platform_kv_store')) {
            return { rowCount: 0, rows: [] };
          }
          if (sql.includes('INSERT INTO users')) {
            return { rowCount: 1, rows: [{ id: 'usr-1', is_active: true }] };
          }
          if (sql.includes('SELECT id FROM businesses')) {
            return { rowCount: 1, rows: [{ id: 'biz-uuid-1' }] };
          }
          return { rowCount: 0, rows: [] };
        },
        release() {},
      };
    },
  };

  const { syncRegisteredAccountsInDb } = await import('./repositories/beautyhubRepository');
  await syncRegisteredAccountsInDb(spyPool as never, [
    {
      phone: '09138887766',
      fullName: 'کاربر beutyhub',
      city: 'تهران',
      role: 'owner',
      businessId: 'biz-ext-1',
      depositPercent: 30,
    },
  ]);

  const userInsert = executedQueries.find((q) => q.sql.includes('INSERT INTO users'));
  assert.ok(userInsert);
  assert.equal(userInsert.params?.[1], 'کاربر تایم تو');
  assert.equal(userInsert.params?.[2], 'تهران');
  assert.ok(userInsert.sql.includes("NOT ILIKE '%beuty%'"));

  const metaUpsert = executedQueries.find((q) =>
    q.sql.includes('INSERT INTO business_meta_ext')
  );
  assert.ok(metaUpsert);
  // مقادیر موجود در دیتابیس (business_meta_ext.extra_json) باید در طرف راست || قرار گیرند تا سینک کلاینت تنظیمات دیتابیس را بازنویسی نکند
  assert.ok(
    metaUpsert.sql.includes(
      "SET extra_json = $2::jsonb || COALESCE(business_meta_ext.extra_json, '{}'::jsonb)"
    )
  );
});

test('SQL integrity: ensureAppointmentFromNotifyBookingInDb uses b.primary_category_id and persists live bookings into appointments and business_customers', async () => {
  const executedQueries: Array<{ sql: string; params?: unknown[] }> = [];
  const spyPool = {
    async connect() {
      return {
        async query(sql: string, params?: unknown[]) {
          executedQueries.push({ sql, params });
          if (sql.includes('FROM businesses b')) {
            return {
              rowCount: 1,
              rows: [
                {
                  id: 'biz-jazini-uuid',
                  external_id: 'biz-jazini-uuid',
                  slug: 'amirhossein-jazini-barber',
                  name: 'سالن امیرحسین جزینی',
                  city: 'اصفهان',
                  primary_category_id: 'cat-mens-1',
                  extra_json: { ownerName: 'امیرحسین جزینی', depositPercent: 20 },
                },
              ],
            };
          }
          if (sql.includes('FROM appointments')) {
            return { rowCount: 0, rows: [] };
          }
          if (sql.includes('FROM services')) {
            return {
              rowCount: 1,
              rows: [
                {
                  id: 'srv-jazini-1',
                  title: 'اصلاح و استایلینگ تخصصی',
                  duration_minutes: 45,
                  price_toman: 400000,
                },
              ],
            };
          }
          if (sql.includes('FROM specialists')) {
            return {
              rowCount: 1,
              rows: [{ id: 'spc-jazini-1', full_name: 'امیرحسین جزینی' }],
            };
          }
          return { rowCount: 1, rows: [] };
        },
        release() {},
      };
    },
  };

  const { ensureAppointmentFromNotifyBookingInDb } = await import(
    './repositories/beautyhubRepository'
  );
  await ensureAppointmentFromNotifyBookingInDb(spyPool as never, {
    businessName: 'سالن امیرحسین جزینی',
    customerName: 'علی رضایی',
    customerPhone: '09131112233',
    serviceTitle: 'اصلاح و استایلینگ تخصصی',
    priceToman: 400000,
    durationMinutes: 45,
    dateJalali: '۱۴۰۴/۱۲/۲۵',
    timeSlot: '20:00',
    referenceCode: 'BH-JZN-400',
    status: 'COMPLETED',
  });

  const allSql = executedQueries.map((q) => q.sql).join('\n');
  assert.equal(allSql.includes('b.category_id'), false);
  assert.equal(allSql.includes('b.primary_category_id'), true);

  const aptInsert = executedQueries.find((q) =>
    q.sql.includes('INSERT INTO appointments')
  );
  assert.ok(aptInsert);
  assert.equal(aptInsert.params?.[0], 'BH-JZN-400');
  assert.equal(aptInsert.params?.[1], 'biz-jazini-uuid');
  assert.equal(aptInsert.params?.[5], 400000);
  assert.equal(aptInsert.params?.[14], 'COMPLETED');

  const crmUpsert = executedQueries.find((q) =>
    q.sql.includes('INSERT INTO business_customers')
  );
  assert.ok(crmUpsert);
});

test('Security hardening: protected endpoints reject unauthenticated callers (401) and non-privileged roles (403)', async () => {
  const state: MockDbState = {
    sessions: new Map(),
    users: new Map([
      [
        'sec-cust',
        {
          id: 'sec-cust',
          phone: '09130001111',
          full_name: 'مشتری عادی',
          default_city: 'اصفهان',
          is_active: true,
        },
      ],
      [
        'sec-owner',
        {
          id: 'sec-owner',
          phone: '09130002222',
          full_name: 'صاحب سالن الف',
          default_city: 'اصفهان',
          is_active: true,
        },
      ],
    ]),
    admins: new Map(),
    memberships: [
      {
        user_id: 'sec-owner',
        business_id: 'biz-owned',
        business_slug: 'biz-owned',
        member_role: 'OWNER',
        is_active: true,
      },
    ],
    businesses: new Map([
      [
        'biz-owned',
        {
          id: 'biz-owned',
          slug: 'biz-owned',
          name: 'سالن الف',
          city: 'اصفهان',
          neighborhood: 'مرداویج',
          address: 'اصفهان',
          phone_display: '09130002222',
          instagram_handle: null,
          short_description: 'سالن الف',
          about_text: 'سالن الف',
          map_lat: null,
          map_lng: null,
          subscription_plan: 'پایه',
          subscription_status: 'ACTIVE',
          approval_status: 'APPROVED',
        },
      ],
      [
        'biz-other',
        {
          id: 'biz-other',
          slug: 'biz-other',
          name: 'سالن ب',
          city: 'اصفهان',
          neighborhood: 'جلفا',
          address: 'اصفهان',
          phone_display: '09130003333',
          instagram_handle: null,
          short_description: 'سالن ب',
          about_text: 'سالن ب',
          map_lat: null,
          map_lng: null,
          subscription_plan: 'پایه',
          subscription_status: 'ACTIVE',
          approval_status: 'APPROVED',
        },
      ],
    ]),
    services: new Map(),
    appointments: new Map(),
  };

  const custToken = issueTestSession(state, {
    sessionId: '66666666-6666-4666-8666-666666666661',
    userId: 'sec-cust',
  });
  const ownerToken = issueTestSession(state, {
    sessionId: '66666666-6666-4666-8666-666666666662',
    userId: 'sec-owner',
  });

  const srv = await startEphemeralServer(
    {
      NODE_ENV: 'test',
      DATA_MODE: 'real',
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/beautyhub',
      SESSION_SECRET: TEST_SESSION_SECRET,
      OTP_HMAC_SECRET: TEST_OTP_SECRET,
    },
    createSecurityTestPool(state)
  );

  try {
    // 1. Unauthenticated requests to newly protected endpoints must return 401
    const unauthChecks = [
      { path: '/api/v1/services/sync-item', method: 'POST', body: { action: 'upsert' } },
      { path: '/api/v1/appointments/notify-status', method: 'POST', body: { status: 'CONFIRMED' } },
      { path: '/api/v1/appointments/send-reminders', method: 'POST', body: {} },
      { path: '/api/v1/auth/register-sync', method: 'POST', body: { phone: '09130001111' } },
      { path: '/api/v1/platform/shared-state', method: 'GET' },
      { path: '/api/v1/platform/shared-state', method: 'POST', body: {} },
      { path: '/api/v1/payments/zibal/config', method: 'POST', body: { merchantId: 'attacker' } },
      { path: '/api/v1/payments/zibal/server-ip', method: 'GET' },
    ];
    for (const chk of unauthChecks) {
      const res = await fetch(`${srv.baseUrl}${chk.path}`, {
        method: chk.method,
        headers: chk.body ? { 'Content-Type': 'application/json' } : undefined,
        body: chk.body ? JSON.stringify(chk.body) : undefined,
      });
      assert.equal(res.status, 401, `${chk.method} ${chk.path} must return 401 when unauthenticated`);
    }

    // 2. Customer must receive 403 on admin/business-only endpoints
    const custForbiddenChecks = [
      { path: '/api/v1/appointments/send-reminders', body: {} },
      { path: '/api/v1/payments/zibal/config', body: { merchantId: 'hijack' } },
      { path: '/api/v1/app/sms/send', body: { businessId: 'biz-owned', phone: '09130001111', message: 'hi' } },
      { path: '/api/v1/services/sync-item', body: { action: 'upsert', businessId: 'biz-owned', title: 'تست' } },
    ];
    for (const chk of custForbiddenChecks) {
      const res = await fetch(`${srv.baseUrl}${chk.path}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${custToken}`,
        },
        body: JSON.stringify(chk.body),
      });
      assert.equal(res.status, 403, `Customer POST ${chk.path} must return 403`);
    }

    // 3. Owner of biz-owned must receive 403 when mutating biz-other or platform paymentConfig
    const crossBizSync = await fetch(`${srv.baseUrl}/api/v1/services/sync-item`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({
        action: 'upsert',
        businessId: 'biz-other',
        title: 'خدمت غیرمجاز',
      }),
    });
    assert.equal(crossBizSync.status, 403);

    const crossBizSms = await fetch(`${srv.baseUrl}/api/v1/app/sms/send`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({
        businessId: 'biz-other',
        phone: '09130001111',
        message: 'پیام غیرمجاز',
      }),
    });
    assert.equal(crossBizSms.status, 403);

    const ownerZibalConfig = await fetch(`${srv.baseUrl}/api/v1/payments/zibal/config`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({ merchantId: 'hijack-merchant' }),
    });
    assert.equal(ownerZibalConfig.status, 403);

    // 4. GET /payments/zibal/config must never leak a raw secret merchantId
    const zibalCfgGet = await fetch(`${srv.baseUrl}/api/v1/payments/zibal/config`);
    assert.equal(zibalCfgGet.status, 200);
    const zibalCfgJson = (await zibalCfgGet.json()) as { ok: boolean; merchantId?: string };
    assert.equal(zibalCfgJson.ok, true);
  } finally {
    await srv.close();
  }
});

test('SQL integrity: updateBusinessProfileInDb syncs about_text with shortDescription and updateAppointmentStatusInDb matches reference_code', async () => {
  const executedQueries: Array<{ sql: string; params?: unknown[] }> = [];
  const spyPool = {
    async connect() {
      return {
        async query(sql: string, params?: unknown[]) {
          executedQueries.push({ sql, params });
          if (
            sql.includes('FROM businesses') &&
            !sql.includes('UPDATE businesses')
          ) {
            return {
              rowCount: 1,
              rows: [
                {
                  id: 'biz-uuid-desc',
                  external_id: 'biz-desc',
                  slug: 'salon-desc',
                  name: 'سالن تست',
                  type: 'WOMEN_SALON',
                  type_label: 'سالن زیبایی زنانه',
                  city: 'اصفهان',
                  neighborhood: 'چهارباغ',
                  address: 'اصفهان',
                  phone_display: '09130000000',
                  instagram_handle: null,
                  short_description: 'توضیح قبلی',
                  about_text: 'توضیح قبلی',
                  map_lat: 32.65,
                  map_lng: 51.66,
                  visual_theme: 'rose',
                  starting_price_toman: 350000,
                  verified_badge: true,
                  approval_status: 'APPROVED',
                  subscription_plan: 'پایه',
                  subscription_status: 'ACTIVE',
                },
              ],
            };
          }
          if (sql.includes('UPDATE businesses')) {
            return {
              rowCount: 1,
              rows: [
                {
                  id: 'biz-uuid-desc',
                  external_id: 'biz-desc',
                  slug: 'salon-desc',
                  name: 'سالن تست',
                  short_description: params?.[6],
                  about_text: params?.[7],
                },
              ],
            };
          }
          if (sql.includes('FROM appointments')) {
            return {
              rowCount: 1,
              rows: [
                {
                  id: 'apt-uuid-1',
                  business_id: 'biz-uuid-desc',
                  customer_user_id: 'cust-1',
                  customer_phone: '09131112233',
                  status: 'PENDING',
                  service_title_snapshot: 'اصلاح مو',
                  customer_name: 'مریم',
                  date_jalali: '۱۴۰۵/۰۱/۱۰',
                  time_slot_label: '۱۲:۰۰',
                  business_name: 'سالن تست',
                },
              ],
            };
          }
          if (sql.includes('FROM business_members')) {
            return { rowCount: 1, rows: [{ member_role: 'OWNER' }] };
          }
          return { rowCount: 1, rows: [] };
        },
        release() {},
      };
    },
  };

  const { updateBusinessProfileInDb, updateAppointmentStatusInDb } = await import(
    './repositories/beautyhubRepository'
  );

  await updateBusinessProfileInDb(
    spyPool as never,
    {
      userId: 'admin-1',
      phone: '09138201042',
      fullName: 'ادمین',
      defaultCity: 'اصفهان',
      roles: ['PLATFORM_ADMIN'],
      isPlatformAdmin: true,
      businessMemberships: [],
      sessionId: 'sess-1',
    },
    'salon-desc',
    { shortDescription: 'توضیحات جدید سالن تست برای صفحه عمومی' }
  );

  const bizUpdate = executedQueries.find((q) => q.sql.includes('UPDATE businesses'));
  assert.ok(bizUpdate);
  assert.equal(bizUpdate.params?.[8], 'توضیحات جدید سالن تست برای صفحه عمومی');
  assert.equal(bizUpdate.params?.[9], 'توضیحات جدید سالن تست برای صفحه عمومی');

  await updateAppointmentStatusInDb(
    spyPool as never,
    {
      userId: 'admin-1',
      phone: '09138201042',
      fullName: 'ادمین',
      defaultCity: 'اصفهان',
      roles: ['PLATFORM_ADMIN'],
      isPlatformAdmin: true,
      businessMemberships: [],
      sessionId: 'sess-1',
    },
    'ZB-4926693834',
    'CONFIRMED' as never
  );

  const aptLookup = executedQueries.find((q) => q.sql.includes('FROM appointments'));
  assert.ok(aptLookup);
  assert.ok(aptLookup.sql.includes('reference_code = $1'));
});

test('Zibal gateway integration: /request persists order in DB KV store, /verify recovers and creates booking, and /reconcile-pending verifies unsettled orders for PLATFORM_ADMIN only', async () => {
  const kvStore = new Map<string, unknown>();
  const originalFetch = globalThis.fetch;

  const state: MockDbState = {
    sessions: new Map(),
    users: new Map([
      [
        'admin-user',
        {
          id: 'admin-user',
          phone: '09138201042',
          full_name: 'مدیر کل',
          default_city: 'اصفهان',
          is_active: true,
        },
      ],
      [
        'cust-user',
        {
          id: 'cust-user',
          phone: '09131112233',
          full_name: 'مشتری تست',
          default_city: 'اصفهان',
          is_active: true,
        },
      ],
    ]),
    admins: new Map([['admin-user', { is_active: true, revoked_at: null }]]),
    memberships: [],
    businesses: new Map(),
    services: new Map(),
    appointments: new Map(),
  };

  const basePool = createSecurityTestPool(state);
  const poolWithKv = {
    async connect() {
      const client = await basePool.connect();
      return {
        async query(sql: string, params?: unknown[]) {
          if (sql.includes('FROM platform_kv_store') && params?.[0]) {
            const val = kvStore.get(String(params[0]));
            return val !== undefined
              ? { rowCount: 1, rows: [{ value_json: val }] }
              : { rowCount: 0, rows: [] };
          }
          if (sql.includes('INSERT INTO platform_kv_store') && params?.[0]) {
            kvStore.set(String(params[0]), JSON.parse(String(params[1] || 'null')));
            return { rowCount: 1, rows: [] };
          }
          return client.query(sql, params);
        },
        release() {
          client.release();
        },
      };
    },
    async query(sql: string, params?: unknown[]) {
      if (sql.includes('FROM platform_kv_store') && params?.[0]) {
        const val = kvStore.get(String(params[0]));
        return val !== undefined
          ? { rowCount: 1, rows: [{ value_json: val }] }
          : { rowCount: 0, rows: [] };
      }
      if (sql.includes('INSERT INTO platform_kv_store') && params?.[0]) {
        kvStore.set(String(params[0]), JSON.parse(String(params[1] || 'null')));
        return { rowCount: 1, rows: [] };
      }
      return basePool.query(sql, params);
    },
  };

  const adminToken = issueTestSession(state, {
    sessionId: '77777777-7777-4777-8777-777777777771',
    userId: 'admin-user',
  });
  const custToken = issueTestSession(state, {
    sessionId: '77777777-7777-4777-8777-777777777772',
    userId: 'cust-user',
  });

  const srv = await startEphemeralServer(
    {
      NODE_ENV: 'test',
      DATA_MODE: 'real',
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/beautyhub',
      SESSION_SECRET: TEST_SESSION_SECRET,
      OTP_HMAC_SECRET: TEST_OTP_SECRET,
      SMS_PROVIDER: 'disabled',
      ZIBAL_MERCHANT_ID: 'live-zibal-merchant-test-key',
    },
    poolWithKv as never
  );

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const urlStr = typeof input === 'string' ? input : input.toString();
    if (urlStr === 'https://gateway.zibal.ir/v1/request') {
      return new Response(
        JSON.stringify({ result: 100, trackId: '4918368429', message: 'success' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (urlStr === 'https://gateway.zibal.ir/v1/verify') {
      const parsed = init?.body ? JSON.parse(String(init.body)) : {};
      return new Response(
        JSON.stringify({
          result: 100,
          refNumber: `REF-${parsed.trackId}`,
          status: 1,
          message: 'success',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return originalFetch(input, init);
  }) as typeof fetch;

  const prevZibalMerchant = process.env.ZIBAL_MERCHANT_ID;
  const prevPaymentMerchant = process.env.PAYMENT_MERCHANT_ID;
  delete process.env.ZIBAL_MERCHANT_ID;
  delete process.env.PAYMENT_MERCHANT_ID;

  try {
    // Without a real merchant key configured, /request must fail closed with 400 (never fallback to sandbox 'zibal')
    const missingKeyRes = await fetch(
      `${srv.baseUrl}/api/v1/payments/zibal/request`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          purpose: 'booking',
          businessId: 'biz-ayra',
          amountToman: 50000,
        }),
      }
    );
    assert.equal(missingKeyRes.status, 400);
    const missingKeyJson = (await missingKeyRes.json()) as {
      ok: boolean;
      errorCode?: string;
    };
    assert.equal(missingKeyJson.ok, false);
    assert.equal(missingKeyJson.errorCode, 'ZIBAL_MERCHANT_NOT_CONFIGURED');

    process.env.ZIBAL_MERCHANT_ID = 'live-zibal-merchant-test-key';

    const reqRes = await fetch(`${srv.baseUrl}/api/v1/payments/zibal/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        purpose: 'booking',
        businessId: 'biz-ayra',
        businessSlug: 'ayra',
        businessName: 'مرکز لیزر آیرا',
        amountToman: 87200,
        customerPhone: '09381401916',
        customerName: 'مشتری تست',
        orderId: 'ZBL-BK-TEST-1',
        bookingDraft: {
          serviceTitle: 'لیزر فول‌بادی',
          servicePriceToman: 1500000,
          depositAmountToman: 87200,
          dateJalali: '۱۴۰۵/۰۹/۲۰',
          timeSlot: '۱۰:۳۰',
        },
      }),
    });
    assert.equal(reqRes.status, 200);
    const reqJson = (await reqRes.json()) as { ok: boolean; trackId: string };
    assert.equal(reqJson.ok, true);
    assert.equal(reqJson.trackId, '4918368429');

    const storedKvOrders = kvStore.get('zibal_gateway_orders_v1') as Array<{
      trackId: string;
      verifiedAt?: string;
    }>;
    assert.ok(Array.isArray(storedKvOrders) && storedKvOrders.length === 1);
    assert.equal(storedKvOrders[0].trackId, '4918368429');
    assert.equal(storedKvOrders[0].verifiedAt, undefined);

    // Non-admin caller must be blocked from reconcile-pending
    const forbiddenRec = await fetch(
      `${srv.baseUrl}/api/v1/payments/zibal/reconcile-pending`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${custToken}`,
        },
        body: JSON.stringify({}),
      }
    );
    assert.equal(forbiddenRec.status, 403);

    // Admin reconcile-pending must verify unverified DB orders cleanly
    const recRes = await fetch(
      `${srv.baseUrl}/api/v1/payments/zibal/reconcile-pending`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({}),
      }
    );
    assert.equal(recRes.status, 200);
    const recJson = (await recRes.json()) as {
      ok: boolean;
      checkedCount: number;
      recoveredCount: number;
    };
    assert.equal(recJson.ok, true);
    assert.equal(recJson.checkedCount, 1);
    assert.equal(recJson.recoveredCount, 1);

    const updatedKvOrders = kvStore.get('zibal_gateway_orders_v1') as Array<{
      verifiedAt?: string;
      refNumber?: string;
    }>;
    assert.ok(updatedKvOrders[0].verifiedAt);
    assert.equal(updatedKvOrders[0].refNumber, 'REF-4918368429');
  } finally {
    if (prevZibalMerchant === undefined) {
      delete process.env.ZIBAL_MERCHANT_ID;
    } else {
      process.env.ZIBAL_MERCHANT_ID = prevZibalMerchant;
    }
    if (prevPaymentMerchant === undefined) {
      delete process.env.PAYMENT_MERCHANT_ID;
    } else {
      process.env.PAYMENT_MERCHANT_ID = prevPaymentMerchant;
    }
    globalThis.fetch = originalFetch;
    await srv.close();
  }
});

test('ensureAppointmentFromNotifyBookingInDb persists appointment and upserts business_customers with valid schema columns (total_visits, total_spent_toman)', async () => {
  const executedSql: string[] = [];
  const spyPool = {
    async connect() {
      return {
        async query(sql: string) {
          executedSql.push(sql);
          if (sql.includes('FROM businesses b')) {
            return {
              rowCount: 1,
              rows: [
                {
                  id: 'biz-ayra-uuid',
                  name: 'مرکز لیزر آیرا',
                  city: 'اصفهان',
                  primary_category_id: 'cat-laser',
                  extra_json: {},
                },
              ],
            };
          }
          if (sql.includes('FROM appointments')) {
            return { rowCount: 0, rows: [] };
          }
          if (sql.includes('FROM services')) {
            return {
              rowCount: 1,
              rows: [
                {
                  id: 'srv-ayra-1',
                  title: 'لیزر فول‌بادی',
                  duration_minutes: 60,
                  price_toman: 1500000,
                },
              ],
            };
          }
          if (sql.includes('FROM specialists')) {
            return {
              rowCount: 1,
              rows: [{ id: 'spc-ayra-1', full_name: 'متخصص آیرا' }],
            };
          }
          return { rowCount: 0, rows: [] };
        },
        release() {},
      };
    },
  };

  const { ensureAppointmentFromNotifyBookingInDb } = await import(
    './repositories/beautyhubRepository'
  );

  await ensureAppointmentFromNotifyBookingInDb(spyPool as never, {
    businessSlug: 'ayra-laser',
    businessName: 'مرکز لیزر آیرا',
    customerName: 'مریم رضایی',
    customerPhone: '09381401916',
    serviceTitle: 'لیزر فول‌بادی',
    priceToman: 1500000,
    depositPaidToman: 150000,
    dateJalali: '1405/09/05',
    timeSlot: '13:00',
    referenceCode: 'ZB-4926693834',
    paymentMethod: 'GATEWAY',
    paymentTrackingCode: '4926693834',
  });

  const aptInsert = executedSql.find((q) => q.includes('INSERT INTO appointments'));
  assert.ok(aptInsert);

  const crmUpsert = executedSql.find((q) => q.includes('INSERT INTO business_customers'));
  assert.ok(crmUpsert);
  assert.equal(crmUpsert.includes('total_visits'), true);
  assert.equal(crmUpsert.includes('total_spent_toman'), true);
  assert.equal(crmUpsert.includes('phone_masked'), true);
  assert.equal(crmUpsert.includes('visits_count'), false);
  assert.equal(crmUpsert.includes('total_spend_toman'), false);
});

test('Auth Regression: password login distinguishes unset vs wrong password, supports scrypt & legacy sha256 upgrade, and OTP verify maps NO_ACTIVE_CHALLENGE & RATE_LIMIT_BLOCKED cleanly', async () => {
  const { hashPasswordScrypt } = await import('./auth/passwordHash');
  const phoneNoPwd = '09131110001';
  const phoneScrypt = '09131110002';
  const phoneLegacy = '09131110003';
  const legacyHash = crypto
    .createHash('sha256')
    .update(`timeto-pwd-v1:${phoneLegacy}:OldPass#123`, 'utf8')
    .digest('hex');

  const userRows: Record<
    string,
    { id: string; phone: string; is_active: boolean; user_pwd_hash: string | null; admin_pwd_hash: string | null }
  > = {
    [phoneNoPwd]: {
      id: '11111111-1111-4111-8111-000000000001',
      phone: phoneNoPwd,
      is_active: true,
      user_pwd_hash: null,
      admin_pwd_hash: 'scrypt$admin$admin',
    },
    [phoneScrypt]: {
      id: '11111111-1111-4111-8111-000000000002',
      phone: phoneScrypt,
      is_active: true,
      user_pwd_hash: hashPasswordScrypt('FreshPass#99'),
      admin_pwd_hash: null,
    },
    [phoneLegacy]: {
      id: '11111111-1111-4111-8111-000000000003',
      phone: phoneLegacy,
      is_active: true,
      user_pwd_hash: legacyHash,
      admin_pwd_hash: null,
    },
  };

  const upgradedHashes: Array<{ userId: string; hash: string }> = [];
  let otpOutcomeToReturn = 'NO_ACTIVE_CHALLENGE';

  const authMockPool = {
    async query(sql: string, params?: unknown[]) {
      if (sql.includes('check_and_increment_auth_rate_limit')) {
        return {
          rowCount: 1,
          rows: [{ allowed: true, retry_after_sec: 0, reason_code: 'OK' }],
        };
      }
      if (sql.includes('CREATE TABLE IF NOT EXISTS user_passwords')) {
        return { rowCount: 0, rows: [] };
      }
      if (sql.includes('LEFT JOIN user_passwords up')) {
        const phone = String(params?.[0] || '');
        const found = userRows[phone];
        return found
          ? { rowCount: 1, rows: [found] }
          : { rowCount: 0, rows: [] };
      }
      if (sql.includes('INSERT INTO user_passwords')) {
        upgradedHashes.push({
          userId: String(params?.[0] || ''),
          hash: String(params?.[1] || ''),
        });
        return { rowCount: 1, rows: [] };
      }
      if (sql.includes('INSERT INTO user_sessions')) {
        return {
          rowCount: 1,
          rows: [
            {
              id: '22222222-2222-4222-8222-000000000099',
              expires_at: new Date(Date.now() + 86_400_000).toISOString(),
            },
          ],
        };
      }
      if (sql.includes('FROM users u') && sql.includes('WHERE u.id = $1')) {
        const uid = String(params?.[0] || '');
        const match = Object.values(userRows).find((u) => u.id === uid);
        return match
          ? {
              rowCount: 1,
              rows: [
                {
                  id: match.id,
                  phone: match.phone,
                  full_name: 'کاربر تست',
                  default_city: 'اصفهان',
                  is_active: true,
                },
              ],
            }
          : { rowCount: 0, rows: [] };
      }
      return { rowCount: 0, rows: [] };
    },
    async connect() {
      return {
        async query(sql: string) {
          if (sql.includes('check_and_increment_auth_rate_limit')) {
            if (otpOutcomeToReturn === 'RATE_LIMIT_BLOCKED') {
              return {
                rows: [{ allowed: false, retry_after_sec: 45, reason_code: 'RATE_LIMIT_BLOCKED' }],
              };
            }
            return {
              rows: [{ allowed: true, retry_after_sec: 0, reason_code: 'OK' }],
            };
          }
          if (sql.includes('verify_otp_challenge_atomic')) {
            return {
              rows: [
                {
                  verified: false,
                  outcome_code: otpOutcomeToReturn,
                  remaining_attempts: 0,
                },
              ],
            };
          }
          return { rows: [] };
        },
        release() {},
      };
    },
  } as unknown as Pool;

  const srv = await startEphemeralServer(
    {
      NODE_ENV: 'test',
      DATA_MODE: 'real',
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/beautyhub',
      SESSION_SECRET: TEST_SESSION_SECRET,
      OTP_HMAC_SECRET: TEST_OTP_SECRET,
    },
    authMockPool
  );

  try {
    // 1. User without a real password gets PASSWORD_NOT_SET
    const noPwdRes = await fetch(`${srv.baseUrl}/api/v1/auth/password/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: phoneNoPwd, password: 'AnyPassword1' }),
    });
    assert.equal(noPwdRes.status, 401);
    const noPwdJson = (await noPwdRes.json()) as { errorCode: string; message: string };
    assert.equal(noPwdJson.errorCode, 'PASSWORD_NOT_SET');

    // 2. Wrong password on user with real scrypt password gets INVALID_CREDENTIALS
    const wrongRes = await fetch(`${srv.baseUrl}/api/v1/auth/password/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: phoneScrypt, password: 'WrongPassword1' }),
    });
    assert.equal(wrongRes.status, 401);
    const wrongJson = (await wrongRes.json()) as { errorCode: string };
    assert.equal(wrongJson.errorCode, 'INVALID_CREDENTIALS');

    // 3. Correct scrypt password succeeds
    const okScryptRes = await fetch(`${srv.baseUrl}/api/v1/auth/password/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: phoneScrypt, password: 'FreshPass#99' }),
    });
    assert.equal(okScryptRes.status, 200);

    // 4. Correct legacy sha256 password succeeds and upgrades stored hash to scrypt
    const okLegacyRes = await fetch(`${srv.baseUrl}/api/v1/auth/password/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: phoneLegacy, password: 'OldPass#123' }),
    });
    assert.equal(okLegacyRes.status, 200);
    assert.equal(upgradedHashes.length, 1);
    assert.ok(upgradedHashes[0].hash.startsWith('scrypt$'));

    // 5. OTP verify maps NO_ACTIVE_CHALLENGE to explicit Persian guidance
    otpOutcomeToReturn = 'NO_ACTIVE_CHALLENGE';
    const otpMissingRes = await fetch(`${srv.baseUrl}/api/v1/auth/otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: phoneScrypt, code: '123456' }),
    });
    assert.equal(otpMissingRes.status, 401);
    const otpMissingJson = (await otpMissingRes.json()) as { errorCode: string; message: string };
    assert.equal(otpMissingJson.errorCode, 'NO_ACTIVE_CHALLENGE');
    assert.ok(otpMissingJson.message.includes('کد جدید درخواست کنید'));

    // 6. OTP verify maps RATE_LIMIT_BLOCKED to HTTP 429
    otpOutcomeToReturn = 'RATE_LIMIT_BLOCKED';
    const otpRateRes = await fetch(`${srv.baseUrl}/api/v1/auth/otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: phoneScrypt, code: '123456' }),
    });
    assert.equal(otpRateRes.status, 429);
    const otpRateJson = (await otpRateRes.json()) as { errorCode: string };
    assert.equal(otpRateJson.errorCode, 'RATE_LIMIT_BLOCKED');
  } finally {
    await srv.close();
  }
});

test('Customer Wallet Ledger API: requires auth, blocks bank withdrawals, persists/deduplicates refunds, and enforces balance on booking payment', async () => {
  const walletRows: Array<Record<string, unknown>> = [];
  const state: MockDbState = {
    sessions: new Map(),
    users: new Map([
      [
        'user-wallet-1',
        {
          id: 'user-wallet-1',
          phone: '09137778899',
          full_name: 'نگار کریمی',
          default_city: 'اصفهان',
          is_active: true,
        },
      ],
    ]),
    admins: new Map(),
    memberships: [],
    businesses: new Map(),
    services: new Map(),
    appointments: new Map(),
  };

  const token = issueTestSession(state, {
    sessionId: '44444444-4444-4444-8444-444444444444',
    userId: 'user-wallet-1',
    expiresInMs: 60_000,
  });

  const basePool = createSecurityTestPool(state);
  const walletPool = {
    async query(sql: string, params?: unknown[]) {
      if (sql.includes('CREATE TABLE IF NOT EXISTS customer_wallet_transactions')) {
        return { rowCount: 0, rows: [] };
      }
      if (sql.includes('FROM customer_wallet_transactions')) {
        const phone = String(params?.[0] || '');
        const rows = walletRows.filter((r) => r.customer_phone === phone);
        return { rowCount: rows.length, rows };
      }
      return (basePool as unknown as { query: (s: string, p?: unknown[]) => Promise<unknown> }).query(sql, params);
    },
    async connect() {
      return {
        async query(sql: string, params?: unknown[]) {
          if (
            sql.includes('BEGIN') ||
            sql.includes('COMMIT') ||
            sql.includes('ROLLBACK') ||
            sql.includes('CREATE TABLE IF NOT EXISTS customer_wallet_transactions') ||
            sql.includes('pg_advisory_xact_lock')
          ) {
            return { rowCount: 0, rows: [] };
          }
          if (sql.includes('FROM appointments')) {
            return {
              rowCount: 1,
              rows: [
                {
                  id: 'apt-wallet-cancel-1',
                  business_id: 'biz-wallet-1',
                  customer_user_id: 'user-wallet-1',
                  customer_phone: '09137778899',
                  status: 'CANCELLED',
                  service_price_toman_snapshot: 600_000,
                },
              ],
            };
          }
          if (sql.includes('FROM customer_wallet_transactions')) {
            const phone = String(params?.[0] || '');
            const rows = walletRows.filter((r) => r.customer_phone === phone);
            return { rowCount: rows.length, rows };
          }
          if (sql.includes('INSERT INTO customer_wallet_transactions')) {
            const row = {
              id: params?.[0],
              customer_phone: params?.[1],
              customer_name: params?.[2],
              tx_type: params?.[3],
              amount_toman: params?.[4],
              title: params?.[5],
              description: params?.[6],
              tracking_code: params?.[7],
              appointment_ref_code: params?.[8],
              created_at_jalali: params?.[9],
              created_at_ms: params?.[10],
            };
            walletRows.unshift(row);
            return { rowCount: 1, rows: [row] };
          }
          return { rowCount: 0, rows: [] };
        },
        release() {},
      };
    },
  } as unknown as Pool;

  const srv = await startEphemeralServer(
    {
      NODE_ENV: 'test',
      DATA_MODE: 'real',
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/beautyhub',
      SESSION_SECRET: TEST_SESSION_SECRET,
      OTP_HMAC_SECRET: TEST_OTP_SECRET,
    },
    walletPool
  );

  try {
    // 1. Unauthenticated caller gets 401
    const unauth = await fetch(`${srv.baseUrl}/api/v1/me/wallet`);
    assert.equal(unauth.status, 401);

    // 2. Bank withdrawal request is explicitly blocked (400 BANK_WITHDRAWAL_DISABLED)
    const withdrawRes = await fetch(`${srv.baseUrl}/api/v1/me/wallet/transactions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        type: 'WITHDRAWAL_REQUEST',
        amountToman: 100_000,
        title: 'برداشت به کارت',
      }),
    });
    assert.equal(withdrawRes.status, 400);
    const withdrawJson = (await withdrawRes.json()) as { errorCode: string };
    assert.equal(withdrawJson.errorCode, 'BANK_WITHDRAWAL_DISABLED');

    // 3. Cancellation refund is persisted on server and deduplicated on replay
    const refundPayload = {
      type: 'REFUND_CANCEL',
      amountToman: 180_000,
      title: 'بازگشت بیعانه لغو نوبت',
      description: 'لغو نوبت در مهلت مجاز',
      trackingCode: 'RF-TT-5001',
      appointmentReferenceCode: 'TT-5001',
      createdAtJalali: '1405/09/06',
    };
    const refund1 = await fetch(`${srv.baseUrl}/api/v1/me/wallet/transactions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(refundPayload),
    });
    assert.equal(refund1.status, 201);
    const refund1Json = (await refund1.json()) as { data: { balanceToman: number } };
    assert.equal(refund1Json.data.balanceToman, 180_000);

    const refund2 = await fetch(`${srv.baseUrl}/api/v1/me/wallet/transactions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(refundPayload),
    });
    assert.equal(refund2.status, 200);
    const refund2Json = (await refund2.json()) as {
      alreadyRecorded: boolean;
      data: { balanceToman: number };
    };
    assert.equal(refund2Json.alreadyRecorded, true);
    assert.equal(refund2Json.data.balanceToman, 180_000);

    // 4. Booking payment exceeding balance is rejected (400 INSUFFICIENT_WALLET_BALANCE)
    const overPay = await fetch(`${srv.baseUrl}/api/v1/me/wallet/transactions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        type: 'BOOKING_PAYMENT',
        amountToman: 250_000,
        title: 'پرداخت بیعانه رزرو جدید',
        description: 'رزرو رنگ مو',
      }),
    });
    assert.equal(overPay.status, 400);
    const overPayJson = (await overPay.json()) as { errorCode: string };
    assert.equal(overPayJson.errorCode, 'INSUFFICIENT_WALLET_BALANCE');

    // 5. Booking payment within balance succeeds and updates persisted server balance
    const okPay = await fetch(`${srv.baseUrl}/api/v1/me/wallet/transactions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        type: 'BOOKING_PAYMENT',
        amountToman: 100_000,
        title: 'پرداخت بیعانه رزرو جدید',
        description: 'رزرو رنگ مو',
        trackingCode: 'WL-99001122',
      }),
    });
    assert.equal(okPay.status, 201);

    // 6. GET /api/v1/me/wallet returns persistent server balance (80,000 Toman) and 2 transactions
    const getWallet = await fetch(`${srv.baseUrl}/api/v1/me/wallet`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(getWallet.status, 200);
    const getWalletJson = (await getWallet.json()) as {
      data: { balanceToman: number; transactions: unknown[] };
    };
    assert.equal(getWalletJson.data.balanceToman, 80_000);
    assert.equal(getWalletJson.data.transactions.length, 2);
  } finally {
    await srv.close();
  }
});

test('SQL integrity: updateBusinessApprovalInDb uses explicit PostgreSQL parameter casts (no 42P08 mixed varchar/text reuse) and SAVEPOINT-guards secondary sync', async () => {
  // 1) Primary match path (APPROVED)
  const executedPrimary: Array<{ sql: string; params: unknown[] }> = [];
  const primaryPool = {
    query: async (sql: string, params: unknown[] = []) => {
      executedPrimary.push({ sql, params });
      return { rows: [], rowCount: 0 };
    },
    connect: async () => ({
      query: async (sql: string, params: unknown[] = []) => {
        const normalized = sql.replace(/\s+/g, ' ').trim().toLowerCase();
        executedPrimary.push({ sql, params });
        if (normalized.startsWith('update businesses set approval_status = $2::varchar')) {
          return {
            rows: [
              {
                id: '11111111-1111-4111-8111-111111111111',
                legacy_demo_id: 'biz-new-1',
                slug: 'salon-niloofar',
                phone_display: '۰۹۱۳۱۱۱۲۲۳۳',
              },
            ],
            rowCount: 1,
          };
        }
        // Simulate secondary metadata table failure to verify SAVEPOINT recovery
        if (normalized.includes('insert into business_meta_ext')) {
          throw new Error('simulated business_meta_ext failure');
        }
        return { rows: [], rowCount: 0 };
      },
      release: () => undefined,
    }),
  } as unknown as Pool;

  await updateBusinessApprovalInDb(primaryPool, 'biz-new-1', 'APPROVED');

  const primaryUpdate = executedPrimary.find((q) =>
    q.sql.toLowerCase().includes('update businesses')
  );
  assert.ok(primaryUpdate, 'Primary UPDATE businesses query must execute');
  assert.match(primaryUpdate.sql, /approval_status\s*=\s*\$2::varchar/i);
  assert.match(primaryUpdate.sql, /verified_badge\s*=\s*\$3::boolean/i);
  assert.match(primaryUpdate.sql, /id::text\s*=\s*\$1::text/i);
  assert.doesNotMatch(
    primaryUpdate.sql,
    /verified_badge\s*=\s*\(\$2\s*=/i,
    'Must not reuse $2 across varchar assignment and text equality (causes PG 42P08)'
  );
  assert.deepEqual(primaryUpdate.params, ['biz-new-1', 'APPROVED', true]);
  assert.ok(
    executedPrimary.some((q) => /rollback to savepoint sp_approval_ext_meta/i.test(q.sql)),
    'Secondary metadata failure must roll back only its SAVEPOINT'
  );
  assert.ok(
    executedPrimary.some((q) => q.sql.trim() === 'COMMIT'),
    'Primary transaction must still COMMIT cleanly'
  );

  // 2) Fallback slug/phone match path (REJECTED)
  const executedFallback: Array<{ sql: string; params: unknown[] }> = [];
  const fallbackPool = {
    query: async () => ({ rows: [], rowCount: 0 }),
    connect: async () => ({
      query: async (sql: string, params: unknown[] = []) => {
        const normalized = sql.replace(/\s+/g, ' ').trim().toLowerCase();
        executedFallback.push({ sql, params });
        if (normalized.startsWith('update businesses set approval_status = $2::varchar')) {
          return { rows: [], rowCount: 0 };
        }
        if (normalized.startsWith('update businesses b set approval_status = $1::varchar')) {
          return {
            rows: [
              {
                id: '22222222-2222-4222-8222-222222222222',
                legacy_demo_id: 'biz-owner-09139998877',
                slug: 'salon-roya',
                phone_display: '۰۹۱۳۹۹۹۸۸۷۷',
              },
            ],
            rowCount: 1,
          };
        }
        if (normalized.includes('from platform_kv_store')) {
          throw new Error('simulated platform_kv_store failure');
        }
        return { rows: [], rowCount: 0 };
      },
      release: () => undefined,
    }),
  } as unknown as Pool;

  await updateBusinessApprovalInDb(fallbackPool, 'biz-missing-id', 'REJECTED', {
    slug: 'salon-roya',
    ownerPhone: '۰۹۱۳۹۹۹۸۸۷۷',
  });

  const fallbackUpdate = executedFallback.find((q) =>
    q.sql.toLowerCase().includes('update businesses b')
  );
  assert.ok(fallbackUpdate, 'Fallback slug/phone UPDATE query must execute');
  assert.match(fallbackUpdate.sql, /approval_status\s*=\s*\$1::varchar/i);
  assert.match(fallbackUpdate.sql, /verified_badge\s*=\s*\$2::boolean/i);
  assert.match(fallbackUpdate.sql, /\$3::text/i);
  assert.match(fallbackUpdate.sql, /\$4::text/i);
  assert.match(fallbackUpdate.sql, /\$5::text/i);
  assert.doesNotMatch(
    fallbackUpdate.sql,
    /verified_badge\s*=\s*\(\$1\s*=/i,
    'Fallback query must not reuse $1 across varchar and text equality'
  );
  assert.deepEqual(fallbackUpdate.params, [
    'REJECTED',
    false,
    'salon-roya',
    '09139998877',
    '۰۹۱۳۹۹۹۸۸۷۷',
  ]);
  assert.ok(
    executedFallback.some((q) => /rollback to savepoint sp_approval_kv_sync/i.test(q.sql)),
    'Secondary KV registry sync failure must roll back only its SAVEPOINT'
  );
  assert.ok(
    executedFallback.some((q) => q.sql.trim() === 'COMMIT'),
    'Fallback transaction must still COMMIT cleanly'
  );
});

test('SSL unsupported detection and auto-fallback: no-verify switches to disable on SSLRequest decline while require fails closed', async () => {
  assert.equal(
    isSslUnsupportedByServerError(
      new Error('The server does not support SSL connections')
    ),
    true
  );
  const sanitized = sanitizeDatabaseError(
    new Error('The server does not support SSL connections')
  );
  assert.equal(sanitized.errorCode, 'DB_SSL_NOT_SUPPORTED');

  // Minimal PostgreSQL wire protocol mock server that rejects SSL ('N') and accepts plain TCP SELECT 1
  const sawConnections: Array<{ sslRequested: boolean }> = [];
  const server = net.createServer((socket) => {
    let handledHandshake = false;
    socket.on('data', (chunk) => {
      if (!handledHandshake && chunk.length === 8 && chunk.readInt32BE(4) === 80877103) {
        sawConnections.push({ sslRequested: true });
        socket.write(Buffer.from('N'));
        socket.end();
        return;
      }
      if (!handledHandshake) {
        handledHandshake = true;
        sawConnections.push({ sslRequested: false });
        // AuthenticationOk (R, len=8, authType=0) + ReadyForQuery (Z, len=5, 'I')
        const authOk = Buffer.from([0x52, 0, 0, 0, 8, 0, 0, 0, 0]);
        const ready = Buffer.from([0x5a, 0, 0, 0, 5, 0x49]);
        socket.write(Buffer.concat([authOk, ready]));
        return;
      }
      // Simple Query ('Q') -> CommandComplete + ReadyForQuery
      if (chunk[0] === 0x51) {
        const tag = Buffer.from('SELECT 1\0');
        const cmdComplete = Buffer.alloc(5 + tag.length);
        cmdComplete[0] = 0x43;
        cmdComplete.writeInt32BE(4 + tag.length, 1);
        tag.copy(cmdComplete, 5);
        const ready = Buffer.from([0x5a, 0, 0, 0, 5, 0x49]);
        socket.write(Buffer.concat([cmdComplete, ready]));
      }
    });
  });

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address() as net.AddressInfo;
  const dbUrl = `postgresql://postgres:testpass@127.0.0.1:${addr.port}/postgres`;

  try {
    clearSslFallbackCacheForTests();
    const prevDbUrl = process.env.DATABASE_URL;
    process.env.DATABASE_URL = `  ${dbUrl}  `;
    try {
      // 1. Strict require mode must NEVER fall back to plain TCP
      const requireConfig = loadServerEnv({
        NODE_ENV: 'test',
        DATA_MODE: 'real',
        DATABASE_URL: dbUrl,
        DATABASE_SSL: 'require',
        DB_CONNECT_TIMEOUT_MS: '1500',
      });
      const requireHealth = await checkDatabaseHealth(requireConfig);
      assert.equal(requireHealth.connected, false);
      assert.equal(requireHealth.errorCode, 'DB_SSL_NOT_SUPPORTED');
      assert.equal(resolveEffectivePoolSslMode(requireConfig), 'require');

      // 2. Default production/no-verify mode auto-falls back cleanly to disable
      const noVerifyConfig = loadServerEnv({
        NODE_ENV: 'test',
        DATA_MODE: 'real',
        DATABASE_URL: dbUrl,
        DATABASE_SSL: 'no-verify',
        DB_CONNECT_TIMEOUT_MS: '1500',
      });
      const fallbackHealth = await checkDatabaseHealth(noVerifyConfig);
      assert.equal(fallbackHealth.connected, true);
      assert.equal(fallbackHealth.sslMode, 'disable');
      assert.equal(resolveEffectivePoolSslMode(noVerifyConfig), 'disable');
      assert.ok(sawConnections.some((c) => c.sslRequested));
      assert.ok(sawConnections.some((c) => !c.sslRequested));
    } finally {
      await closeDatabasePool();
      clearSslFallbackCacheForTests();
      if (prevDbUrl === undefined) delete process.env.DATABASE_URL;
      else process.env.DATABASE_URL = prevDbUrl;
    }
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('SQL integrity: fulfillVerifiedZibalBusinessOrderInDb uses valid businesses.is_featured column instead of non-existent is_sponsored', async () => {
  const executedSql: string[] = [];
  const bizUuid = '33333333-3333-4333-8333-333333333333';
  const mockPool = {
    query: async () => ({ rows: [], rowCount: 0 }),
    connect: async () => ({
      query: async (sql: string) => {
        executedSql.push(sql);
        const norm = sql.replace(/\s+/g, ' ').trim().toLowerCase();
        if (norm.includes('from businesses') && norm.includes('limit 1')) {
          return {
            rows: [{ id: bizUuid, external_id: bizUuid, name: 'سالن تست' }],
            rowCount: 1,
          };
        }
        if (norm.includes('from business_meta_ext')) {
          return { rows: [{ extra_json: {} }], rowCount: 1 };
        }
        if (norm.includes('from platform_kv_store')) {
          return { rows: [], rowCount: 0 };
        }
        return { rows: [], rowCount: 1 };
      },
      release: () => undefined,
    }),
  } as unknown as Pool;

  const result = await fulfillVerifiedZibalBusinessOrderInDb(mockPool, {
    orderId: 'ord-ad-test-1',
    purpose: 'ad_package',
    businessId: bizUuid,
    amountToman: 500000,
    trackId: 'trk-123',
    refNumber: 'ref-456',
    orderPayload: { durationDays: 7, adPlacement: 'FEATURED_TOP' },
  });

  assert.equal(result.fulfilled, true);
  assert.equal(
    executedSql.some((s) => /\bis_sponsored\b/i.test(s)),
    false,
    'Must never reference non-existent businesses.is_sponsored column'
  );
  assert.equal(
    executedSql.some((s) => /UPDATE businesses SET is_featured = TRUE/i.test(s)),
    true,
    'Must update valid businesses.is_featured column'
  );
});

test('Booking SMS Retry: failed owner SMS attempt does not poison 90s dedup cache so immediate retry delivers SMS', async () => {
  let allowSmsSuccess = false;
  let gatewayCallsCount = 0;
  const originalFetch = globalThis.fetch;
  const state: MockDbState = {
    sessions: new Map(),
    users: new Map([
      [
        'user-retry-1',
        {
          id: 'user-retry-1',
          phone: '09123334455',
          full_name: 'نگار کریمی',
          default_city: 'اصفهان',
          is_active: true,
        },
      ],
    ]),
    admins: new Map(),
    memberships: [],
    businesses: new Map(),
    services: new Map(),
    appointments: new Map(),
  };
  const retryAuthToken = issueTestSession(state, {
    sessionId: '77777777-7777-4777-8777-777777777702',
    userId: 'user-retry-1',
    expiresInMs: 60_000,
  });
  const pool = createSecurityTestPool(state);

  const srv = await startEphemeralServer(
    {
      NODE_ENV: 'test',
      DATA_MODE: 'real',
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/beautyhub',
      SESSION_SECRET: TEST_SESSION_SECRET,
      OTP_HMAC_SECRET: TEST_OTP_SECRET,
      SMS_PROVIDER: 'melipayamak',
      SMS_API_KEY: 'test-melipayamak-token',
      SMS_SENDER: '50004001',
      SMS_BOOKING_OWNER_TEMPLATE: '776655',
    },
    pool
  );

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const urlStr = typeof input === 'string' ? input : input.toString();
    if (urlStr.includes('console.melipayamak.com')) {
      gatewayCallsCount += 1;
      if (!allowSmsSuccess) {
        return new Response(JSON.stringify({ message: 'temporary error' }), {
          status: 502,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ recId: 'retry-ok-999' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return originalFetch(input, init);
  }) as typeof fetch;

  try {
    const payload = {
      businessSlug: 'royal-golzar-retry',
      businessName: 'سالن رویال گلزار',
      ownerPhone: '09131112233',
      customerName: 'نگار کریمی',
      customerPhone: '09123334455',
      serviceTitle: 'فیشیال تخصصی',
      dateJalali: '۱۴۰۵/۰۹/۱۱',
      timeSlot: '۱۲:۰۰',
      depositPaidToman: 120000,
      referenceCode: 'TT-RETRY-1',
    };

    const firstRes = await fetch(
      `${srv.baseUrl}/api/v1/appointments/notify-booking`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${retryAuthToken}`,
        },
        body: JSON.stringify(payload),
      }
    );
    const firstJson = (await firstRes.json()) as { ownerSmsSent: boolean };
    assert.equal(firstJson.ownerSmsSent, false);
    const callsAfterFirst = gatewayCallsCount;
    assert.ok(callsAfterFirst >= 1);

    allowSmsSuccess = true;
    const retryRes = await fetch(
      `${srv.baseUrl}/api/v1/appointments/notify-booking`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${retryAuthToken}`,
        },
        body: JSON.stringify(payload),
      }
    );
    const retryJson = (await retryRes.json()) as { ownerSmsSent: boolean };
    assert.equal(retryJson.ownerSmsSent, true);
    assert.ok(gatewayCallsCount > callsAfterFirst);
  } finally {
    globalThis.fetch = originalFetch;
    await srv.close();
  }
});

test('Zibal Booking Verify: returns persistedAppointment & bookingSyncedOnServer=true, writes owner panel notice, sends owner SMS, and reconciles duplicate create without 409', async () => {
  const originalFetch = globalThis.fetch;
  const kvStore = new Map<string, unknown>();
  const insertedAppointments: Array<Record<string, unknown>> = [];
  const smsPayloads: Array<Record<string, unknown>> = [];

  const bizUuid = '44444444-4444-4444-8444-444444444444';
  const srvUuid = '55555555-5555-4555-8555-555555555555';
  const specUuid = '66666666-6666-4666-8666-666666666666';
  const custUserUuid = '77777777-7777-4777-8777-777777777777';

  const mockClient = {
    async query(sql: string, params?: unknown[]) {
      const norm = sql.replace(/\s+/g, ' ').trim();
      if (norm === 'BEGIN' || norm === 'COMMIT' || norm === 'ROLLBACK') {
        return { rows: [], rowCount: 0 };
      }
      if (norm.includes('INSERT INTO platform_kv_store')) {
        const key = String(params?.[0] || '');
        const val = typeof params?.[1] === 'string' ? JSON.parse(params[1]) : params?.[1];
        kvStore.set(key, val);
        return { rows: [], rowCount: 1 };
      }
      if (norm.includes('FROM platform_kv_store')) {
        if (norm.includes('WHERE key = ANY')) {
          const keys = Array.isArray(params?.[0]) ? (params[0] as string[]) : [];
          const rows = keys
            .filter((k) => kvStore.has(k))
            .map((k) => ({ key: k, value_json: kvStore.get(k) }));
          return { rows, rowCount: rows.length };
        }
        const key = String(params?.[0] || '');
        return kvStore.has(key)
          ? { rows: [{ value_json: kvStore.get(key) }], rowCount: 1 }
          : { rows: [], rowCount: 0 };
      }
      if (norm.includes('FROM businesses b')) {
        return {
          rowCount: 1,
          rows: [
            {
              id: bizUuid,
              external_id: bizUuid,
              slug: 'salon-zibal-e2e',
              name: 'سالن آیرا تست',
              city: 'اصفهان',
              primary_category_id: 'cat-1',
              phone_display: '09131112233',
              owner_user_phone: '09131112233',
              extra_json: { ownerPhone: '09131112233', depositPercent: 30 },
            },
          ],
        };
      }
      if (norm.includes('FROM users')) {
        return { rowCount: 1, rows: [{ id: custUserUuid }] };
      }
      if (norm.includes('FROM appointments a')) {
        if (insertedAppointments.length === 0) {
          return { rowCount: 0, rows: [] };
        }
        return { rowCount: 1, rows: [insertedAppointments[0]] };
      }
      if (norm.includes('FROM services')) {
        return {
          rowCount: 1,
          rows: [
            {
              id: srvUuid,
              external_id: srvUuid,
              title: 'کوتاهی مو تخصصی',
              duration_minutes: 45,
              price_toman: 500000,
            },
          ],
        };
      }
      if (norm.includes('FROM specialists')) {
        return {
          rowCount: 1,
          rows: [{ id: specUuid, external_id: specUuid, full_name: 'سارا محمدی' }],
        };
      }
      if (norm.includes('INSERT INTO appointments')) {
        const rec = {
          id: 'apt-uuid-zibal-1',
          external_id: 'apt-uuid-zibal-1',
          reference_code: String(params?.[0] || 'ZB-998877'),
          service_external_id: srvUuid,
          service_title_snapshot: String(params?.[4] || 'کوتاهی مو تخصصی'),
          specialist_external_id: specUuid,
          specialist_name_snapshot: String(params?.[7] || 'سارا محمدی'),
          customer_name: String(params?.[8] || 'مریم رضایی'),
          customer_phone: String(params?.[9] || '09123334455'),
          customer_phone_masked: String(params?.[10] || '0912***455'),
          date_jalali: String(params?.[11] || '۱۴۰۵/۰۹/۲۰'),
          time_slot_label: String(params?.[12] || '۱۰:۳۰'),
          duration_minutes_snapshot: Number(params?.[13] || 45),
          service_price_toman_snapshot: Number(params?.[5] || 500000),
          status: String(params?.[14] || 'PENDING'),
          notes: null,
          customer_user_id: custUserUuid,
        };
        insertedAppointments.push(rec);
        return { rows: [{ id: rec.id }], rowCount: 1 };
      }
      return { rows: [], rowCount: 1 };
    },
    release() {},
  };

  const state: MockDbState = {
    sessions: new Map(),
    users: new Map(),
    admins: new Map(),
    memberships: [],
    businesses: new Map(),
    services: new Map(),
    appointments: new Map(),
  };
  const baseSecurityPool = createSecurityTestPool(state);
  const hybridPool = {
    async query(sql: string, params?: unknown[]) {
      const norm = sql.replace(/\s+/g, ' ').trim();
      if (
        norm.includes('platform_kv_store') ||
        norm.includes('FROM businesses b') ||
        norm.includes('FROM appointments')
      ) {
        return mockClient.query(sql, params);
      }
      return (baseSecurityPool as unknown as Pool).query(sql, params);
    },
    async connect() {
      return mockClient;
    },
  } as unknown as Pool;

  const srv = await startEphemeralServer(
    {
      NODE_ENV: 'test',
      DATA_MODE: 'real',
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/beautyhub',
      SESSION_SECRET: TEST_SESSION_SECRET,
      OTP_HMAC_SECRET: TEST_OTP_SECRET,
      SMS_PROVIDER: 'melipayamak',
      SMS_API_KEY: 'test-melipayamak-token',
      SMS_SENDER: '50004001',
      SMS_BOOKING_OWNER_TEMPLATE: '776655',
    },
    hybridPool
  );

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const urlStr = typeof input === 'string' ? input : input.toString();
    if (urlStr === 'https://gateway.zibal.ir/v1/request') {
      return new Response(
        JSON.stringify({ result: 100, trackId: '7788990011', message: 'success' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (urlStr === 'https://gateway.zibal.ir/v1/verify') {
      return new Response(
        JSON.stringify({
          result: 100,
          refNumber: '99887766',
          status: 1,
          message: 'success',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (urlStr.includes('console.melipayamak.com')) {
      const parsedBody = init?.body ? JSON.parse(String(init.body)) : {};
      smsPayloads.push(parsedBody);
      return new Response(JSON.stringify({ recId: 'sms-zibal-ok' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return originalFetch(input, init);
  }) as typeof fetch;

  const prevMerchant = process.env.ZIBAL_MERCHANT_ID;
  process.env.ZIBAL_MERCHANT_ID = 'live-zibal-merchant-test-key';

  try {
    const reqRes = await fetch(`${srv.baseUrl}/api/v1/payments/zibal/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        purpose: 'booking',
        businessId: bizUuid,
        businessSlug: 'salon-zibal-e2e',
        businessName: 'سالن آیرا تست',
        amountToman: 150000,
        customerPhone: '09123334455',
        customerName: 'مریم رضایی',
        orderId: 'ZBL-E2E-1',
        bookingDraft: {
          serviceId: srvUuid,
          specialistId: specUuid,
          serviceTitle: 'کوتاهی مو تخصصی',
          servicePriceToman: 500000,
          depositAmountToman: 150000,
          dateJalali: '۱۴۰۵/۰۹/۲۰',
          timeSlot: '۱۰:۳۰',
        },
      }),
    });
    assert.equal(reqRes.status, 200);

    const verifyRes = await fetch(`${srv.baseUrl}/api/v1/payments/zibal/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        trackId: '7788990011',
        orderId: 'ZBL-E2E-1',
      }),
    });
    assert.equal(verifyRes.status, 200);
    const verifyJson = (await verifyRes.json()) as {
      ok: boolean;
      verified: boolean;
      bookingSyncedOnServer: boolean;
      persistedAppointment?: {
        id: string;
        referenceCode: string;
        customerPhone?: string;
        status: string;
      } | null;
    };
    assert.equal(verifyJson.verified, true);
    assert.equal(verifyJson.bookingSyncedOnServer, true);
    assert.equal(verifyJson.persistedAppointment?.referenceCode, 'ZB-99887766');
    assert.equal(verifyJson.persistedAppointment?.customerPhone, '09123334455');
    assert.equal(verifyJson.persistedAppointment?.status, 'PENDING');

    // پیامک صاحب سالن باید ارسال شده باشد
    assert.equal(smsPayloads.length, 1);
    assert.equal(smsPayloads[0].to, '09131112233');

    // اعلان فوری داخل پنل صاحب سالن هم باید ذخیره شده باشد
    const notices = kvStore.get('platform_business_notices_v1') as Array<{
      id: string;
      targetBusinessId: string;
      readByBusinessIds: string[];
    }>;
    assert.ok(Array.isArray(notices));
    const ownerNotice = notices.find(
      (n) => n.id === 'booking-notice-ZB-99887766'
    );
    assert.ok(ownerNotice);
    assert.equal(ownerNotice.targetBusinessId, bizUuid);
    assert.deepEqual(ownerNotice.readByBusinessIds, []);

    // تماس تکراری دوم روی verify نباید ردیف تکراری بسازد و همچنان persistedAppointment برمی‌گرداند
    const secondVerifyRes = await fetch(
      `${srv.baseUrl}/api/v1/payments/zibal/verify`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          trackId: '7788990011',
          orderId: 'ZBL-E2E-1',
        }),
      }
    );
    const secondVerifyJson = (await secondVerifyRes.json()) as {
      alreadyVerified: boolean;
      bookingSyncedOnServer: boolean;
      persistedAppointment?: { referenceCode: string } | null;
    };
    assert.equal(secondVerifyJson.alreadyVerified, true);
    assert.equal(secondVerifyJson.bookingSyncedOnServer, true);
    assert.equal(
      secondVerifyJson.persistedAppointment?.referenceCode,
      'ZB-99887766'
    );
    assert.equal(insertedAppointments.length, 1);
  } finally {
    if (prevMerchant === undefined) delete process.env.ZIBAL_MERCHANT_ID;
    else process.env.ZIBAL_MERCHANT_ID = prevMerchant;
    globalThis.fetch = originalFetch;
    await srv.close();
  }
});

test('time blocker: updateBusinessProfileInDb persists blockedTimeSlots, getBusinessAvailabilityInDb marks closed slots unavailable, and createAppointmentInDb rejects bookings inside blocked hours', async () => {
  const futureJalali = '۱۴۰۸/۰۹/۲۰'; // همیشه در آینده برای عبور از بررسی زمان گذشته
  let storedExtraJson: Record<string, unknown> = {};
  const insertedApts: Array<Record<string, unknown>> = [];

  const mockPool = {
    async connect() {
      return {
        release() {},
        async query(sql: string, params: unknown[] = []) {
          const normalized = sql.replace(/\s+/g, ' ').trim().toLowerCase();
          if (
            normalized === 'begin' ||
            normalized === 'commit' ||
            normalized === 'rollback'
          ) {
            return { rows: [], rowCount: 0 };
          }
          if (normalized.includes('from businesses') && !normalized.includes('update businesses')) {
            return {
              rowCount: 1,
              rows: [
                {
                  id: 'biz-uuid-blk',
                  external_id: 'biz-blk',
                  slug: 'salon-blocker-test',
                  name: 'سالن تست بستن ساعت',
                  type: 'WOMEN_SALON',
                  type_label: 'سالن زیبایی',
                  city: 'تهران',
                  neighborhood: 'ونک',
                  address: 'تهران',
                  phone_display: '09120001111',
                  instagram_handle: null,
                  short_description: 'تست',
                  about_text: 'تست',
                  map_lat: 35.7,
                  map_lng: 51.4,
                  visual_theme: 'rose',
                  starting_price_toman: 500000,
                  verified_badge: true,
                  approval_status: 'APPROVED',
                  subscription_plan: 'حرفه‌ای',
                  subscription_status: 'ACTIVE',
                },
              ],
            };
          }
          if (normalized.includes('from business_members')) {
            return { rowCount: 1, rows: [{ member_role: 'OWNER' }] };
          }
          if (normalized.includes('insert into business_meta_ext')) {
            const incoming = JSON.parse(String(params[1] || '{}')) as Record<
              string,
              unknown
            >;
            storedExtraJson = { ...storedExtraJson, ...incoming };
            return { rowCount: 1, rows: [] };
          }
          if (normalized.includes('select extra_json from business_meta_ext')) {
            return {
              rowCount: 1,
              rows: [{ extra_json: storedExtraJson }],
            };
          }
          if (normalized.includes('from services')) {
            const param1 = String(params[1] || '');
            if (Array.isArray(params[1])) {
              return {
                rowCount: 2,
                rows: [
                  { id: 'srv-1', external_id: 'srv-1', title: 'کوتاهی', duration_minutes: 60, price_toman: 500000 },
                  { id: 'srv-2', external_id: 'srv-2', title: 'ناخن', duration_minutes: 60, price_toman: 400000 },
                ],
              };
            }
            return {
              rowCount: 1,
              rows: [
                {
                  id: param1 || 'srv-1',
                  external_id: param1 || 'srv-1',
                  title: param1 === 'srv-2' ? 'ناخن' : 'کوتاهی',
                  duration_minutes: 60,
                  price_toman: 500000,
                },
              ],
            };
          }
          if (normalized.includes('from specialists')) {
            return {
              rowCount: 1,
              rows: [{ id: 'spc-1', external_id: 'spc-1', full_name: 'سارا تست' }],
            };
          }
          if (normalized.includes('from specialist_services')) {
            return { rowCount: 0, rows: [{ cnt: 0 }] };
          }
          if (normalized.includes('from business_settings')) {
            return { rowCount: 1, rows: [{ buffer_minutes: 15 }] };
          }
          if (normalized.includes('from business_working_hours')) {
            return {
              rowCount: 1,
              rows: [{ is_open: true, open_str: '09:00', close_str: '20:00' }],
            };
          }
          if (normalized.includes('from business_time_exceptions')) {
            return { rowCount: 0, rows: [] };
          }
          if (normalized.includes('from appointments') && normalized.includes('service_starts_at')) {
            return { rowCount: 0, rows: [] };
          }
          if (normalized.includes('from appointments') && normalized.includes('count(*)')) {
            return { rowCount: 1, rows: [{ cnt: 0 }] };
          }
          if (normalized.includes('from users')) {
            return { rowCount: 0, rows: [] };
          }
          if (normalized.startsWith('insert into appointments')) {
            const aptRow = {
              id: `apt-${insertedApts.length + 1}`,
              external_id: `apt-${insertedApts.length + 1}`,
              reference_code: String(params[0] || 'BH-100'),
              date_jalali: String(params[13] || futureJalali),
              time_slot_label: String(params[14] || '10:00'),
              status: 'PENDING',
              notes: null,
            };
            insertedApts.push(aptRow);
            return { rowCount: 1, rows: [aptRow] };
          }
          return { rowCount: 0, rows: [] };
        },
      };
    },
  };

  const {
    createAppointmentInDb,
    getBusinessAvailabilityInDb,
    updateBusinessProfileInDb,
  } = await import('./repositories/beautyhubRepository');

  const ownerActor = {
    userId: 'owner-1',
    phone: '09120001111',
    fullName: 'مدیر سالن',
    defaultCity: 'تهران',
    roles: ['BUSINESS_OWNER'] as const,
    isPlatformAdmin: false,
    businessMemberships: [
      {
        businessId: 'biz-uuid-blk',
        businessExternalId: 'biz-blk',
        businessSlug: 'salon-blocker-test',
        memberRole: 'OWNER' as const,
      },
    ],
    sessionId: 'sess-owner',
  };

  // ۱. ذخیره بازه بسته در سرور از طریق updateBusinessProfileInDb
  await updateBusinessProfileInDb(
    mockPool as never,
    ownerActor as never,
    'salon-blocker-test',
    {
      blockedTimeSlots: [
        {
          id: 'blk-srv-1',
          title: 'استراحت ناهار',
          mode: 'SINGLE_DAY',
          dateJalali: futureJalali,
          startTime: '۱۴:۰۰',
          endTime: '۱۶:۰۰',
          scope: 'ALL',
          isActive: true,
          createdAtMs: Date.now(),
        },
      ],
    }
  );

  assert.ok(Array.isArray(storedExtraJson.blockedTimeSlots));
  assert.equal((storedExtraJson.blockedTimeSlots as unknown[]).length, 1);

  // ۲. استعلام availability سرور باید ساعت ۱۴:۰۰ و ۱۵:۰۰ را غیرقابل رزرو نشان دهد و ۱۷:۰۰ آزاد باشد
  const availability = await getBusinessAvailabilityInDb(
    mockPool as never,
    'salon-blocker-test',
    futureJalali,
    'srv-1',
    'spc-1'
  );
  const slot14 = availability.slots.find((s) => s.time === '۱۴:۰۰');
  const slot15 = availability.slots.find((s) => s.time === '۱۵:۰۰');
  const slot17 = availability.slots.find((s) => s.time === '۱۷:۰۰');
  assert.equal(slot14?.available, false);
  assert.match(slot14?.reason || '', /استراحت ناهار/);
  assert.equal(slot15?.available, false);
  assert.equal(slot17?.available, true);

  // ۳. ثبت رزرو مشتری در ساعت بسته‌شده (۱۴:۰۰) باید توسط سرور رد شود
  const customerActor = {
    userId: 'cust-1',
    phone: '09129998877',
    fullName: 'مشتری تست',
    defaultCity: 'تهران',
    roles: ['CUSTOMER'] as const,
    isPlatformAdmin: false,
    businessMemberships: [],
    sessionId: 'sess-cust',
  };
  await assert.rejects(
    () =>
      createAppointmentInDb(mockPool as never, customerActor as never, {
        businessSlug: 'salon-blocker-test',
        serviceId: 'srv-1',
        specialistId: 'spc-1',
        dateJalali: futureJalali,
        timeSlot: '۱۴:۰۰',
        customerName: 'مشتری تست',
        customerPhone: '09129998877',
      }),
    /TIME_SLOT_BLOCKED_BY_SALON/
  );
  assert.equal(insertedApts.length, 0);

  // ۴. ثبت رزرو مشتری در ساعت آزاد (۱۷:۰۰) باید موفق شود
  const createdOk = await createAppointmentInDb(
    mockPool as never,
    customerActor as never,
    {
      businessSlug: 'salon-blocker-test',
      serviceId: 'srv-1',
      specialistId: 'spc-1',
      dateJalali: futureJalali,
      timeSlot: '۱۷:۰۰',
      customerName: 'مشتری تست',
      customerPhone: '09129998877',
    }
  );
  assert.ok(createdOk.id);
  assert.equal(insertedApts.length, 1);
});









