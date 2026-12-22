import zlib from 'node:zlib';
import express, { Express, Request, Response, NextFunction } from 'express';
import {
  clearSessionCookie,
  extractSessionTokenFromRequest,
  resolveAuthenticatedSessionFromDb,
  verifySignedSessionToken,
} from './auth/session';
import {
  assertProductionSecurityEnv,
  loadServerEnv,
  resolveSessionSecret,
  ServerEnvConfig,
} from './config/env';
import { checkDatabaseHealth, getOrCreatePool } from './db/pool';
import { createApiV1Router } from './routes/apiV1';
import {
  getEffectiveSmsPatternStateMap,
  hydrateRuntimeSmsPatterns,
  maskApiKeyForDisplay,
  resolveEffectiveSmsConfig,
  sendOtpSmsViaGateway,
  sendPatternSmsViaGateway,
  setRuntimeSmsOverride,
  setRuntimeSmsPatterns,
  SmsProviderType,
} from './services/smsGateway';
import {
  SMS_PATTERN_MAP,
  type SmsPatternKey,
  normalizeSmsBodyId,
  renderSmsPatternPreview,
  sanitizeSmsPatternOverrideMap,
} from '../src/utils/smsPatterns';

const SMS_PATTERNS_KV_KEY = 'platform_sms_patterns_v1';

export function createApiApp(
  customEnv?: ServerEnvConfig,
  customPool?: import('pg').Pool
): Express {
  const initialConfig = customEnv ?? loadServerEnv();
  assertProductionSecurityEnv(initialConfig);

  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  /** هدرهای امنیتی استاندارد و سیاست سخت‌گیرانه CORS برای درخواست‌های API */
  app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    res.setHeader(
      'Permissions-Policy',
      'camera=(), microphone=(), geolocation=(self)'
    );

    const isProd = initialConfig.nodeEnv === 'production';
    const isHttps =
      isProd ||
      req.secure ||
      String(req.headers['x-forwarded-proto'] || '').includes('https');
    if (isHttps) {
      res.setHeader(
        'Strict-Transport-Security',
        'max-age=31536000; includeSubDomains'
      );
    }
    if (isProd) {
      res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    }

    const cspDirectives = [
      "default-src 'self'",
      "base-uri 'self'",
      "object-src 'none'",
      isProd
        ? "script-src 'self' 'unsafe-inline'"
        : "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https:",
      "font-src 'self' data: https:",
      "connect-src 'self' https: wss: ws:",
      "media-src 'self' data: blob: https:",
      "frame-src 'self' https://www.aparat.com https://*.aparat.com https://*.arvanvod.ir https://gateway.zibal.ir https://*.zibal.ir https://trustseal.enamad.ir",
      "form-action 'self' https://gateway.zibal.ir https://*.zibal.ir",
    ];
    if (isProd) {
      cspDirectives.push("frame-ancestors 'self'");
    }
    res.setHeader('Content-Security-Policy', cspDirectives.join('; '));

    const origin = req.headers.origin;
    if (origin) {
      const host = req.headers.host || '';
      try {
        const originUrl = new URL(origin);
        if (originUrl.host === host) {
          res.setHeader('Access-Control-Allow-Origin', origin);
          res.setHeader('Access-Control-Allow-Credentials', 'true');
          res.setHeader('Vary', 'Origin');
        }
      } catch {
        // نادیده گرفتن Origin نامعتبر بدون باز کردن دسترسی Cross-Origin
      }
    }

    next();
  });

  /** فشرده‌سازی خودکار Brotli / Gzip پیش از تمامی مسیرهای API و صفحات HTML */
  const COMPRESSIBLE_CONTENT_TYPE_RE =
    /^(text\/|application\/(javascript|json|manifest\+json|xml|xhtml\+xml)|image\/svg\+xml)/i;

  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      next();
      return;
    }
    const acceptEncoding = String(req.headers['accept-encoding'] || '');
    const supportsBrotli = /\bbr\b/i.test(acceptEncoding);
    const supportsGzip = /\bgzip\b/i.test(acceptEncoding);
    if (!supportsBrotli && !supportsGzip) {
      next();
      return;
    }

    const origSend = res.send.bind(res);
    res.send = ((body?: unknown) => {
      if (res.headersSent || res.getHeader('Content-Encoding')) {
        return origSend(body);
      }
      const contentType = String(res.getHeader('Content-Type') || '');
      if (contentType && !COMPRESSIBLE_CONTENT_TYPE_RE.test(contentType)) {
        return origSend(body);
      }
      const rawBuffer = Buffer.isBuffer(body)
        ? body
        : typeof body === 'string'
          ? Buffer.from(body, 'utf8')
          : null;
      if (!rawBuffer || rawBuffer.byteLength < 150) {
        return origSend(body);
      }
      try {
        if (supportsBrotli) {
          const compressed = zlib.brotliCompressSync(rawBuffer, {
            params: {
              [zlib.constants.BROTLI_PARAM_QUALITY]: 4,
            },
          });
          res.setHeader('Content-Encoding', 'br');
          res.setHeader('Vary', 'Accept-Encoding');
          res.setHeader('Content-Length', String(compressed.byteLength));
          return origSend(compressed);
        }
        const compressed = zlib.gzipSync(rawBuffer, {
          level: zlib.constants.Z_BEST_SPEED,
        });
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Vary', 'Accept-Encoding');
        res.setHeader('Content-Length', String(compressed.byteLength));
        return origSend(compressed);
      } catch {
        return origSend(body);
      }
    }) as typeof res.send;

    next();
  });

  app.use(express.json({ limit: '25mb' }));

  /** فایل استاندارد کشف منابع ایجنتیک (Agentic Resource Discovery — /.well-known/ard.json) */
  app.get('/.well-known/ard.json', (req: Request, res: Response) => {
    const proto =
      String(req.headers['x-forwarded-proto'] || req.protocol || 'https')
        .split(',')[0]
        .trim() || 'https';
    const host =
      String(req.headers['x-forwarded-host'] || req.headers.host || 'timeto24.ir')
        .split(',')[0]
        .trim() || 'timeto24.ir';
    const baseUrl = host.includes('timeto24.ir')
      ? 'https://timeto24.ir'
      : `${proto}://${host}`;

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.status(200).json({
      schema_version: '1.0',
      name: 'تایم تو (Timeto)',
      description:
        'پلتفرم رزرو آنلاین نوبت و مدیریت هوشمند سالن‌های زیبایی، مراکز لیزر، آرایشگاه‌های مردانه و متخصصان مستقل در ایران.',
      url: baseUrl,
      language: 'fa-IR',
      sitemap: `${baseUrl}/sitemap.xml`,
      resources: [
        {
          id: 'home',
          title: 'صفحه اصلی تایم تو',
          url: `${baseUrl}/`,
          type: 'text/html',
          description:
            'معرفی پلتفرم رزرو آنلاین نوبت تایم تو، تعرفه پلن‌ها و سوالات متداول.',
        },
        {
          id: 'discover',
          title: 'جست‌وجو و رزرو آنلاین سالن‌ها و متخصصان',
          url: `${baseUrl}/me`,
          type: 'text/html',
          description:
            'مشاهده و مقایسه سالن‌های زیبایی، آرایشگاه‌های مردانه، ناخن‌کارها و مراکز پوست و لیزر با رزرو آنلاین.',
        },
        {
          id: 'blog',
          title: 'وبلاگ و مجله زیبایی تایم تو',
          url: `${baseUrl}/blog`,
          type: 'text/html',
          description:
            'مقالات آموزشی مدیریت سالن، افزایش رزرو آنلاین و راهنمای خدمات زیبایی.',
        },
        {
          id: 'guides',
          title: 'راهنمای هزینه خدمات زیبایی',
          url: `${baseUrl}/guides`,
          type: 'text/html',
          description:
            'برآورد شفاف هزینه خدمات زیبایی، مو، ناخن، پوست و لیزر.',
        },
        {
          id: 'pricing',
          title: 'تعرفه و ثبت‌نام کسب‌وکارها',
          url: `${baseUrl}/pricing`,
          type: 'text/html',
          description:
            'پلن‌های اشتراک تایم تو با ۱۰ نوبت رایگان شروع و کارمزد صفر.',
        },
        {
          id: 'help',
          title: 'پشتیبانی و راهنما',
          url: `${baseUrl}/help`,
          type: 'text/html',
          description:
            'مرکز راهنما، سوالات متداول و پشتیبانی ۲۴ ساعته تایم تو.',
        },
        {
          id: 'about',
          title: 'درباره تایم تو',
          url: `${baseUrl}/about`,
          type: 'text/html',
          description: 'آشنایی با ماموریت و خدمات سامانه نوبت‌دهی آنلاین تایم تو.',
        },
      ],
      endpoints: {
        health: `${baseUrl}/api/v1/health`,
        bootstrap: `${baseUrl}/api/v1/bootstrap`,
        sitemap: `${baseUrl}/sitemap.xml`,
      },
      contact: {
        website: `${baseUrl}/help`,
        instagram: 'https://www.instagram.com/timeto24_app',
      },
    });
  });

  /**
   * اندپوینت بررسی سلامت سرویس و وضعیت اتصال دیتابیس
   * GET /api/v1/health
   * هیچ داده حساس، رمز عبور، Connection String یا Stack Trace در این خروجی قرار نمی‌گیرد.
   */
  app.get('/api/v1/health', async (_req: Request, res: Response) => {
    const config = customEnv ?? loadServerEnv();
    const dbHealth = await checkDatabaseHealth(config);

    const isHealthy =
      config.dataMode === 'mock' ||
      (config.dataMode === 'real' && dbHealth.connected);

    const statusCode = isHealthy ? 200 : 503;

    const effectiveSms = customEnv
      ? config.sms
      : resolveEffectiveSmsConfig(config.sms);

    const smsConfigured =
      config.nodeEnv === 'production'
        ? effectiveSms.provider !== 'disabled' &&
          effectiveSms.provider !== 'console' &&
          Boolean(effectiveSms.apiKey)
        : effectiveSms.provider !== 'disabled';

    res.status(statusCode).json({
      ok: isHealthy,
      service: 'beautyhub-api',
      status: isHealthy ? 'ok' : 'degraded',
      mode: config.dataMode,
      database: {
        configured: dbHealth.configured,
        connected: dbHealth.connected,
        status: dbHealth.status,
        sslMode: dbHealth.sslMode,
        latencyMs: dbHealth.latencyMs,
        ...(dbHealth.errorCode ? { errorCode: dbHealth.errorCode } : {}),
        message: dbHealth.message,
      },
      smsGateway: {
        provider: effectiveSms.provider,
        configured: smsConfigured,
      },
      paymentGateway: {
        provider: config.paymentGatewayProvider,
        onlinePaymentRequiredForBooking: false,
      },
      timestamp: new Date().toISOString(),
    });
  });

  /**
   * بررسی دسترسی مدیر کل برای تنظیمات پیامک در حالت Real
   * تمامی مسیرهای /api/v1/sms-gateway/* صرفاً برای مدیر کل احراز هویت‌شده با کد پیامکی (PLATFORM_ADMIN) مجاز هستند.
   */
  const ensureSmsAdminAccess = async (
    req: Request,
    res: Response
  ): Promise<boolean> => {
    const config = customEnv ?? loadServerEnv();
    if (config.dataMode === 'mock') {
      return true;
    }

    const rawToken = extractSessionTokenFromRequest(req);
    if (!rawToken) {
      res.status(401).json({
        ok: false,
        errorCode: 'AUTHENTICATION_REQUIRED',
        message: 'برای دسترسی به تنظیمات پیامک، ابتدا با کد پیامکی وارد حساب مدیر کل شوید.',
      });
      return false;
    }

    let sessionSecret: string;
    try {
      sessionSecret =
        config.sessionSecret ?? resolveSessionSecret(process.env);
    } catch {
      res.status(500).json({
        ok: false,
        errorCode: 'SESSION_SECRET_NOT_CONFIGURED',
        message: 'کلید SESSION_SECRET تنظیم نشده است.',
      });
      return false;
    }

    const verifiedToken = verifySignedSessionToken(rawToken, sessionSecret);
    if (!verifiedToken) {
      res.status(401).json({
        ok: false,
        errorCode: 'INVALID_SESSION',
        message: 'نشست کاربری معتبر نیست. لطفاً مجدداً با کد پیامکی وارد شوید.',
      });
      return false;
    }

    const pool = customPool ?? getOrCreatePool(config);
    if (!pool) {
      res.status(503).json({
        ok: false,
        errorCode: 'REAL_MODE_DATABASE_UNAVAILABLE',
        message: 'اتصال به دیتابیس برقرار نیست.',
      });
      return false;
    }

    const lookup = await resolveAuthenticatedSessionFromDb(
      pool,
      verifiedToken.sessionId,
      verifiedToken.tokenHash
    );
    if (lookup.status !== 'ACTIVE' || !lookup.user.isPlatformAdmin) {
      res.status(403).json({
        ok: false,
        errorCode: 'ADMIN_ACCESS_DENIED',
        message: 'فقط مدیر کل پلتفرم مجاز به مشاهده و تغییر تنظیمات پیامک است.',
      });
      return false;
    }

    return true;
  };

  const syncSmsPatternsFromDb = async (config: ServerEnvConfig) => {
    if (config.dataMode !== 'real' || config.nodeEnv === 'test') return;
    const pool = customPool ?? getOrCreatePool(config);
    if (!pool) return;
    try {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS platform_kv_store (
          key TEXT PRIMARY KEY,
          value_json JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
      const res = await pool.query(
        `SELECT value_json FROM platform_kv_store WHERE key = $1 LIMIT 1`,
        [SMS_PATTERNS_KV_KEY]
      );
      if (res.rows[0]?.value_json) {
        hydrateRuntimeSmsPatterns(
          sanitizeSmsPatternOverrideMap(res.rows[0].value_json)
        );
      }
    } catch {
      // ignore DB hydration errors in fallback environments
    }
  };

  const persistSmsPatternsToDb = async (
    config: ServerEnvConfig,
    patterns: ReturnType<typeof sanitizeSmsPatternOverrideMap>
  ) => {
    if (config.dataMode !== 'real' || config.nodeEnv === 'test') return;
    const pool = customPool ?? getOrCreatePool(config);
    if (!pool) return;
    try {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS platform_kv_store (
          key TEXT PRIMARY KEY,
          value_json JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
      await pool.query(
        `
        INSERT INTO platform_kv_store (key, value_json, updated_at)
        VALUES ($1, $2::jsonb, NOW())
        ON CONFLICT (key) DO UPDATE SET value_json = EXCLUDED.value_json, updated_at = NOW()
        `,
        [SMS_PATTERNS_KV_KEY, JSON.stringify(patterns)]
      );
    } catch {
      // ignore persistence error in minimal environments
    }
  };

  /**
   * دریافت وضعیت فعلی درگاه پیامکی و تمام پترن‌های تاییدشده (ملی‌پیامک و سایر درگاه‌ها)
   * GET /api/v1/sms-gateway/status
   */
  app.get('/api/v1/sms-gateway/status', async (req: Request, res: Response) => {
    const allowed = await ensureSmsAdminAccess(req, res);
    if (!allowed) return;

    const config = customEnv ?? loadServerEnv();
    await syncSmsPatternsFromDb(config);
    const effective = resolveEffectiveSmsConfig(config.sms);
    const patternStates = getEffectiveSmsPatternStateMap(
      effective,
      config.nodeEnv
    );
    const isReady =
      effective.provider === 'melipayamak'
        ? Boolean(effective.apiKey && (patternStates.otp.bodyId || effective.template))
        : effective.provider !== 'disabled';

    res.status(200).json({
      ok: true,
      provider: effective.provider,
      configured: isReady,
      maskedApiKey: maskApiKeyForDisplay(effective.apiKey),
      template: patternStates.otp.bodyId || effective.template || '',
      bookingOwnerTemplate:
        patternStates.bookingOwner.bodyId ||
        effective.bookingOwnerTemplate ||
        '',
      bookingCustomerTemplate:
        patternStates.bookingCustomer.bodyId ||
        effective.bookingCustomerTemplate ||
        '',
      bookingCancelTemplate:
        patternStates.bookingCancel.bodyId ||
        effective.bookingCancelTemplate ||
        '',
      reminderTemplate:
        patternStates.reminder.bodyId || effective.reminderTemplate || '',
      patterns: patternStates,
      sender: effective.sender ?? '',
      apiUrl: effective.apiUrl ?? '',
    });
  });

  /**
   * ذخیره و فعال‌سازی آنی تنظیمات ملی‌پیامک بدون نیاز به ری‌استارت سرور
   * POST /api/v1/sms-gateway/configure
   */
  app.post(
    '/api/v1/sms-gateway/configure',
    async (req: Request, res: Response) => {
      const allowed = await ensureSmsAdminAccess(req, res);
      if (!allowed) return;

      const providerRaw = String(
        req.body?.provider ?? 'melipayamak'
      ).toLowerCase() as SmsProviderType;
      const apiKeyRaw = String(req.body?.apiKey ?? '').trim();
      const templateRaw = String(req.body?.template ?? '').trim();
      const bookingOwnerTemplateRaw =
        req.body?.bookingOwnerTemplate !== undefined
          ? String(req.body.bookingOwnerTemplate).trim()
          : undefined;
      const bookingCustomerTemplateRaw =
        req.body?.bookingCustomerTemplate !== undefined
          ? String(req.body.bookingCustomerTemplate).trim()
          : undefined;
      const bookingCancelTemplateRaw =
        req.body?.bookingCancelTemplate !== undefined
          ? String(req.body.bookingCancelTemplate).trim()
          : undefined;
      const reminderTemplateRaw =
        req.body?.reminderTemplate !== undefined
          ? String(req.body.reminderTemplate).trim()
          : undefined;
      const senderRaw = String(req.body?.sender ?? '').trim();

      const config = customEnv ?? loadServerEnv();
      const currentEffective = resolveEffectiveSmsConfig(config.sms);

      const finalApiKey =
        (apiKeyRaw === '__KEEP_EXISTING__' || !apiKeyRaw) &&
        currentEffective.apiKey
          ? currentEffective.apiKey
          : apiKeyRaw;

      const finalTemplate = templateRaw || currentEffective.template || '';
      const finalBookingOwnerTemplate =
        bookingOwnerTemplateRaw !== undefined
          ? bookingOwnerTemplateRaw || null
          : currentEffective.bookingOwnerTemplate ?? null;
      const finalBookingCustomerTemplate =
        bookingCustomerTemplateRaw !== undefined
          ? bookingCustomerTemplateRaw || null
          : currentEffective.bookingCustomerTemplate ?? null;
      const finalBookingCancelTemplate =
        bookingCancelTemplateRaw !== undefined
          ? bookingCancelTemplateRaw || null
          : currentEffective.bookingCancelTemplate ?? null;
      const finalReminderTemplate =
        reminderTemplateRaw !== undefined
          ? reminderTemplateRaw || null
          : currentEffective.reminderTemplate ?? null;

      if (providerRaw === 'melipayamak' && (!finalApiKey || !finalTemplate)) {
        res.status(400).json({
          ok: false,
          errorCode: 'MISSING_MELIPAYAMAK_CREDENTIALS',
          message:
            'لطفاً هم «کلید وب‌سرویس (API Key)» و هم «کد الگوی تاییدشده (bodyId)» ملی‌پیامک را وارد کنید.',
        });
        return;
      }

      const incomingPatterns = sanitizeSmsPatternOverrideMap(req.body?.patterns);
      const updated = setRuntimeSmsOverride({
        provider: providerRaw,
        apiKey: finalApiKey,
        template: finalTemplate,
        bookingOwnerTemplate: finalBookingOwnerTemplate,
        bookingCustomerTemplate: finalBookingCustomerTemplate,
        bookingCancelTemplate: finalBookingCancelTemplate,
        reminderTemplate: finalReminderTemplate,
        patterns: incomingPatterns,
        sender: senderRaw || currentEffective.sender || null,
      });

      if (updated?.patterns) {
        await persistSmsPatternsToDb(config, updated.patterns);
      }
      const nextEffective = resolveEffectiveSmsConfig(config.sms);
      const patternStates = getEffectiveSmsPatternStateMap(
        nextEffective,
        config.nodeEnv
      );

      res.status(200).json({
        ok: true,
        provider: updated?.provider ?? providerRaw,
        configured: Boolean(updated?.apiKey && updated?.template),
        maskedApiKey: maskApiKeyForDisplay(updated?.apiKey ?? null),
        template: patternStates.otp.bodyId || updated?.template || '',
        bookingOwnerTemplate:
          patternStates.bookingOwner.bodyId ||
          updated?.bookingOwnerTemplate ||
          '',
        bookingCustomerTemplate:
          patternStates.bookingCustomer.bodyId ||
          updated?.bookingCustomerTemplate ||
          '',
        bookingCancelTemplate:
          patternStates.bookingCancel.bodyId ||
          updated?.bookingCancelTemplate ||
          '',
        reminderTemplate:
          patternStates.reminder.bodyId || updated?.reminderTemplate || '',
        patterns: patternStates,
        sender: updated?.sender ?? '',
        message:
          'تنظیمات درگاه ملی‌پیامک و پترن‌ها با موفقیت ذخیره و به صورت آنی فعال شد.',
      });
    }
  );

  /**
   * ارسال پیامک تست زنده از طریق درگاه ملی‌پیامک برای اطمینان از صحت اتصال
   * POST /api/v1/sms-gateway/test-send
   */
  app.post(
    '/api/v1/sms-gateway/test-send',
    async (req: Request, res: Response) => {
      const allowed = await ensureSmsAdminAccess(req, res);
      if (!allowed) return;

      const phone = String(req.body?.phone ?? '').trim();
      if (!/^09\d{9}$/.test(phone)) {
        res.status(400).json({
          ok: false,
          errorCode: 'INVALID_IRAN_MOBILE_PHONE',
          message:
            'لطفاً یک شماره موبایل معتبر ۱۱ رقمی (مثلاً 09138201042) برای دریافت پیامک تست وارد کنید.',
        });
        return;
      }

      const config = customEnv ?? loadServerEnv();
      const effectiveSms = resolveEffectiveSmsConfig(config.sms);
      const testOtpCode = String(Math.floor(100000 + Math.random() * 900000));

      const delivery = await sendOtpSmsViaGateway(
        phone,
        testOtpCode,
        effectiveSms,
        effectiveSms.provider === 'melipayamak' ? 'production' : config.nodeEnv
      );

      if (!delivery.sent) {
        res.status(400).json({
          ok: false,
          sent: false,
          provider: delivery.provider,
          errorCode: delivery.errorCode ?? 'SMS_DELIVERY_FAILED',
          providerStatusText: delivery.providerStatusText ?? '',
          message:
            delivery.errorCode === 'SMS_INVALID_API_KEY'
              ? `کلید وب‌سرویس (API Key) ملی‌پیامک پذیرفته نشد ${delivery.providerStatusText ? `(${delivery.providerStatusText})` : ''}. مطمئن شوید توکن وب‌سرویس اشتراکی کنسول (console.melipayamak.com) را وارد کرده‌اید.`
              : delivery.errorCode === 'SMS_TEMPLATE_INVALID_OR_UNAPPROVED'
                ? `کد الگوی پیامک (bodyId=${effectiveSms.template ?? ''}) در ملی‌پیامک تایید نشده یا نامعتبر است ${delivery.providerStatusText ? `(${delivery.providerStatusText})` : ''}.`
                : delivery.errorCode === 'SMS_ARGS_MISMATCH'
                  ? 'متن الگوی پیامک در ملی‌پیامک باید شامل متغیر {0} برای کد تایید باشد.'
                  : delivery.errorCode === 'SMS_INSUFFICIENT_CREDIT'
                    ? 'اعتبار حساب ملی‌پیامک شما برای ارسال پیامک کافی نیست.'
                    : `ارسال پیامک تست انجام نشد (${delivery.errorCode ?? 'خطای وب‌سرویس'}). ${delivery.providerStatusText || ''}`,
        });
        return;
      }

      res.status(200).json({
        ok: true,
        sent: true,
        provider: delivery.provider,
        providerMessageId: delivery.providerMessageId,
        message: `پیامک تست با موفقیت به شماره ${phone} ارسال شد (کد پیگیری ملی‌پیامک: ${delivery.providerMessageId ?? 'ثبت‌شده'}).`,
      });
    }
  );

  /**
   * ذخیره و مدیریت کامل پترن‌های ملی‌پیامک (کد عددی، فعال/غیرفعال و متن مرجع)
   * POST /api/v1/sms-gateway/patterns
   */
  app.post(
    '/api/v1/sms-gateway/patterns',
    async (req: Request, res: Response) => {
      const allowed = await ensureSmsAdminAccess(req, res);
      if (!allowed) return;

      const cleanPatterns = sanitizeSmsPatternOverrideMap(req.body?.patterns);
      if (Object.keys(cleanPatterns).length === 0) {
        res.status(400).json({
          ok: false,
          errorCode: 'EMPTY_PATTERNS_PAYLOAD',
          message: 'هیچ تغییری برای پترن‌ها ارسال نشده است.',
        });
        return;
      }

      // اطمینان از فعال ماندن پترن ورود (OTP) برای جلوگیری از قفل شدن ورود کاربران
      if (cleanPatterns.otp) {
        cleanPatterns.otp.enabled = true;
      }

      const config = customEnv ?? loadServerEnv();
      const merged = setRuntimeSmsPatterns(cleanPatterns);
      await persistSmsPatternsToDb(config, merged);
      const effective = resolveEffectiveSmsConfig(config.sms);
      const patternStates = getEffectiveSmsPatternStateMap(
        effective,
        config.nodeEnv
      );

      res.status(200).json({
        ok: true,
        patterns: patternStates,
        message: 'تنظیمات پترن‌های پیامک با موفقیت ذخیره و روی سرور اعمال شد.',
      });
    }
  );

  /**
   * تست زنده یا ارسال تکی هر پترن تاییدشده از داخل پنل مدیریت
   * POST /api/v1/sms-gateway/test-pattern
   */
  app.post(
    '/api/v1/sms-gateway/test-pattern',
    async (req: Request, res: Response) => {
      const allowed = await ensureSmsAdminAccess(req, res);
      if (!allowed) return;

      const patternKey = String(req.body?.patternKey ?? '').trim() as SmsPatternKey;
      const definition = SMS_PATTERN_MAP[patternKey];
      if (!definition) {
        res.status(400).json({
          ok: false,
          errorCode: 'INVALID_SMS_PATTERN_KEY',
          message: 'شناسه پترن پیامک نامعتبر است.',
        });
        return;
      }

      const phone = String(req.body?.phone ?? '').trim();
      if (!/^09\d{9}$/.test(phone)) {
        res.status(400).json({
          ok: false,
          errorCode: 'INVALID_IRAN_MOBILE_PHONE',
          message: 'شماره موبایل گیرنده را به صورت ۱۱ رقمی صحیح (مثلاً 09138201042) وارد کنید.',
        });
        return;
      }

      const config = customEnv ?? loadServerEnv();
      await syncSmsPatternsFromDb(config);
      const effectiveSms = resolveEffectiveSmsConfig(config.sms);
      const patternStates = getEffectiveSmsPatternStateMap(
        effectiveSms,
        config.nodeEnv
      );
      const currentState = patternStates[patternKey];
      const overrideBodyId = normalizeSmsBodyId(req.body?.bodyId ?? '');
      const targetBodyId = overrideBodyId || currentState.bodyId;

      if (!targetBodyId) {
        res.status(400).json({
          ok: false,
          errorCode: 'SMS_PATTERN_BODY_ID_MISSING',
          message: `کد عددی (bodyId) برای پترن «${definition.title}» وارد نشده است.`,
        });
        return;
      }

      const rawArgs = Array.isArray(req.body?.args) ? req.body.args : [];
      const finalArgs = definition.placeholders.map((_, idx) => {
        const supplied = String(rawArgs[idx] ?? '').trim();
        return supplied || definition.sampleArgs[idx] || '';
      });
      const previewText = renderSmsPatternPreview(currentState.text, finalArgs);

      const delivery = await sendPatternSmsViaGateway({
        phone,
        args: finalArgs,
        fallbackSingleArg: finalArgs[0] || previewText,
        customTemplateId: targetBodyId,
        strictDedicatedPattern: true,
        config: effectiveSms,
        nodeEnv:
          effectiveSms.provider === 'melipayamak' ? 'production' : config.nodeEnv,
      });

      if (!delivery.sent) {
        res.status(400).json({
          ok: false,
          sent: false,
          bodyId: targetBodyId,
          previewText,
          provider: delivery.provider,
          errorCode: delivery.errorCode ?? 'SMS_DELIVERY_FAILED',
          providerStatusText: delivery.providerStatusText ?? '',
          message:
            delivery.errorCode === 'SMS_GATEWAY_NOT_CONFIGURED'
              ? 'کلید وب‌سرویس ملی‌پیامک هنوز تنظیم نشده است.'
              : delivery.errorCode === 'SMS_ARGS_MISMATCH'
                ? `تعداد متغیرهای ارسالی (${finalArgs.length}) با متن تاییدشده پترن ${targetBodyId} در ملی‌پیامک هم‌خوان نیست.`
                : delivery.errorCode === 'SMS_TEMPLATE_INVALID_OR_UNAPPROVED'
                  ? `کد پترن ${targetBodyId} در ملی‌پیامک تایید نشده یا نامعتبر است.`
                  : delivery.errorCode === 'SMS_INSUFFICIENT_CREDIT'
                    ? 'اعتبار حساب ملی‌پیامک کافی نیست.'
                    : `ارسال پترن ${targetBodyId} انجام نشد (${delivery.errorCode ?? 'خطای وب‌سرویس'}). ${delivery.providerStatusText || ''}`,
        });
        return;
      }

      res.status(200).json({
        ok: true,
        sent: true,
        bodyId: targetBodyId,
        previewText,
        provider: delivery.provider,
        providerMessageId: delivery.providerMessageId,
        message: `پترن «${definition.title}» (${targetBodyId}) با موفقیت به ${phone} ارسال شد${delivery.providerMessageId ? ` (کد پیگیری: ${delivery.providerMessageId})` : ''}.`,
      });
    }
  );

  /**
   * گارد امنیتی درخواست‌های نوشتن (POST / PUT / PATCH / DELETE) در مسیرهای /api/v1/*
   * - در حالت mock: هیچ داده‌ای نباید در دیتابیس نوشته شود.
   * - در حالت real و قطع بودن دیتابیس: درخواست‌های نوشتن صریحاً با خطای 503 رد می‌شوند و به حالت mock منتقل نمی‌شوند.
   */
  app.use(
    '/api/v1',
    async (req: Request, res: Response, next: NextFunction) => {
      if (
        req.path.startsWith('/payments/zibal') ||
        req.path.startsWith('/appointments/notify-booking')
      ) {
        return next();
      }

      const isWriteMethod = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(
        req.method.toUpperCase()
      );

      if (!isWriteMethod) {
        return next();
      }

      const config = customEnv ?? loadServerEnv();

      if (config.dataMode === 'mock') {
        res.status(403).json({
          ok: false,
          mode: 'mock',
          errorCode: 'MOCK_MODE_DB_WRITE_DISABLED',
          message:
            'سرور در حالت دمو (mock) قرار دارد و هیچ عملیاتی روی دیتابیس انجام نمی‌شود.',
        });
        return;
      }

      if (!customPool) {
        const dbHealth = await checkDatabaseHealth(config);
        if (!dbHealth.connected) {
          res.status(503).json({
            ok: false,
            mode: 'real',
            errorCode: dbHealth.errorCode ?? 'REAL_MODE_DATABASE_UNAVAILABLE',
            message:
              'ارتباط با دیتابیس PostgreSQL برقرار نیست؛ عملیات ثبت داده واقعی انجام نشد و به حالت آزمایشی منتقل نمی‌شود.',
          });
          return;
        }
      }

      next();
    }
  );

  const appBuildVersion =
    process.env.TIMETO_APP_VERSION ||
    process.env.RAILWAY_GIT_COMMIT_SHA?.slice(0, 10) ||
    process.env.GIT_COMMIT_SHA?.slice(0, 10) ||
    `v-${Date.now()}`;

  app.get('/api/v1/app-version', (_req: Request, res: Response) => {
    res.setHeader(
      'Cache-Control',
      'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0'
    );
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.json({
      ok: true,
      version: appBuildVersion,
      cacheVersion: 'timeto-pwa-v9',
    });
  });

  /** مسیریاب اصلی API نسخه ۱ متصل به PostgreSQL */
  app.use('/api/v1', createApiV1Router(customEnv, customPool));

  /** پاسخ استاندارد 404 برای مسیرهای API که تعریف نشده‌اند */
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({
      ok: false,
      errorCode: 'API_ENDPOINT_NOT_FOUND',
      message: 'مسیر API درخواستی در این فاز تعریف نشده است.',
    });
  });

  /**
   * گارد امنیتی سمت سرور برای مسیرهای کنسول مدیریت (/admin و /admin/*)
   * - هیچ کاربری بدون نشست معتبر سمت سرور (کوکی HttpOnly امضاشده با SESSION_SECRET) و تایید نقش PLATFORM_ADMIN از دیتابیس
   *   امکان دسترسی به صفحات /admin را ندارد.
   * - کاربر احراز هویت‌نشده به صفحه ورود (/login?redirect=...) هدایت می‌شود (یا 401 در صورت درخواست JSON).
   * - کاربر احراز هویت‌شده که نقش PLATFORM_ADMIN ندارد، پاسخ صریح 403 Forbidden دریافت می‌کند.
   */
  app.use(
    '/admin',
    async (req: Request, res: Response, next: NextFunction) => {
      const config = customEnv ?? loadServerEnv();
      const isProd = config.nodeEnv === 'production';
      const acceptHeader = String(req.headers.accept || '');
      const wantsJson =
        acceptHeader.includes('application/json') &&
        !acceptHeader.includes('text/html');

      const handleUnauthenticated = (shouldClearCookie = false) => {
        if (shouldClearCookie) {
          clearSessionCookie(res, isProd);
        }
        if (wantsJson) {
          res.status(401).json({
            ok: false,
            mode: config.dataMode,
            errorCode: 'AUTHENTICATION_REQUIRED',
            message:
              'برای دسترسی به کنسول مدیریت کلان، ورود به حساب کاربری الزامی است.',
          });
          return;
        }
        const targetPath = req.originalUrl?.startsWith('/admin')
          ? req.originalUrl
          : '/admin';
        res.redirect(
          302,
          `/login?redirect=${encodeURIComponent(targetPath)}`
        );
      };

      const handleForbidden = () => {
        if (wantsJson) {
          res.status(403).json({
            ok: false,
            mode: config.dataMode,
            errorCode: 'ADMIN_ACCESS_DENIED',
            message:
              'دسترسی به کنسول مدیریت کلان فقط برای مدیر کل سامانه (PLATFORM_ADMIN) مجاز است.',
          });
          return;
        }
        res
          .status(403)
          .type('html')
          .send(
            `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>۴۰۳ - عدم مجوز دسترسی | Timeto (تایم تو)</title><style>body{margin:0;font-family:system-ui,-apple-system,sans-serif;background:#FAF9FC;color:#120F1D;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:24px}main{max-width:460px;width:100%;background:#fff;border:1px solid #E6E3EE;border-radius:16px;padding:32px;text-align:center;box-shadow:0 4px 20px rgba(18,15,29,.05)}h1{font-size:20px;margin:0 0 12px;color:#9D174D}p{font-size:14px;line-height:1.8;color:#4A4458;margin:0 0 24px}a{display:inline-block;padding:10px 20px;background:#2A0F54;color:#fff;text-decoration:none;border-radius:12px;font-size:13px;font-weight:600}</style></head><body><main><h1>۴۰۳ — عدم مجوز دسترسی (Forbidden)</h1><p>حساب کاربری شما دارای نقش مدیر کل سامانه (PLATFORM_ADMIN) نیست و مجوز ورود به کنسول مدیریت را ندارد.</p><a href="/">بازگشت به صفحه اصلی</a></main></body></html>`
          );
      };

      if (config.dataMode === 'mock') {
        next();
        return;
      }

      const rawToken = extractSessionTokenFromRequest(req);
      if (!rawToken) {
        handleUnauthenticated(false);
        return;
      }

      let sessionSecret: string;
      try {
        sessionSecret =
          config.sessionSecret ?? resolveSessionSecret(process.env);
      } catch {
        res.status(500).json({
          ok: false,
          mode: 'real',
          errorCode: 'SESSION_SECRET_NOT_CONFIGURED',
          message:
            'کلید امنیتی SESSION_SECRET در متغیرهای محیطی سرور پیکربندی نشده است.',
        });
        return;
      }

      const verifiedToken = verifySignedSessionToken(rawToken, sessionSecret);
      if (!verifiedToken) {
        handleUnauthenticated(true);
        return;
      }

      const pool = customPool ?? getOrCreatePool(config);
      if (!pool) {
        res.status(503).json({
          ok: false,
          mode: 'real',
          errorCode: 'REAL_MODE_DATABASE_UNAVAILABLE',
          message: 'اتصال به دیتابیس PostgreSQL برقرار نیست.',
        });
        return;
      }

      try {
        const lookup = await resolveAuthenticatedSessionFromDb(
          pool,
          verifiedToken.sessionId,
          verifiedToken.tokenHash
        );

        if (lookup.status !== 'ACTIVE') {
          handleUnauthenticated(true);
          return;
        }

        if (
          !lookup.user.isPlatformAdmin ||
          !lookup.user.roles.includes('PLATFORM_ADMIN')
        ) {
          handleForbidden();
          return;
        }

        req.authUser = lookup.user;
        next();
      } catch {
        res.status(503).json({
          ok: false,
          mode: 'real',
          errorCode: 'SESSION_VALIDATION_ERROR',
          message: 'خطا در بررسی اعتبار نشست کاربری در دیتابیس.',
        });
      }
    }
  );

  /** مدیریت متمرکز خطا بدون افشای Stack Trace یا جزئیات داخلی سرور */
  app.use(
    (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
      const isJsonSyntaxError =
        err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400;

      const errStatus =
        err && typeof err === 'object' && 'status' in err
          ? Number((err as { status?: number }).status)
          : 0;
      const errType =
        err && typeof err === 'object' && 'type' in err
          ? String((err as { type?: string }).type)
          : '';

      if (errStatus === 413 || errType === 'entity.too.large') {
        res.status(413).json({
          ok: false,
          errorCode: 'PAYLOAD_TOO_LARGE',
          message:
            'حجم اطلاعات یا تصویر ارسالی بیش از حد مجاز است. لطفاً تصویر کم‌حجم‌تری انتخاب کنید.',
        });
        return;
      }

      if (isJsonSyntaxError) {
        res.status(400).json({
          ok: false,
          errorCode: 'INVALID_JSON_PAYLOAD',
          message: 'فرمت JSON ارسالی معتبر نیست.',
        });
        return;
      }

      res.status(500).json({
        ok: false,
        errorCode: 'INTERNAL_SERVER_ERROR',
        message: 'خطای داخلی سرور رخ داد.',
      });
    }
  );

  return app;
}
