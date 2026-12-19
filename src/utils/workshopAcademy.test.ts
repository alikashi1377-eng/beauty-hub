import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWorkshopInstallmentSchedule,
  redactWorkshopCurriculumForPublic,
  resolveLessonAttachments,
  resolveVideoEmbedInfo,
  resolveWorkshopClassroomAccess,
  sanitizeCourseMediaUrl,
  summarizeLessonAttachmentKinds,
} from './workshopLogic';
import type { BusinessWorkshopItem, WorkshopRegistrationItem } from '../types';

function makeSampleWorkshop(
  overrides: Partial<BusinessWorkshopItem> = {}
): BusinessWorkshopItem {
  return {
    id: 'ws-test-1',
    businessId: 'biz-test-1',
    title: 'دوره جامع آموزش بالیاژ',
    categoryLabel: 'رنگ و لایت',
    instructorName: 'استاد نگین',
    dateJalali: '۱۴۰۵/۰۹/۱۰',
    timeLabel: '۱۰:۰۰ تا ۱۴:۰۰',
    durationLabel: '۴ ساعت',
    mode: 'HYBRID',
    locationText: 'تهران، سعادت‌آباد',
    capacity: 20,
    pricingType: 'PAID_DEPOSIT',
    priceToman: 5000000,
    depositToman: 1500000,
    syllabus: 'فصل اول و دوم',
    certificateIncluded: true,
    isPublished: true,
    createdAtJalali: '۱۴۰۵/۰۹/۰۱',
    createdAtMs: 1700000000000,
    installmentCount: 3,
    secondInstallmentDateJalali: '۱۴۰۵/۰۹/۱۵',
    thirdInstallmentDateJalali: '۱۴۰۵/۱۰/۰۱',
    academyConfig: {
      spotPlayerEnabled: true,
      spotPlayerCourseCode: 'SP-SECRET-9988',
      singleDeviceLockEnabled: true,
      maxAllowedDevices: 1,
      autoLockOnOverdue: true,
      installmentGraceDays: 3,
      autoWelcomeSmsEnabled: true,
      liveClassUrl: 'https://meet.google.com/secret-room',
      supportGroupUrl: 'https://t.me/secret_support',
      requiredTools: [
        { id: 't1', title: 'شانه پوش', isEssential: true },
      ],
      announcements: [
        {
          id: 'a1',
          title: 'اطلاعیه کلاس',
          body: 'لینک خصوصی کلاس ارسال شد.',
          createdAtJalali: '۱۴۰۵/۰۹/۰۵',
          createdAtMs: 1700000000000,
          isPinned: true,
        },
      ],
      modules: [
        {
          id: 'm1',
          title: 'فصل مبانی',
          lessons: [
            {
              id: 'l-free',
              title: 'معرفی ابزار (پیش‌نمایش رایگان)',
              lessonType: 'CLOUD_VIDEO',
              videoProvider: 'APARAT',
              mediaUrl: 'https://www.aparat.com/v/abc1234',
              isFreePreview: true,
            },
            {
              id: 'l-paid',
              title: 'تکنیک تخصصی بالیاژ',
              lessonType: 'CLOUD_VIDEO',
              videoProvider: 'ARVAN',
              mediaUrl: 'https://cdn.arvanvod.ir/course/paid.mp4',
              downloadUrl: 'https://cdn.example.com/secret.pdf',
              isFreePreview: false,
            },
          ],
        },
      ],
    },
    ...overrides,
  };
}

test('sanitizeCourseMediaUrl allows https/http/data-image/data-pdf and rejects unsafe schemes', () => {
  assert.equal(
    sanitizeCourseMediaUrl('https://www.aparat.com/v/xyz'),
    'https://www.aparat.com/v/xyz'
  );
  assert.equal(
    sanitizeCourseMediaUrl('data:image/jpeg;base64,AAA='),
    'data:image/jpeg;base64,AAA='
  );
  assert.equal(
    sanitizeCourseMediaUrl('data:application/pdf;base64,JVBERi0x'),
    'data:application/pdf;base64,JVBERi0x'
  );
  assert.equal(sanitizeCourseMediaUrl('javascript:alert(1)'), '');
  assert.equal(
    sanitizeCourseMediaUrl('data:text/html;base64,PHNjcmlwdD4='),
    ''
  );
  assert.equal(
    sanitizeCourseMediaUrl('data:image/svg+xml;base64,PHN2Zz4='),
    ''
  );
});

test('resolveVideoEmbedInfo resolves Aparat iframe embed and Arvan/HTML5 stream URLs', () => {
  const aparat = resolveVideoEmbedInfo('https://www.aparat.com/v/abCD99');
  assert.equal(aparat.kind, 'IFRAME_EMBED');
  assert.equal(
    aparat.src,
    'https://www.aparat.com/video/video/embed/videohash/abCD99/vt/frame'
  );

  const arvanMp4 = resolveVideoEmbedInfo(
    'https://cdn.arvanvod.ir/demo/lesson1.mp4',
    'ARVAN'
  );
  assert.equal(arvanMp4.kind, 'HTML5_VIDEO');

  const directHls = resolveVideoEmbedInfo(
    'https://stream.example.com/video.m3u8'
  );
  assert.equal(directHls.kind, 'HTML5_VIDEO');
});

test('buildWorkshopInstallmentSchedule builds 1, 2, and 3-stage schedules summing exactly to course price', () => {
  const ws3 = makeSampleWorkshop({ installmentCount: 3, priceToman: 5000000 });
  const sched3 = buildWorkshopInstallmentSchedule({
    workshop: ws3,
    initialPaymentStatus: 'DEPOSIT_PAID',
    amountPaidToman: 1500000,
    registeredAtJalali: '۱۴۰۵/۰۹/۰۱',
    trackingCode: 'TRK-1',
  });
  assert.equal(sched3.length, 3);
  assert.equal(sched3[0].status, 'PAID');
  assert.equal(sched3[1].status, 'PENDING');
  assert.equal(sched3[2].status, 'PENDING');
  assert.equal(
    sched3.reduce((sum, s) => sum + s.amountToman, 0),
    5000000
  );

  const ws2 = makeSampleWorkshop({ installmentCount: 2, priceToman: 4000000 });
  const sched2 = buildWorkshopInstallmentSchedule({
    workshop: ws2,
    initialPaymentStatus: 'DEPOSIT_PAID',
    amountPaidToman: 1000000,
    registeredAtJalali: '۱۴۰۵/۰۹/۰۱',
  });
  assert.equal(sched2.length, 2);
  assert.equal(sched2[1].amountToman, 3000000);

  const schedPaid = buildWorkshopInstallmentSchedule({
    workshop: ws3,
    initialPaymentStatus: 'PAID',
    amountPaidToman: 5000000,
    registeredAtJalali: '۱۴۰۵/۰۹/۰۱',
  });
  assert.equal(schedPaid.length, 1);
  assert.equal(schedPaid[0].status, 'PAID');

  const schedFree = buildWorkshopInstallmentSchedule({
    workshop: makeSampleWorkshop({ pricingType: 'FREE', priceToman: 0 }),
    initialPaymentStatus: 'FREE',
    amountPaidToman: 0,
    registeredAtJalali: '۱۴۰۵/۰۹/۰۱',
  });
  assert.equal(schedFree.length, 0);
});

test('resolveWorkshopClassroomAccess enforces overdue grace days, manual override, and computes progress', () => {
  const ws = makeSampleWorkshop();
  const reg: WorkshopRegistrationItem = {
    id: 'reg-1',
    workshopId: ws.id,
    businessId: ws.businessId,
    attendeeName: 'سارا رضایی',
    attendeePhone: '09121234567',
    paymentStatus: 'DEPOSIT_PAID',
    amountPaidToman: 1500000,
    attended: false,
    registeredAtJalali: '۱۴۰۵/۰۹/۰۱',
    registeredAtMs: 1700000000000,
    completedLessonIds: ['l-free'],
  };

  // Within grace period (due: 1405/09/15 + 3 = 1405/09/18) -> UNLOCKED
  const beforeOverdue = resolveWorkshopClassroomAccess({
    workshop: ws,
    registration: reg,
    todayJalali: '۱۴۰۵/۰۹/۱۷',
  });
  assert.equal(beforeOverdue.accessState, 'UNLOCKED');
  assert.equal(beforeOverdue.progressPercent, 50);

  // Past grace period (1405/09/20 > 1405/09/18) -> LOCKED_OVERDUE_INSTALLMENT
  const afterOverdue = resolveWorkshopClassroomAccess({
    workshop: ws,
    registration: reg,
    todayJalali: '۱۴۰۵/۰۹/۲۰',
  });
  assert.equal(afterOverdue.accessState, 'LOCKED_OVERDUE_INSTALLMENT');
  assert.equal(afterOverdue.overdueInstallment?.installmentNumber, 2);

  // Instructor manual override unlocks classroom even with overdue installment
  const overridden = resolveWorkshopClassroomAccess({
    workshop: ws,
    registration: { ...reg, manualAccessOverride: true },
    todayJalali: '۱۴۰۵/۰۹/۲۰',
  });
  assert.equal(overridden.accessState, 'UNLOCKED');
});

test('redactWorkshopCurriculumForPublic hides private links, SpotPlayer code, and non-preview lesson URLs', () => {
  const ws = makeSampleWorkshop();
  const redacted = redactWorkshopCurriculumForPublic(ws);
  assert.equal(redacted.academyConfig?.liveClassUrl, undefined);
  assert.equal(redacted.academyConfig?.supportGroupUrl, undefined);
  assert.equal(redacted.academyConfig?.spotPlayerCourseCode, undefined);
  assert.deepEqual(redacted.academyConfig?.announcements, []);

  const lessons = redacted.academyConfig?.modules[0].lessons || [];
  assert.equal(lessons[0].mediaUrl, 'https://www.aparat.com/v/abc1234');
  assert.equal(lessons[1].mediaUrl, undefined);
  assert.equal(lessons[1].downloadUrl, undefined);
});

test('composable lesson attachments resolve together, summarize cleanly, and redact private URLs/notes', () => {
  const ws = makeSampleWorkshop({
    academyConfig: {
      ...makeSampleWorkshop().academyConfig!,
      modules: [
        {
          id: 'm-combo',
          title: 'فصل ترکیبی',
          lessons: [
            {
              id: 'l-combo',
              title: 'آموزش همراه با جزوه و تصویر',
              isFreePreview: false,
              attachments: [
                {
                  id: 'a-vid',
                  kind: 'VIDEO',
                  provider: 'APARAT',
                  url: 'https://www.aparat.com/v/combo1',
                },
                {
                  id: 'a-pdf',
                  kind: 'PDF',
                  title: 'جزوه فرمول‌ها',
                  url: 'https://cdn.example.com/formula.pdf',
                },
                {
                  id: 'a-img',
                  kind: 'IMAGE',
                  url: 'https://cdn.example.com/chart.png',
                },
                {
                  id: 'a-note',
                  kind: 'NOTE',
                  noteText: 'تمرین عملی قبل از جلسه بعد',
                },
              ],
            },
          ],
        },
      ],
    },
  });

  const comboLesson = ws.academyConfig!.modules[0].lessons[0];
  assert.equal(resolveLessonAttachments(comboLesson).length, 4);
  assert.deepEqual(summarizeLessonAttachmentKinds(comboLesson), [
    'ویدیو',
    'جزوه PDF',
    'تصویر راهنما',
    'متن و تمرین',
  ]);

  const redacted = redactWorkshopCurriculumForPublic(ws);
  const redactedAttachments =
    redacted.academyConfig!.modules[0].lessons[0].attachments || [];
  assert.equal(redactedAttachments.length, 4);
  assert.equal(redactedAttachments[0].url, undefined);
  assert.equal(redactedAttachments[1].url, undefined);
  assert.equal(redactedAttachments[2].url, undefined);
  assert.equal(redactedAttachments[3].noteText, undefined);
});
