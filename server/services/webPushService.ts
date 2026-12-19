import { createRequire } from 'node:module';
import type { Pool } from 'pg';
import type webPushType from 'web-push';

const require = createRequire(import.meta.url);
const webpush = require('web-push') as typeof webPushType;

const VAPID_KEYS_KV_KEY = 'admin_web_push_vapid_keys';
const ADMIN_PUSH_SUBSCRIPTIONS_KV_KEY = 'admin_web_push_subscriptions';

export interface AdminPushSubscriptionRecord {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  userId?: string;
  userAgent?: string;
  createdAtIso: string;
  updatedAtIso: string;
}

interface StoredVapidKeys {
  publicKey: string;
  privateKey: string;
}

async function ensureKvStoreTable(pool: Pool): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS platform_kv_store (
      key TEXT PRIMARY KEY,
      value_json JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
}

let cachedVapidKeys: StoredVapidKeys | null = null;

export async function ensureAdminVapidKeys(
  pool: Pool
): Promise<StoredVapidKeys> {
  const envPublic = String(process.env.VAPID_PUBLIC_KEY || '').trim();
  const envPrivate = String(process.env.VAPID_PRIVATE_KEY || '').trim();
  if (envPublic && envPrivate) {
    cachedVapidKeys = { publicKey: envPublic, privateKey: envPrivate };
    return cachedVapidKeys;
  }

  if (cachedVapidKeys) {
    return cachedVapidKeys;
  }

  await ensureKvStoreTable(pool);
  const existingRes = await pool.query(
    `SELECT value_json FROM platform_kv_store WHERE key = $1 LIMIT 1`,
    [VAPID_KEYS_KV_KEY]
  );
  const rowVal = existingRes.rows?.[0]?.value_json as
    | Partial<StoredVapidKeys>
    | undefined;
  if (
    rowVal &&
    typeof rowVal.publicKey === 'string' &&
    rowVal.publicKey.trim() &&
    typeof rowVal.privateKey === 'string' &&
    rowVal.privateKey.trim()
  ) {
    cachedVapidKeys = {
      publicKey: rowVal.publicKey.trim(),
      privateKey: rowVal.privateKey.trim(),
    };
    return cachedVapidKeys;
  }

  const generated = webpush.generateVAPIDKeys();
  const fresh: StoredVapidKeys = {
    publicKey: generated.publicKey,
    privateKey: generated.privateKey,
  };
  await pool.query(
    `
    INSERT INTO platform_kv_store (key, value_json, updated_at)
    VALUES ($1, $2::jsonb, NOW())
    ON CONFLICT (key) DO UPDATE
    SET value_json = COALESCE(platform_kv_store.value_json, EXCLUDED.value_json),
        updated_at = NOW()
    `,
    [VAPID_KEYS_KV_KEY, JSON.stringify(fresh)]
  );
  cachedVapidKeys = fresh;
  return fresh;
}

export async function getAdminWebPushPublicKey(pool: Pool): Promise<string> {
  const keys = await ensureAdminVapidKeys(pool);
  return keys.publicKey;
}

export async function listAdminPushSubscriptions(
  pool: Pool
): Promise<AdminPushSubscriptionRecord[]> {
  await ensureKvStoreTable(pool);
  const res = await pool.query(
    `SELECT value_json FROM platform_kv_store WHERE key = $1 LIMIT 1`,
    [ADMIN_PUSH_SUBSCRIPTIONS_KV_KEY]
  );
  const raw = res.rows?.[0]?.value_json;
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (item): item is AdminPushSubscriptionRecord =>
      Boolean(item) &&
      typeof item === 'object' &&
      typeof item.endpoint === 'string' &&
      Boolean(item.endpoint.trim()) &&
      Boolean(item.keys) &&
      typeof item.keys.p256dh === 'string' &&
      typeof item.keys.auth === 'string'
  );
}

async function saveAdminPushSubscriptions(
  pool: Pool,
  list: AdminPushSubscriptionRecord[]
): Promise<void> {
  await ensureKvStoreTable(pool);
  await pool.query(
    `
    INSERT INTO platform_kv_store (key, value_json, updated_at)
    VALUES ($1, $2::jsonb, NOW())
    ON CONFLICT (key) DO UPDATE SET value_json = EXCLUDED.value_json, updated_at = NOW()
    `,
    [ADMIN_PUSH_SUBSCRIPTIONS_KV_KEY, JSON.stringify(list.slice(0, 30))]
  );
}

export async function upsertAdminPushSubscription(
  pool: Pool,
  input: {
    endpoint: string;
    keys: { p256dh: string; auth: string };
    userId?: string;
    userAgent?: string;
  }
): Promise<{ count: number }> {
  const endpoint = String(input.endpoint || '').trim();
  const p256dh = String(input.keys?.p256dh || '').trim();
  const auth = String(input.keys?.auth || '').trim();
  if (!endpoint || !p256dh || !auth) {
    throw new Error('INVALID_PUSH_SUBSCRIPTION');
  }

  const nowIso = new Date().toISOString();
  const existing = await listAdminPushSubscriptions(pool);
  const prev = existing.find((item) => item.endpoint === endpoint);
  const record: AdminPushSubscriptionRecord = {
    endpoint,
    keys: { p256dh, auth },
    userId: input.userId || prev?.userId,
    userAgent: input.userAgent || prev?.userAgent,
    createdAtIso: prev?.createdAtIso || nowIso,
    updatedAtIso: nowIso,
  };
  const next = [record, ...existing.filter((item) => item.endpoint !== endpoint)];
  await saveAdminPushSubscriptions(pool, next);
  return { count: next.length };
}

export async function removeAdminPushSubscription(
  pool: Pool,
  endpoint?: string
): Promise<{ count: number }> {
  const cleanEndpoint = String(endpoint || '').trim();
  const existing = await listAdminPushSubscriptions(pool);
  const next = cleanEndpoint
    ? existing.filter((item) => item.endpoint !== cleanEndpoint)
    : [];
  await saveAdminPushSubscriptions(pool, next);
  return { count: next.length };
}

export async function sendAdminWebPushNotification(
  pool: Pool,
  payload: {
    title: string;
    body: string;
    url?: string;
    tag?: string;
  }
): Promise<{ sent: number; failed: number; total: number }> {
  try {
    const subscriptions = await listAdminPushSubscriptions(pool);
    if (subscriptions.length === 0) {
      return { sent: 0, failed: 0, total: 0 };
    }

    const vapid = await ensureAdminVapidKeys(pool);
    const subject =
      String(process.env.VAPID_SUBJECT || '').trim() ||
      'mailto:admin@timeto24.ir';
    webpush.setVapidDetails(subject, vapid.publicKey, vapid.privateKey);

    const bodyJson = JSON.stringify({
      title: payload.title,
      body: payload.body,
      url: payload.url || '/admin',
      tag: payload.tag || 'timeto-admin-alert',
    });

    let sent = 0;
    let failed = 0;
    const expiredEndpoints = new Set<string>();

    await Promise.all(
      subscriptions.map(async (sub) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: sub.keys,
            },
            bodyJson,
            {
              TTL: 60 * 60 * 12,
              urgency: 'high',
            }
          );
          sent += 1;
        } catch (err: unknown) {
          failed += 1;
          const statusCode =
            typeof err === 'object' && err !== null && 'statusCode' in err
              ? Number((err as { statusCode?: unknown }).statusCode)
              : 0;
          if (statusCode === 404 || statusCode === 410) {
            expiredEndpoints.add(sub.endpoint);
          }
        }
      })
    );

    if (expiredEndpoints.size > 0) {
      const remaining = subscriptions.filter(
        (sub) => !expiredEndpoints.has(sub.endpoint)
      );
      await saveAdminPushSubscriptions(pool, remaining);
    }

    return { sent, failed, total: subscriptions.length };
  } catch (err) {
    console.warn(
      '[webPushService] sendAdminWebPushNotification failed:',
      err instanceof Error ? err.message : err
    );
    return { sent: 0, failed: 0, total: 0 };
  }
}
