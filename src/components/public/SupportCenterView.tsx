import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  Clock,
  Edit3,
  HelpCircle,
  Instagram,
  MessageSquarePlus,
  Phone,
  Send,
  Ticket,
  UserCheck,
  X,
} from 'lucide-react';
import { usePrototypeData } from '../../context/PrototypeDataContext';
import { toPersianDigits } from '../../utils/formatters';
import {
  filterVisibleSupportTickets,
  SupportSenderRole,
  SupportTicketFieldErrors,
  validateSupportTicketInput,
} from '../../utils/supportCenterLogic';
import { Button } from '../ui/Button';
import { ClickPopover } from '../ui/ClickPopover';
import { FormField } from '../ui/FormField';
import { Input, Textarea } from '../ui/Input';
import { Select } from '../ui/Select';
import { StatusBadge } from '../ui/StatusBadge';

type MobileSupportTab = 'ticket' | 'faq' | 'history';

interface SupportFaqItem {
  id: string;
  q: string;
  tag: string;
  a: string;
}

const SUPPORT_FAQS: SupportFaqItem[] = [
  {
    id: 'faq-book',
    tag: 'رزرو نوبت',
    q: 'چگونه نوبت خود را در سالن یا نزد متخصص رزرو کنم؟',
    a: 'در صفحه جست‌وجو مرکز مورد نظر را انتخاب کنید، وارد پروفایل شوید و با زدن «رزرو نوبت»، خدمت، متخصص، تاریخ و ساعت مراجعه را مشخص نمایید.',
  },
  {
    id: 'faq-deposit',
    tag: 'بیعانه و لغو',
    q: 'قوانین پرداخت بیعانه و لغو نوبت به چه صورت است؟',
    a: 'در صورت فعال بودن بیعانه برای سالن، مبلغ دقیق پیش از نهایی‌سازی نمایش داده می‌شود و مهلت مجاز لغو نوبت در کارت خلاصه رزرو درج می‌گردد.',
  },
  {
    id: 'faq-register',
    tag: 'ثبت کسب‌وکار',
    q: 'چطور سالن زیبایی یا آرایشگاه خود را ثبت کنم؟',
    a: 'از دکمه «ثبت سالن زیبایی» وارد شوید و مشخصات سالن، خدمات، متخصصان و ساعات کاری را تکمیل کنید تا صفحه اختصاصی شما منتشر شود.',
  },
  {
    id: 'faq-reply',
    tag: 'پیگیری پاسخ',
    q: 'پاسخ تیکت ارسالی را از کجا ببینم؟',
    a: 'پس از ارسال تیکت، وضعیت و پاسخ مستقیم تیم پشتیبانی تایم‌تو در بخش «تیکت‌های من» همین صفحه با شماره موبایل شما نمایش داده می‌شود.',
  },
];

const TICKET_CATEGORIES = [
  { value: 'پیگیری نوبت و رزرو مشتری', label: 'پیگیری نوبت و رزرو مشتری' },
  {
    value: 'راه‌اندازی و تایید پنل کسب‌وکار',
    label: 'راه‌اندازی و تایید پنل کسب‌وکار',
  },
  {
    value: 'پلن‌های اشتراک، تبلیغات و مالی',
    label: 'پلن‌های اشتراک، تبلیغات و مالی',
  },
  { value: 'سایر موارد و پیشنهادات', label: 'سایر موارد و پیشنهادات' },
];

export const SupportCenterView: React.FC<{ hideHeader?: boolean }> = ({
  hideHeader = false,
}) => {
  const {
    authUser,
    currentBusiness,
    ownedBusinessId,
    supportTickets,
    submitSupportTicket,
  } = usePrototypeData();

  const [mobileTab, setMobileTab] = useState<MobileSupportTab>('ticket');
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);
  const faqListRef = useRef<HTMLDivElement | null>(null);

  const [senderRole, setSenderRole] = useState<SupportSenderRole>(
    ownedBusinessId || authUser?.roles?.includes('BUSINESS_OWNER')
      ? 'BUSINESS_OWNER'
      : 'CUSTOMER'
  );
  const [senderName, setSenderName] = useState(
    authUser?.fullName || currentBusiness?.ownerName || ''
  );
  const [senderPhone, setSenderPhone] = useState(
    authUser?.phone || currentBusiness?.ownerPhone || ''
  );
  const [businessNameInput, setBusinessNameInput] = useState(
    currentBusiness?.name || ''
  );
  const hasPrefilledContact = Boolean(
    (authUser?.fullName || currentBusiness?.ownerName) &&
      (authUser?.phone || currentBusiness?.ownerPhone)
  );
  const [editingContact, setEditingContact] = useState(!hasPrefilledContact);
  const [ticketTitle, setTicketTitle] = useState('');
  const [ticketCategory, setTicketCategory] = useState(
    'پیگیری نوبت و رزرو مشتری'
  );
  const [ticketMessage, setTicketMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState<SupportTicketFieldErrors>({});
  const [justSubmitted, setJustSubmitted] = useState(false);

  const isPlatformAdmin = Boolean(
    authUser?.isPlatformAdmin && authUser?.roles?.includes('PLATFORM_ADMIN')
  );

  const myTickets = useMemo(
    () =>
      filterVisibleSupportTickets(supportTickets, {
        isPlatformAdmin,
        activeUserPhone: authUser?.phone || senderPhone || '',
      }),
    [supportTickets, isPlatformAdmin, authUser?.phone, senderPhone]
  );

  useEffect(() => {
    if (!openFaqId) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (faqListRef.current && !faqListRef.current.contains(e.target as Node)) {
        setOpenFaqId(null);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenFaqId(null);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [openFaqId]);

  const handleSupportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateSupportTicketInput({
      senderRole,
      senderName,
      senderPhone,
      businessName: businessNameInput,
      ticketTitle,
      ticketMessage,
    });

    if (!validation.valid) {
      setFieldErrors(validation.fieldErrors);
      if (
        validation.fieldErrors.senderName ||
        validation.fieldErrors.senderPhone ||
        validation.fieldErrors.businessName
      ) {
        setEditingContact(true);
      }
      setJustSubmitted(false);
      return;
    }

    setFieldErrors({});
    setSenderPhone(validation.normalizedPhone);
    submitSupportTicket({
      senderRole,
      senderName: senderName.trim() || 'کاربر تایم تو',
      senderPhone: validation.normalizedPhone,
      businessName:
        senderRole === 'BUSINESS_OWNER'
          ? businessNameInput.trim() || currentBusiness?.name || 'کسب‌وکار عضو'
          : undefined,
      categoryLabel: ticketCategory,
      subject: ticketTitle.trim(),
      message: ticketMessage.trim(),
    });
    setTicketTitle('');
    setTicketMessage('');
    setJustSubmitted(true);
    setMobileTab('history');
  };

  return (
    <div className="max-w-5xl mx-auto space-y-4 sm:space-y-6 pb-6">
      {/* هدر فشرده و خلوت — تمام توضیحات داخل پاپ‌اور */}
      {!hideHeader ? (
        <header className="flex items-center justify-between gap-3 pt-0.5">
          <div className="flex items-center gap-2 min-w-0">
            <h1 className="text-lg sm:text-2xl font-black text-[#061138] tracking-tight truncate">
              مرکز پشتیبانی
            </h1>
            <ClickPopover
              iconOnly
              iconType="info"
              tone="blue"
              align="center"
              title="درباره مرکز پشتیبانی تایم‌تو"
            >
              <p>
                ارتباط مستقیم مشتریان و صاحبان سالن‌ها با تیم پشتیبانی Timeto.
                برای موارد فوری می‌توانید مستقیم تماس بگیرید یا از طریق تیکت پیام
                بگذارید و پاسخ را در بخش «تیکت‌های من» همین صفحه مشاهده کنید.
              </p>
            </ClickPopover>
          </div>
          <span className="text-[11px] font-medium text-[#64748B] whitespace-nowrap">
            پاسخگویی مستقیم
          </span>
        </header>
      ) : null}

      {/* نوار سریع تماس و اینستاگرام — دو کارت فشرده و لمس‌پذیر */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
        <a
          href="tel:09138201042"
          className="group min-h-[56px] rounded-2xl bg-[#061138] hover:bg-[#0B1B54] text-white px-3 py-2.5 flex items-center justify-between gap-2 transition-colors"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[#0057FF] text-white flex items-center justify-center shrink-0">
              <Phone className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <span className="block text-[11px] font-bold text-slate-300 leading-tight">
                تماس مستقیم
              </span>
              <span
                dir="ltr"
                className="block text-xs sm:text-sm font-extrabold text-white tabular-nums tracking-tight truncate"
              >
                09138201042
              </span>
            </div>
          </div>
          <ChevronLeft className="w-4 h-4 text-slate-400 shrink-0 hidden sm:block" />
        </a>

        <a
          href="https://www.instagram.com/timeto24_app?srtk=bTUwbmx6NTRnMThk"
          target="_blank"
          rel="noopener noreferrer"
          className="group min-h-[56px] rounded-2xl bg-white hover:bg-[#FFF5F8] border border-[#E2E8F0] px-3 py-2.5 flex items-center justify-between gap-2 transition-colors"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#F58529] via-[#E1306C] to-[#833AB4] text-white flex items-center justify-center shrink-0">
              <Instagram className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <span className="block text-[11px] font-bold text-[#64748B] leading-tight">
                اینستاگرام
              </span>
              <span
                dir="ltr"
                className="block text-xs sm:text-sm font-extrabold text-[#061138] tracking-tight truncate"
              >
                @timeto24_app
              </span>
            </div>
          </div>
          <ChevronLeft className="w-4 h-4 text-[#94A3B8] shrink-0 hidden sm:block" />
        </a>
      </div>

      {/* تب‌های سگمنتی موبایل برای جلوگیری از شلوغی و اسکرول طولانی */}
      <div
        role="tablist"
        aria-label="بخش‌های مرکز پشتیبانی"
        className="lg:hidden grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[#EEF2F7] border border-[#E2E8F0]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === 'ticket'}
          onClick={() => setMobileTab('ticket')}
          className={`min-h-[42px] px-2 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer ${
            mobileTab === 'ticket'
              ? 'bg-white text-[#0057FF] shadow-xs'
              : 'text-[#475569]'
          }`}
        >
          ثبت تیکت
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === 'faq'}
          onClick={() => setMobileTab('faq')}
          className={`min-h-[42px] px-2 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer ${
            mobileTab === 'faq'
              ? 'bg-white text-[#0057FF] shadow-xs'
              : 'text-[#475569]'
          }`}
        >
          سوالات متداول
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === 'history'}
          onClick={() => setMobileTab('history')}
          className={`min-h-[42px] px-2 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer tabular-nums ${
            mobileTab === 'history'
              ? 'bg-white text-[#0057FF] shadow-xs'
              : 'text-[#475569]'
          }`}
        >
          {myTickets.length > 0
            ? `تیکت‌ها (${toPersianDigits(myTickets.length)})`
            : 'تیکت‌های من'}
        </button>
      </div>

      {/* چیدمان واحد ریسپانسیو (بدون تکرار در DOM): تک‌تب در موبایل، دوستونه در دسکتاپ */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
        {/* ستون فرم ثبت تیکت */}
        <div
          className={
            mobileTab === 'ticket'
              ? 'lg:col-span-5'
              : 'hidden lg:block lg:col-span-5'
          }
        >
          <section
            aria-label="ثبت تیکت جدید"
            className="rounded-3xl bg-white border border-[#E2E8F0] p-4 sm:p-5 space-y-3.5"
          >
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#F1F5F9]">
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-extrabold text-[#061138]">
                  ثبت تیکت جدید
                </h2>
                <ClickPopover
                  iconOnly
                  iconType="help"
                  tone="blue"
                  align="center"
                  title="راهنمای ثبت تیکت"
                >
                  <p>
                    نوع حساب (مشتری یا صاحب سالن) را مشخص کرده و پیام خود را
                    ارسال کنید. پاسخ تیم پشتیبانی در بخش «تیکت‌های من» همین صفحه
                    نمایش داده می‌شود.
                  </p>
                </ClickPopover>
              </div>
              <span className="text-[11px] font-medium text-[#64748B]">
                پاسخ در همین صفحه
              </span>
            </div>

            <form
              onSubmit={handleSupportSubmit}
              className="space-y-3"
              noValidate
            >
              <div
                role="group"
                aria-label="نوع ارسال‌کننده"
                className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#F1F5F9]"
              >
                <button
                  type="button"
                  onClick={() => {
                    setSenderRole('CUSTOMER');
                    setFieldErrors((prev) => ({ ...prev, businessName: undefined }));
                  }}
                  className={`min-h-[40px] px-3 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer ${
                    senderRole === 'CUSTOMER'
                      ? 'bg-white text-[#0057FF] shadow-xs'
                      : 'text-[#475569] hover:text-[#061138]'
                  }`}
                >
                  مشتری
                </button>
                <button
                  type="button"
                  onClick={() => setSenderRole('BUSINESS_OWNER')}
                  className={`min-h-[40px] px-3 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer ${
                    senderRole === 'BUSINESS_OWNER'
                      ? 'bg-white text-[#0057FF] shadow-xs'
                      : 'text-[#475569] hover:text-[#061138]'
                  }`}
                >
                  صاحب سالن
                </button>
              </div>

              {/* فشرده‌سازی اطلاعات هویتی از پیش پرشده برای خلوتی بیشتر در موبایل */}
              {!editingContact && senderName && senderPhone ? (
                <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0]">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-7 h-7 rounded-xl bg-[#EFF6FF] text-[#0057FF] flex items-center justify-center shrink-0">
                      <UserCheck className="w-3.5 h-3.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#061138] truncate">
                        {senderName}
                        {senderRole === 'BUSINESS_OWNER' && businessNameInput
                          ? ` · ${businessNameInput}`
                          : ''}
                      </p>
                      <p
                        dir="ltr"
                        className="text-[11px] font-medium text-[#64748B] text-right tabular-nums"
                      >
                        {senderPhone}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingContact(true)}
                    className="inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1 rounded-xl text-[11px] font-bold text-[#0057FF] hover:bg-[#EFF6FF] transition-colors shrink-0 cursor-pointer"
                  >
                    <Edit3 className="w-3 h-3" />
                    ویرایش
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <FormField
                      id="help-sender-name"
                      label="نام و نام خانوادگی"
                      required
                      error={fieldErrors.senderName}
                    >
                      <Input
                        id="help-sender-name"
                        value={senderName}
                        hasError={Boolean(fieldErrors.senderName)}
                        onChange={(e) => {
                          setSenderName(e.target.value);
                          if (fieldErrors.senderName) {
                            setFieldErrors((prev) => ({
                              ...prev,
                              senderName: undefined,
                            }));
                          }
                        }}
                        placeholder="نام شما..."
                      />
                    </FormField>
                    <FormField
                      id="help-sender-phone"
                      label="شماره موبایل"
                      required
                      error={fieldErrors.senderPhone}
                    >
                      <Input
                        id="help-sender-phone"
                        type="tel"
                        inputMode="tel"
                        dir="ltr"
                        value={senderPhone}
                        hasError={Boolean(fieldErrors.senderPhone)}
                        onChange={(e) => {
                          setSenderPhone(e.target.value);
                          if (fieldErrors.senderPhone) {
                            setFieldErrors((prev) => ({
                              ...prev,
                              senderPhone: undefined,
                            }));
                          }
                        }}
                        placeholder="09131234567"
                      />
                    </FormField>
                  </div>

                  {senderRole === 'BUSINESS_OWNER' ? (
                    <FormField
                      id="help-biz-name"
                      label="نام سالن یا کسب‌وکار"
                      required
                      error={fieldErrors.businessName}
                    >
                      <Input
                        id="help-biz-name"
                        value={businessNameInput}
                        hasError={Boolean(fieldErrors.businessName)}
                        onChange={(e) => {
                          setBusinessNameInput(e.target.value);
                          if (fieldErrors.businessName) {
                            setFieldErrors((prev) => ({
                              ...prev,
                              businessName: undefined,
                            }));
                          }
                        }}
                        placeholder="مثلاً سالن زیبایی ارکیده"
                      />
                    </FormField>
                  ) : null}
                </div>
              )}

              <FormField id="help-cat" label="موضوع تیکت">
                <Select
                  id="help-cat"
                  value={ticketCategory}
                  onChange={(e) => setTicketCategory(e.target.value)}
                  options={TICKET_CATEGORIES}
                />
              </FormField>

              <FormField
                id="help-title"
                label="عنوان سوال یا درخواست"
                required
                error={fieldErrors.ticketTitle}
              >
                <Input
                  id="help-title"
                  value={ticketTitle}
                  hasError={Boolean(fieldErrors.ticketTitle)}
                  onChange={(e) => {
                    setTicketTitle(e.target.value);
                    if (fieldErrors.ticketTitle) {
                      setFieldErrors((prev) => ({
                        ...prev,
                        ticketTitle: undefined,
                      }));
                    }
                  }}
                  placeholder="مثلاً پیگیری نوبت یا سوال درباره پلن..."
                />
              </FormField>

              <FormField
                id="help-msg"
                label="شرح پیام"
                required
                error={fieldErrors.ticketMessage}
              >
                <Textarea
                  id="help-msg"
                  rows={3}
                  value={ticketMessage}
                  hasError={Boolean(fieldErrors.ticketMessage)}
                  onChange={(e) => {
                    setTicketMessage(e.target.value);
                    if (fieldErrors.ticketMessage) {
                      setFieldErrors((prev) => ({
                        ...prev,
                        ticketMessage: undefined,
                      }));
                    }
                  }}
                  placeholder="جزئیات درخواست خود را کوتاه و شفاف بنویسید..."
                />
              </FormField>

              <Button
                type="submit"
                variant="primary"
                fullWidth
                className="min-h-[48px] rounded-2xl text-sm font-extrabold"
              >
                <Send className="w-4 h-4 ml-1.5" />
                ارسال تیکت به پشتیبانی
              </Button>
            </form>
          </section>
        </div>

        {/* ستون سوالات متداول (با پاپ‌اور) و تیکت‌های کاربر */}
        <div
          className={
            mobileTab === 'faq' || mobileTab === 'history'
              ? 'lg:col-span-7 space-y-5'
              : 'hidden lg:block lg:col-span-7 space-y-5'
          }
        >
          {/* پرسش‌های متداول با پاپ‌اور توضیحات */}
          <div className={mobileTab === 'faq' ? '' : 'hidden lg:block'}>
            <section
              aria-label="پرسش‌های پرتکرار"
              className="rounded-3xl bg-white border border-[#E2E8F0] p-4 sm:p-5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#F1F5F9]">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm sm:text-base font-extrabold text-[#061138]">
                    پرسش‌های متداول
                  </h2>
                  <ClickPopover
                    iconOnly
                    iconType="info"
                    tone="slate"
                    align="center"
                    title="راهنمای پرسش‌های متداول"
                  >
                    <p>
                      روی هر سوال بزنید تا توضیح کوتاه و کاربردی آن در پنجره
                      پاپ‌اور باز شود.
                    </p>
                  </ClickPopover>
                </div>
                <span className="text-[11px] font-medium text-[#64748B] tabular-nums">
                  {toPersianDigits(SUPPORT_FAQS.length)} مورد
                </span>
              </div>

              <div ref={faqListRef} className="divide-y divide-[#F1F5F9]">
                {SUPPORT_FAQS.map((item, idx) => {
                  const isOpen = openFaqId === item.id;
                  const openUpward = idx >= 2;
                  return (
                    <div
                      key={item.id}
                      className="relative py-1 first:pt-0 last:pb-0"
                    >
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={`faq-popover-${item.id}`}
                        onClick={() =>
                          setOpenFaqId((prev) =>
                            prev === item.id ? null : item.id
                          )
                        }
                        className={`w-full min-h-[48px] flex items-center justify-between gap-3 px-2.5 py-2.5 rounded-2xl text-right transition-colors cursor-pointer ${
                          isOpen
                            ? 'bg-[#EFF6FF] text-[#0057FF]'
                            : 'hover:bg-[#F8FAFC] text-[#061138]'
                        }`}
                      >
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <span className="block text-[11px] font-semibold text-[#64748B]">
                            {item.tag}
                          </span>
                          <span className="block text-xs sm:text-sm font-bold leading-snug">
                            {item.q}
                          </span>
                        </div>
                        <span
                          className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                            isOpen
                              ? 'bg-[#0057FF] text-white'
                              : 'bg-[#F1F5F9] text-[#64748B]'
                          }`}
                          aria-hidden="true"
                        >
                          <HelpCircle className="w-4 h-4" />
                        </span>
                      </button>

                      {isOpen ? (
                        <div
                          id={`faq-popover-${item.id}`}
                          role="dialog"
                          aria-label={item.q}
                          className={`absolute right-0 left-0 ${
                            openUpward ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
                          } z-40 rounded-2xl bg-white border border-[#CBD5E1] shadow-[0_18px_40px_-12px_rgba(6,17,56,0.28)] p-4 text-right space-y-2`}
                        >
                          <div className="flex items-start justify-between gap-2 pb-2 border-b border-[#F1F5F9]">
                            <div className="space-y-0.5">
                              <span className="text-[11px] font-semibold text-[#0057FF]">
                                {item.tag}
                              </span>
                              <p className="text-xs font-extrabold text-[#061138] leading-snug">
                                {item.q}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setOpenFaqId(null)}
                              aria-label="بستن پاسخ"
                              className="w-7 h-7 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#475569] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <p className="text-xs sm:text-[13px] text-[#334155] leading-relaxed">
                            {item.a}
                          </p>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* پیگیری تیکت‌های ثبت‌شده */}
          <div className={mobileTab === 'history' ? '' : 'hidden lg:block'}>
            <section
              aria-label="پیگیری تیکت‌های شما"
              className="rounded-3xl bg-white border border-[#E2E8F0] p-4 sm:p-5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#F1F5F9]">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm sm:text-base font-extrabold text-[#061138]">
                    تیکت‌های من
                  </h2>
                  <ClickPopover
                    iconOnly
                    iconType="info"
                    tone="slate"
                    align="center"
                    title="پیگیری وضعیت تیکت‌ها"
                  >
                    <p>
                      تیکت‌های ثبت‌شده با شماره موبایل شما در این بخش لیست
                      می‌شوند و پاسخ تیم پشتیبانی تایم‌تو بلافاصله زیر هر تیکت
                      نمایش داده می‌شود.
                    </p>
                  </ClickPopover>
                </div>
                <span className="text-[11px] font-semibold text-[#64748B] tabular-nums">
                  {toPersianDigits(myTickets.length)} مورد
                </span>
              </div>

              {justSubmitted ? (
                <div
                  role="status"
                  className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#047857] text-xs font-bold"
                >
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    تیکت شما با موفقیت ثبت شد.
                  </span>
                  <button
                    type="button"
                    onClick={() => setJustSubmitted(false)}
                    aria-label="بستن پیام تایید"
                    className="text-[#047857]/70 hover:text-[#047857] p-1 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : null}

              {myTickets.length === 0 ? (
                <div className="py-6 text-center space-y-3">
                  <div className="w-11 h-11 rounded-2xl bg-[#F1F5F9] text-[#64748B] flex items-center justify-center mx-auto">
                    <Ticket className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs sm:text-sm font-bold text-[#061138]">
                      هنوز تیکتی ثبت نشده است
                    </p>
                    <p className="text-[11px] text-[#64748B]">
                      سوال یا درخواست خود را ثبت کنید تا پشتیبانی پاسخ دهد.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileTab('ticket')}
                    className="lg:hidden inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-[#0057FF] text-white text-xs font-bold cursor-pointer"
                  >
                    <MessageSquarePlus className="w-3.5 h-3.5" />
                    ثبت اولین تیکت
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {myTickets.map((tck) => (
                    <article
                      key={tck.id}
                      className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-1.5 text-[11px] text-[#64748B]">
                            <span
                              dir="ltr"
                              className="font-mono font-bold text-[#0057FF] whitespace-nowrap shrink-0"
                            >
                              {tck.id}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{tck.categoryLabel}</span>
                          </div>
                          <h3 className="text-xs sm:text-sm font-extrabold text-[#061138] leading-snug">
                            {tck.subject}
                          </h3>
                        </div>
                        <StatusBadge
                          label={
                            tck.status === 'ANSWERED'
                              ? 'پاسخ داده شده'
                              : tck.status === 'CLOSED'
                                ? 'بسته شده'
                                : 'در انتظار پاسخ'
                          }
                          tone={
                            tck.status === 'ANSWERED' ? 'success' : 'warning'
                          }
                        />
                      </div>

                      <p className="text-xs text-[#334155] leading-relaxed">
                        {tck.message}
                      </p>

                      {tck.adminReply ? (
                        <div className="p-3 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] space-y-1 text-xs">
                          <div className="flex items-center justify-between gap-2 text-[#047857] font-extrabold text-[11px]">
                            <span>پاسخ پشتیبانی تایم‌تو</span>
                            <span className="inline-flex items-center gap-1 font-medium">
                              <Clock className="w-3 h-3" />
                              {tck.repliedAtJalali || 'امروز'}
                            </span>
                          </div>
                          <p className="text-[#065F46] leading-relaxed font-medium">
                            {tck.adminReply}
                          </p>
                        </div>
                      ) : null}
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
