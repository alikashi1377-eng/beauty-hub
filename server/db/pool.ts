import pg from 'pg';
import { loadServerEnv, ServerEnvConfig, SslMode } from '../config/env';

const { Pool } = pg;

export interface DatabaseHealthReport {
  mode: 'mock' | 'real';
  configured: boolean;
  connected: boolean;
  status:
    | 'not_configured'
    | 'skipped_in_mock_mode'
    | 'connected'
    | 'error';
  sslMode: SslMode;
  latencyMs: number | null;
  errorCode?: string;
  message: string;
}

const SAFE_PG_ERROR_CODES: Record<string, string> = {
  ECONNREFUSED: 'DB_CONNECTION_REFUSED',
  ENOTFOUND: 'DB_HOST_NOT_FOUND',
  ETIMEDOUT: 'DB_CONNECTION_TIMEOUT',
  ECONNRESET: 'DB_CONNECTION_RESET',
  EHOSTUNREACH: 'DB_HOST_UNREACHABLE',
  '28P01': 'DB_AUTHENTICATION_FAILED',
  '28000': 'DB_INVALID_AUTHORIZATION',
  '3D000': 'DB_CATALOG_NOT_FOUND',
  '53300': 'DB_TOO_MANY_CONNECTIONS',
  '57P03': 'DB_CANNOT_CONNECT_NOW',
  DEPTH_ZERO_SELF_SIGNED_CERT: 'DB_SSL_SELF_SIGNED_CERT',
  SELF_SIGNED_CERT_IN_CHAIN: 'DB_SSL_CERT_CHAIN_ERROR',
};

export function isSslUnsupportedByServerError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const msg =
    'message' in err && typeof (err as { message?: unknown }).message === 'string'
      ? (err as { message: string }).message
      : '';
  return /the server does not support ssl connections|server does not support ssl/i.test(
    msg
  );
}

function isTransientPoolConnectionResetError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code =
    'code' in err && typeof (err as { code?: unknown }).code === 'string'
      ? (err as { code: string }).code
      : '';
  return code === 'ECONNRESET' || code === '57P01';
}

/**
 * تبدیل خطای داخلی درایور دیتابیس به کد امن بدون افشای رمز عبور، میزبان، Connection String یا Stack Trace
 */
export function sanitizeDatabaseError(err: unknown): {
  errorCode: string;
  safeMessage: string;
} {
  if (isSslUnsupportedByServerError(err)) {
    return {
      errorCode: 'DB_SSL_NOT_SUPPORTED',
      safeMessage:
        'سرور دیتابیس PostgreSQL از اتصال رمزنگاری‌شده SSL پشتیبانی نمی‌کند. در محیط شبکه داخلی لیارا مقدار DATABASE_SSL=disable را تنظیم کنید.',
    };
  }

  if (err && typeof err === 'object') {
    const code =
      'code' in err && typeof (err as { code?: unknown }).code === 'string'
        ? (err as { code: string }).code
        : undefined;

    if (code && SAFE_PG_ERROR_CODES[code]) {
      return {
        errorCode: SAFE_PG_ERROR_CODES[code],
        safeMessage:
          'برقراری ارتباط با دیتابیس PostgreSQL با خطا مواجه شد. لطفاً وضعیت سرویس دیتابیس و متغیرهای محیطی سرور را بررسی کنید.',
      };
    }
  }

  return {
    errorCode: 'DB_CONNECTION_ERROR',
    safeMessage:
      'خطا در اتصال به دیتابیس PostgreSQL. جزئیات فنی در سمت سرور ثبت شده است.',
  };
}

function buildSslConfig(
  sslMode: SslMode
): false | { rejectUnauthorized: boolean } {
  if (sslMode === 'disable') return false;
  if (sslMode === 'require') return { rejectUnauthorized: true };
  return { rejectUnauthorized: false };
}

let activePool: pg.Pool | null = null;
let activePoolKey: string | null = null;
const sslFallbackDisabledUrls = new Set<string>();

export function resolveEffectivePoolSslMode(config: ServerEnvConfig): SslMode {
  if (
    config.databaseSslMode === 'no-verify' &&
    config.databaseUrl &&
    sslFallbackDisabledUrls.has(config.databaseUrl)
  ) {
    return 'disable';
  }
  return config.databaseSslMode;
}

export function getOrCreatePool(
  config: ServerEnvConfig = loadServerEnv()
): pg.Pool | null {
  // در حالت mock هیچ اتصالی به دیتابیس ایجاد نمی‌شود تا از هرگونه نوشتن یا اتصال ناخواسته جلوگیری شود
  if (config.dataMode === 'mock') {
    return null;
  }

  if (!config.databaseUrl || !config.isDatabaseUrlValid) {
    return null;
  }

  const effectiveSslMode = resolveEffectivePoolSslMode(config);
  const nextPoolKey = `${config.databaseUrl}::${effectiveSslMode}`;

  if (activePool && activePoolKey === nextPoolKey) {
    return activePool;
  }

  if (activePool) {
    void activePool.end().catch(() => {});
  }

  activePoolKey = nextPoolKey;
  activePool = new Pool({
    connectionString: config.databaseUrl,
    ssl: buildSslConfig(effectiveSslMode),
    max: config.poolMax,
    connectionTimeoutMillis: config.connectionTimeoutMs,
    idleTimeoutMillis: 30000,
    query_timeout: Math.max(config.connectionTimeoutMs, 15000),
  });

  // جلوگیری از کرش پروسه Node در صورت بروز خطای شبکه روی کلاینت‌های Idle در Pool
  activePool.on('error', () => {
    // جزئیات حساس لاگ نمی‌شود
  });

  return activePool;
}

export async function closeDatabasePool(): Promise<void> {
  if (activePool) {
    const poolToClose = activePool;
    activePool = null;
    activePoolKey = null;
    await poolToClose.end().catch(() => {});
  }
}

export function clearSslFallbackCacheForTests(): void {
  sslFallbackDisabledUrls.clear();
}

/**
 * بررسی سلامت اتصال دیتابیس با کوئری سبک و فقط‌خواندنی SELECT 1
 */
export async function checkDatabaseHealth(
  config: ServerEnvConfig = loadServerEnv()
): Promise<DatabaseHealthReport> {
  const configured = Boolean(config.databaseUrl);

  if (config.dataMode === 'mock') {
    return {
      mode: 'mock',
      configured,
      connected: false,
      status: configured ? 'skipped_in_mock_mode' : 'not_configured',
      sslMode: config.databaseSslMode,
      latencyMs: null,
      message: configured
        ? 'سرور در حالت دمو (mock) قرار دارد و اتصال به دیتابیس غیرفعال است.'
        : 'متغیر DATABASE_URL تنظیم نشده است؛ برنامه در حالت دمو (mock) اجرا می‌شود.',
    };
  }

  // حالت real فعال است اما DATABASE_URL وجود ندارد یا ساختار آن نامعتبر است
  if (!config.databaseUrl || !config.isDatabaseUrlValid) {
    return {
      mode: 'real',
      configured: false,
      connected: false,
      status: 'error',
      sslMode: config.databaseSslMode,
      latencyMs: null,
      errorCode: 'DATABASE_URL_MISSING_OR_INVALID',
      message:
        'حالت داده واقعی (real) فعال است اما متغیر DATABASE_URL تنظیم نشده یا ساختار معتبری ندارد.',
    };
  }

  const normalizedProcessUrl = process.env.DATABASE_URL?.trim() || null;
  const useSharedPool = config.databaseUrl === normalizedProcessUrl;

  const probeOnce = async (
    sslModeOverride?: SslMode
  ): Promise<{ latencyMs: number; sslMode: SslMode }> => {
    const effectiveConfig: ServerEnvConfig = sslModeOverride
      ? { ...config, databaseSslMode: sslModeOverride }
      : config;
    const effectiveSslMode = resolveEffectivePoolSslMode(effectiveConfig);
    const startMs = Date.now();
    let tempPool: pg.Pool | null = null;

    try {
      const pool = useSharedPool
        ? getOrCreatePool(effectiveConfig)
        : (tempPool = new Pool({
            connectionString: effectiveConfig.databaseUrl!,
            ssl: buildSslConfig(effectiveSslMode),
            max: 1,
            connectionTimeoutMillis: effectiveConfig.connectionTimeoutMs,
            query_timeout: effectiveConfig.connectionTimeoutMs,
          }));

      if (!pool) {
        throw new Error('POOL_NOT_INITIALIZED');
      }

      await pool.query('SELECT 1 AS ok');
      return {
        latencyMs: Date.now() - startMs,
        sslMode: effectiveSslMode,
      };
    } finally {
      if (tempPool) {
        await tempPool.end().catch(() => {});
      }
    }
  };

  try {
    const result = await probeOnce();
    return {
      mode: 'real',
      configured: true,
      connected: true,
      status: 'connected',
      sslMode: result.sslMode,
      latencyMs: result.latencyMs,
      message: 'اتصال به دیتابیس PostgreSQL برقرار است.',
    };
  } catch (err) {
    if (err instanceof Error && err.message === 'POOL_NOT_INITIALIZED') {
      return {
        mode: 'real',
        configured: false,
        connected: false,
        status: 'error',
        sslMode: config.databaseSslMode,
        latencyMs: null,
        errorCode: 'POOL_NOT_INITIALIZED',
        message: 'استخر اتصال دیتابیس مقداردهی نشده است.',
      };
    }

    // اگر حالت SSL روی no-verify (پیش‌فرض Production) بوده و سرور داخلی لیارا SSL را پشتیبانی نکند،
    // به صورت خودکار به اتصال غیررمزنگاری‌شده (disable) سوئیچ می‌کنیم (حالت strict یعنی require هرگز تنزل نمی‌یابد)
    if (
      config.databaseSslMode === 'no-verify' &&
      isSslUnsupportedByServerError(err)
    ) {
      sslFallbackDisabledUrls.add(config.databaseUrl);
      if (useSharedPool) {
        await closeDatabasePool();
      }
      try {
        const retryResult = await probeOnce('disable');
        return {
          mode: 'real',
          configured: true,
          connected: true,
          status: 'connected',
          sslMode: retryResult.sslMode,
          latencyMs: retryResult.latencyMs,
          message: 'اتصال به دیتابیس PostgreSQL برقرار است.',
        };
      } catch (retryErr) {
        const { errorCode, safeMessage } = sanitizeDatabaseError(retryErr);
        return {
          mode: 'real',
          configured: true,
          connected: false,
          status: 'error',
          sslMode: 'disable',
          latencyMs: null,
          errorCode,
          message: safeMessage,
        };
      }
    }

    // در صورت قطع موقت اتصال قدیمی در Pool (مانند ریست شدن کانتینر دیتابیس)، یک بار Pool بازسازی و تست می‌شود
    if (useSharedPool && isTransientPoolConnectionResetError(err)) {
      await closeDatabasePool();
      try {
        const retryResult = await probeOnce();
        return {
          mode: 'real',
          configured: true,
          connected: true,
          status: 'connected',
          sslMode: retryResult.sslMode,
          latencyMs: retryResult.latencyMs,
          message: 'اتصال به دیتابیس PostgreSQL برقرار است.',
        };
      } catch (retryErr) {
        const { errorCode, safeMessage } = sanitizeDatabaseError(retryErr);
        return {
          mode: 'real',
          configured: true,
          connected: false,
          status: 'error',
          sslMode: resolveEffectivePoolSslMode(config),
          latencyMs: null,
          errorCode,
          message: safeMessage,
        };
      }
    }

    const { errorCode, safeMessage } = sanitizeDatabaseError(err);
    return {
      mode: 'real',
      configured: true,
      connected: false,
      status: 'error',
      sslMode: resolveEffectivePoolSslMode(config),
      latencyMs: null,
      errorCode,
      message: safeMessage,
    };
  }
}
