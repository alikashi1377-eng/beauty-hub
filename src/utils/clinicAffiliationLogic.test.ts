import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  AppointmentItem,
  AppointmentStatus,
  BusinessItem,
  BusinessSpecialistAffiliation,
  BusinessType,
  ServiceItem,
  SpecialistItem,
  SubscriptionStatus,
} from '../types';
import {
  areServiceLineSlugsEquivalent,
  buildAffiliationInviteShareMessage,
  buildBusinessServiceLineOptions,
  canonicalizeServiceLineSlug,
  computeHostAffiliatedTeamMetrics,
  computeNextSpecialtiesForLineToggle,
  computeSpecialistFinancialSync,
  createCustomServiceLineSlug,
  deduplicateCanonicalServiceLineSlugs,
  doesBusinessMatchCategorySlug,
  doesInternalSpecialistOfferService,
  getProfileServiceLineOptions,
  getServiceLineLabel,
  hasValidIranianSheba,
  isCustomServiceLineSlug,
  normalizeBusinessCategorySlugs,
  resolveAffiliationFinancialUpdate,
  resolveAppointmentSettlementRouting,
  resolveBusinessDomainKitCategories,
  resolveHostVisibleSpecialists,
  resolveInternalSpecialistMatchedLineSlugs,
  resolveSettlementProposalDecision,
  validateAffiliationTransition,
} from './clinicAffiliationLogic';

const makeBiz = (overrides: Partial<BusinessItem> = {}): BusinessItem => ({
  id: 'biz-clinic-1',
  slug: 'clinic-aira',
  name: 'کلینیک زیبایی آیرا',
  type: BusinessType.BeautyClinic,
  typeLabel: 'کلینیک زیبایی',
  categorySlug: 'laser-hair-removal',
  categorySlugs: ['laser-hair-removal', 'skin-facial', 'injectables-filler'],
  city: 'اصفهان',
  neighborhood: 'چهارباغ بالا',
  address: 'اصفهان، چهارباغ بالا',
  phoneDisplay: '031-36661111',
  rating: 4.9,
  reviewCount: 24,
  startingPriceToman: 450000,
  shortDescription: 'کلینیک تخصصی لیزر و پوست',
  aboutText: 'توضیحات کلینیک',
  verifiedBadge: true,
  approvalStatus: 'APPROVED',
  subscriptionPlan: '۱۰ نوبت هدیه',
  subscriptionStatus: SubscriptionStatus.Trial,
  workingHours: [],
  visualTheme: 'emerald',
  ...overrides,
});

describe('Clinic Multi-Line Service Matching', () => {
  it('normalizes multiple selected lines with primary first and deduplicates cleanly', () => {
    const res = normalizeBusinessCategorySlugs('skin-facial', [
      'laser-hair-removal',
      'skin-facial',
      'injectables-filler',
      'laser-hair-removal',
    ]);
    assert.equal(res.primaryCategorySlug, 'skin-facial');
    assert.deepEqual(res.categorySlugs, [
      'skin-facial',
      'laser-hair-removal',
      'injectables-filler',
    ]);
  });

  it('matches a clinic across all of its active categorySlugs and services', () => {
    const clinic = makeBiz();
    assert.equal(doesBusinessMatchCategorySlug(clinic, 'laser-hair-removal'), true);
    assert.equal(doesBusinessMatchCategorySlug(clinic, 'skin-facial'), true);
    assert.equal(doesBusinessMatchCategorySlug(clinic, 'injectables-filler'), true);
    assert.equal(doesBusinessMatchCategorySlug(clinic, 'nail-services'), false);
    assert.equal(doesBusinessMatchCategorySlug(clinic, 'ALL'), true);
  });
});

describe('Two-Way Specialist Affiliation State Machine & Security', () => {
  it('allows only specialist to accept host invite and only host to accept specialist request', () => {
    const hostInvite: BusinessSpecialistAffiliation = {
      id: 'aff-1',
      hostBusinessId: 'biz-clinic-1',
      specialistBusinessId: 'biz-spec-1',
      specialistName: 'دکتر سارا کریمی',
      specialistPhone: '09131110001',
      status: 'INVITED_BY_HOST',
      initiatedBy: 'HOST',
      settlementMode: 'INDEPENDENT_PAYOUT',
      commissionPercent: 0,
      allowedCategorySlugs: ['skin-facial'],
      showAffiliationPublicly: true,
      createdAtJalali: '1405/01/15',
    };

    assert.equal(
      validateAffiliationTransition({
        actorBusinessId: 'biz-clinic-1',
        affiliation: hostInvite,
        action: 'ACCEPT',
      }).allowed,
      false
    );
    const accepted = validateAffiliationTransition({
      actorBusinessId: 'biz-spec-1',
      affiliation: hostInvite,
      action: 'ACCEPT',
    });
    assert.equal(accepted.allowed, true);
    assert.equal(accepted.nextStatus, 'ACTIVE');

    const specRequest: BusinessSpecialistAffiliation = {
      ...hostInvite,
      status: 'REQUESTED_BY_SPECIALIST',
      initiatedBy: 'SPECIALIST',
    };
    assert.equal(
      validateAffiliationTransition({
        actorBusinessId: 'biz-spec-1',
        affiliation: specRequest,
        action: 'ACCEPT',
      }).allowed,
      false
    );
    assert.equal(
      validateAffiliationTransition({
        actorBusinessId: 'biz-clinic-1',
        affiliation: specRequest,
        action: 'ACCEPT',
      }).nextStatus,
      'ACTIVE'
    );
  });

  it('restricts public visibility toggle strictly to the specialist', () => {
    const activeAff: BusinessSpecialistAffiliation = {
      id: 'aff-2',
      hostBusinessId: 'biz-clinic-1',
      specialistBusinessId: 'biz-spec-1',
      specialistName: 'سارا',
      specialistPhone: '09131110001',
      status: 'ACTIVE',
      initiatedBy: 'HOST',
      settlementMode: 'HOST_SALON_PAYOUT',
      commissionPercent: 30,
      allowedCategorySlugs: ['skin-facial'],
      showAffiliationPublicly: true,
      createdAtJalali: '1405/01/15',
    };
    assert.equal(
      validateAffiliationTransition({
        actorBusinessId: 'biz-clinic-1',
        affiliation: activeAff,
        action: 'TOGGLE_PUBLIC_VISIBILITY',
      }).allowed,
      false
    );
    assert.equal(
      validateAffiliationTransition({
        actorBusinessId: 'biz-spec-1',
        affiliation: activeAff,
        action: 'TOGGLE_PUBLIC_VISIBILITY',
      }).allowed,
      true
    );
  });
});

describe('Dual-Path Booking Specialists & Settlement Routing', () => {
  const clinic = makeBiz();
  const specBiz = makeBiz({
    id: 'biz-spec-1',
    slug: 'sara-facial',
    name: 'سارا محمدی (متخصص فیشیال)',
    ownerName: 'سارا محمدی',
    type: BusinessType.IndependentSpecialist,
    typeLabel: 'متخصص زیبایی',
    categorySlug: 'skin-facial',
    categorySlugs: ['skin-facial'],
  });
  const specService: ServiceItem = {
    id: 'srv-spec-1',
    businessId: 'biz-spec-1',
    categorySlug: 'skin-facial',
    title: 'فیشیال تخصصی VIP',
    category: 'پوست و فیشیال',
    durationMinutes: 60,
    priceToman: 900000,
    description: 'پاکسازی عمیق',
    isActive: true,
  };
  const internalStaff: SpecialistItem = {
    id: 'sp-int-1',
    businessId: 'biz-clinic-1',
    slug: 'mina-laser',
    fullName: 'مینا راد',
    roleTitle: 'اپراتور لیزر',
    experienceYears: 4,
    rating: 4.8,
    reviewCount: 12,
    specialties: ['laser-hair-removal'],
    bio: '',
    isIndependent: false,
    isActive: true,
  };
  const activeAff: BusinessSpecialistAffiliation = {
    id: 'aff-1',
    hostBusinessId: 'biz-clinic-1',
    hostBusinessName: clinic.name,
    specialistBusinessId: 'biz-spec-1',
    specialistName: 'سارا محمدی',
    specialistPhone: '09131110001',
    status: 'ACTIVE',
    initiatedBy: 'HOST',
    settlementMode: 'HOST_SALON_PAYOUT',
    commissionPercent: 35,
    allowedCategorySlugs: ['skin-facial'],
    showAffiliationPublicly: true,
    createdAtJalali: '1405/01/15',
  };

  it('merges active linked independent specialists and internal staff and filters cleanly by service line', () => {
    const allVisible = resolveHostVisibleSpecialists({
      hostBusinessId: 'biz-clinic-1',
      internalSpecialists: [internalStaff],
      affiliations: [activeAff],
      allBusinesses: [clinic, specBiz],
      allServices: [specService],
      filterCategorySlug: 'ALL',
    });
    assert.equal(allVisible.length, 2);
    assert.equal(allVisible[0].isLinkedIndependent, true);
    assert.equal(allVisible[0].services.length, 1);

    const facialOnly = resolveHostVisibleSpecialists({
      hostBusinessId: 'biz-clinic-1',
      internalSpecialists: [internalStaff],
      affiliations: [activeAff],
      allBusinesses: [clinic, specBiz],
      allServices: [specService],
      filterCategorySlug: 'skin-facial',
    });
    assert.equal(facialOnly.length, 1);
    assert.equal(facialOnly[0].linkedSpecialistBusinessId, 'biz-spec-1');
  });

  it('routes appointment ownership to specialist panel while honoring HOST_SALON_PAYOUT vs INDEPENDENT_PAYOUT', () => {
    const hostPayout = resolveAppointmentSettlementRouting({
      bookingBusinessId: 'biz-clinic-1',
      selectedLinkedSpecialistBusinessId: 'biz-spec-1',
      affiliations: [activeAff],
      hostBusinessName: clinic.name,
    });
    assert.equal(hostPayout.ownerBusinessId, 'biz-spec-1');
    assert.equal(hostPayout.settlementRecipientBusinessId, 'biz-clinic-1');
    assert.equal(hostPayout.commissionPercentSnapshot, 35);

    const indiePayout = resolveAppointmentSettlementRouting({
      bookingBusinessId: 'biz-clinic-1',
      selectedLinkedSpecialistBusinessId: 'biz-spec-1',
      affiliations: [{ ...activeAff, settlementMode: 'INDEPENDENT_PAYOUT' }],
      hostBusinessName: clinic.name,
    });
    assert.equal(indiePayout.ownerBusinessId, 'biz-spec-1');
    assert.equal(indiePayout.settlementRecipientBusinessId, 'biz-spec-1');
    assert.equal(indiePayout.commissionPercentSnapshot, 0);
  });

  it('computes accurate read-only manager team summary without counting cancelled appointments', () => {
    const apts: AppointmentItem[] = [
      {
        id: 'apt-1',
        referenceCode: 'T-101',
        businessId: 'biz-spec-1',
        businessSlug: 'sara-facial',
        businessName: specBiz.name,
        hostBusinessId: 'biz-clinic-1',
        affiliationId: 'aff-1',
        settlementMode: 'HOST_SALON_PAYOUT',
        settlementRecipientBusinessId: 'biz-clinic-1',
        commissionPercentSnapshot: 35,
        customerName: 'مریم',
        customerPhoneMasked: '0913***0001',
        serviceId: 'srv-spec-1',
        serviceTitle: 'فیشیال VIP',
        specialistId: 'aff-spec-biz-spec-1',
        specialistName: 'سارا محمدی',
        dateJalali: '1405/01/20',
        timeSlot: '11:00',
        durationMinutes: 60,
        priceToman: 1000000,
        depositPaidToman: 300000,
        status: AppointmentStatus.Completed,
      },
      {
        id: 'apt-2',
        referenceCode: 'T-102',
        businessId: 'biz-spec-1',
        businessSlug: 'sara-facial',
        businessName: specBiz.name,
        hostBusinessId: 'biz-clinic-1',
        affiliationId: 'aff-1',
        customerName: 'نگار',
        customerPhoneMasked: '0913***0002',
        serviceId: 'srv-spec-1',
        serviceTitle: 'فیشیال VIP',
        specialistId: 'aff-spec-biz-spec-1',
        specialistName: 'سارا محمدی',
        dateJalali: '1405/01/21',
        timeSlot: '12:00',
        durationMinutes: 60,
        priceToman: 1000000,
        depositPaidToman: 300000,
        status: AppointmentStatus.Cancelled,
      },
    ];

    const summary = computeHostAffiliatedTeamMetrics({
      hostBusinessId: 'biz-clinic-1',
      affiliations: [activeAff],
      allBusinesses: [clinic, specBiz],
      appointments: apts,
    });
    assert.equal(summary.activeSpecialistsCount, 1);
    assert.equal(summary.totalTeamBookingsCount, 1);
    assert.equal(summary.totalTeamServiceVolumeToman, 1000000);
    assert.equal(summary.totalHostSettledDepositsToman, 300000);
    assert.equal(summary.rows[0].estimatedHostCommissionToman, 350000);
  });

  it('prevents deposit double-counting between host clinic and linked specialist dossiers', async () => {
    const { computeBusinessFinancialDossier } = await import('./financialEngine');
    const hostSettledApt: AppointmentItem = {
      id: 'apt-host-payout-1',
      referenceCode: 'T-201',
      businessId: 'biz-spec-1',
      businessSlug: 'sara-facial',
      businessName: specBiz.name,
      hostBusinessId: 'biz-clinic-1',
      affiliationId: 'aff-1',
      settlementMode: 'HOST_SALON_PAYOUT',
      settlementRecipientBusinessId: 'biz-clinic-1',
      commissionPercentSnapshot: 35,
      customerName: 'مریم',
      customerPhoneMasked: '0913***0001',
      serviceId: 'srv-spec-1',
      serviceTitle: 'فیشیال VIP',
      specialistId: 'aff-spec-biz-spec-1',
      specialistName: 'سارا محمدی',
      dateJalali: '1405/01/22',
      timeSlot: '11:00',
      durationMinutes: 60,
      priceToman: 1000000,
      depositPaidToman: 300000,
      status: AppointmentStatus.Confirmed,
    };
    const independentApt: AppointmentItem = {
      ...hostSettledApt,
      id: 'apt-indie-payout-1',
      referenceCode: 'T-202',
      settlementMode: 'INDEPENDENT_PAYOUT',
      settlementRecipientBusinessId: 'biz-spec-1',
      commissionPercentSnapshot: 0,
      depositPaidToman: 250000,
    };

    const clinicDossier = computeBusinessFinancialDossier({
      business: clinic,
      appointments: [hostSettledApt, independentApt],
      settlementRequests: [],
      paymentOrders: [],
    });
    const specDossier = computeBusinessFinancialDossier({
      business: specBiz,
      appointments: [hostSettledApt, independentApt],
      settlementRequests: [],
      paymentOrders: [],
    });

    assert.equal(clinicDossier.totalDepositCollectedToman, 300000);
    assert.equal(specDossier.totalDepositCollectedToman, 250000);
    assert.equal(
      clinicDossier.totalDepositCollectedToman +
        specDossier.totalDepositCollectedToman,
      550000
    );
  });

  it('scopes internal staff services to their assigned service lines only', () => {
    const laserSrv: ServiceItem = {
      id: 'srv-laser-1',
      businessId: 'biz-clinic-1',
      categorySlug: 'laser-hair-removal',
      title: 'لیزر فول‌بادی',
      category: 'لیزر موهای زائد',
      durationMinutes: 45,
      priceToman: 800000,
      description: '',
      isActive: true,
    };
    const facialClinicSrv: ServiceItem = {
      id: 'srv-clinic-facial',
      businessId: 'biz-clinic-1',
      categorySlug: 'skin-facial',
      title: 'فیشیال پایه کلینیک',
      category: 'پوست و فیشیال',
      durationMinutes: 60,
      priceToman: 600000,
      description: '',
      isActive: true,
    };
    const visible = resolveHostVisibleSpecialists({
      hostBusinessId: 'biz-clinic-1',
      internalSpecialists: [internalStaff],
      affiliations: [],
      allBusinesses: [clinic],
      allServices: [laserSrv, facialClinicSrv],
      filterCategorySlug: 'laser-hair-removal',
    });
    assert.equal(visible.length, 1);
    assert.deepEqual(
      visible[0].services.map((s) => s.id),
      ['srv-laser-1']
    );
  });
});

describe('Invite Share Message & Specialist Financial Consent', () => {
  it('builds a clean Persian invite message with host slug link', () => {
    const { inviteUrl, messageText } = buildAffiliationInviteShareMessage({
      hostBusinessName: 'کلینیک زیبایی رزا',
      hostBusinessSlug: 'roza-beauty-clinic',
      specialistName: 'دکتر سارا راد',
      settlementMode: 'HOST_SALON_PAYOUT',
      commissionPercent: 25,
      origin: 'https://timeto24.ir',
    });
    assert.equal(
      inviteUrl,
      'https://timeto24.ir/login?role=BUSINESS_OWNER&inviteHost=roza-beauty-clinic'
    );
    assert.ok(messageText.includes('کلینیک زیبایی رزا'));
    assert.ok(messageText.includes('25٪'));
    assert.ok(messageText.includes(inviteUrl));
  });

  it('requires specialist consent before host switches active specialist to salon payout or increases commission', () => {
    const switchedToHost = resolveAffiliationFinancialUpdate({
      current: {
        status: 'ACTIVE',
        settlementMode: 'INDEPENDENT_PAYOUT',
        commissionPercent: 0,
      },
      nextSettlementMode: 'HOST_SALON_PAYOUT',
      nextCommissionPercent: 30,
      nowIso: '2026-01-01T10:00:00.000Z',
    });
    assert.equal(switchedToHost.requiresSpecialistConsent, true);
    assert.equal(switchedToHost.settlementMode, 'INDEPENDENT_PAYOUT');
    assert.equal(switchedToHost.commissionPercent, 0);
    assert.deepEqual(switchedToHost.pendingSettlementProposal, {
      settlementMode: 'HOST_SALON_PAYOUT',
      commissionPercent: 30,
      requestedAtIso: '2026-01-01T10:00:00.000Z',
    });

    const approved = resolveSettlementProposalDecision({
      current: {
        settlementMode: switchedToHost.settlementMode,
        commissionPercent: switchedToHost.commissionPercent,
        pendingSettlementProposal: switchedToHost.pendingSettlementProposal,
      },
      decision: 'APPROVE_SETTLEMENT',
    });
    assert.equal(approved.settlementMode, 'HOST_SALON_PAYOUT');
    assert.equal(approved.commissionPercent, 30);
    assert.equal(approved.pendingSettlementProposal, null);

    // Reducing commission or switching to independent payout applies immediately
    const reduced = resolveAffiliationFinancialUpdate({
      current: {
        status: 'ACTIVE',
        settlementMode: 'HOST_SALON_PAYOUT',
        commissionPercent: 30,
      },
      nextSettlementMode: 'HOST_SALON_PAYOUT',
      nextCommissionPercent: 20,
    });
    assert.equal(reduced.requiresSpecialistConsent, false);
    assert.equal(reduced.commissionPercent, 20);
    assert.equal(reduced.pendingSettlementProposal, null);
  });
});

describe('Custom Service Lines, Strict Domain Matching, IBAN Check & Specialist Sync', () => {
  it('creates custom service lines cleanly, deduplicates preset matches, and exposes them in business line options', () => {
    const customSlug = createCustomServiceLineSlug('  بافت   مو تخصصی ');
    assert.equal(customSlug, 'custom:بافت مو تخصصی');
    assert.equal(isCustomServiceLineSlug(customSlug), true);
    assert.equal(getServiceLineLabel(customSlug), 'بافت مو تخصصی');

    // Existing preset label maps back to canonical slug instead of duplicating
    assert.equal(createCustomServiceLineSlug('لیزر موهای زائد'), 'laser-hair-removal');
    assert.equal(createCustomServiceLineSlug('ا'), '');

    const biz = makeBiz({
      categorySlug: 'nail-services',
      categorySlugs: ['nail-services', customSlug],
    });
    const opts = buildBusinessServiceLineOptions(biz);
    assert.equal(opts.length, 2);
    assert.equal(opts[0].categorySlug, 'nail-services');
    assert.equal(opts[0].isCustom, false);
    assert.equal(opts[1].categorySlug, customSlug);
    assert.equal(opts[1].label, 'بافت مو تخصصی');
    assert.equal(opts[1].isCustom, true);
  });

  it('strictly scopes domain kit categories to selected business lines (never forcing laser on BOTH gender or hair on custom lines)', () => {
    const clinicNoLaser = makeBiz({
      type: BusinessType.BeautyClinic,
      targetGender: 'BOTH',
      categorySlug: 'skin-facial',
      categorySlugs: ['skin-facial', 'custom:اسکالپ سر'],
    });
    const resolved = resolveBusinessDomainKitCategories(clinicNoLaser);
    assert.deepEqual(resolved.allowedCategories, ['پوست و فیشیال', 'اسکالپ سر']);
    assert.equal(resolved.allowedCategories.includes('لیزر موهای زائد'), false);
    assert.equal(resolved.allowedCategories.includes('مو و رنگ'), false);
    assert.deepEqual(resolved.customLineLabels, ['اسکالپ سر']);
  });

  it('validates strict 24-digit Iranian IBAN with ISO-7064 Mod-97 (rejecting empty, short, repeated, or invalid-checksum values)', () => {
    assert.equal(hasValidIranianSheba(''), false);
    assert.equal(hasValidIranianSheba(undefined), false);
    assert.equal(hasValidIranianSheba('6037991812345678'), false);
    assert.equal(hasValidIranianSheba('IR12345'), false);
    assert.equal(hasValidIranianSheba('IR111111111111111111111111'), false);
    assert.equal(hasValidIranianSheba('IR123456789012345678901234'), false);
    assert.equal(hasValidIranianSheba('IR050170000000123456789012'), true);
    assert.equal(hasValidIranianSheba('IR۰۵۰۱۷۰۰۰۰۰۰۰۱۲۳۴۵۶۷۸۹۰۱۲'), true);
  });

  it('syncs appointments and financial totals accurately per specialist (internal vs affiliated independent vs host payout)', () => {
    const hostClinic = makeBiz({
      id: 'biz-host-sync',
      slug: 'host-sync',
      name: 'کلینیک هماهنگ',
    });
    const indieBiz = makeBiz({
      id: 'biz-indie-sync',
      slug: 'indie-sync',
      name: 'دکتر مریم ناصری',
      ownerName: 'مریم ناصری',
      type: BusinessType.IndependentSpecialist,
    });
    const internalSp: SpecialistItem = {
      id: 'sp-int-sync',
      businessId: 'biz-host-sync',
      slug: 'sp-int',
      fullName: 'الهام رضایی',
      roleTitle: 'اپراتور لیزر',
      experienceYears: 4,
      rating: 4.9,
      reviewCount: 10,
      specialties: ['laser-hair-removal'],
      bio: '',
      isIndependent: false,
      isActive: true,
    };
    const aff: BusinessSpecialistAffiliation = {
      id: 'aff-sync-1',
      hostBusinessId: 'biz-host-sync',
      specialistBusinessId: 'biz-indie-sync',
      specialistPhone: '09131112233',
      specialistName: 'مریم ناصری',
      status: 'ACTIVE',
      initiatedBy: 'HOST',
      settlementMode: 'INDEPENDENT_PAYOUT',
      commissionPercent: 0,
      allowedCategorySlugs: ['skin-facial'],
      showAffiliationPublicly: true,
      createdAtJalali: '۱۴۰۵/۰۹/۰۱',
      updatedAtIso: '2026-01-01T00:00:00.000Z',
    };
    const apts: AppointmentItem[] = [
      {
        id: 'apt-int-1',
        referenceCode: 'T-301',
        businessId: 'biz-host-sync',
        businessSlug: 'host-sync',
        businessName: hostClinic.name,
        customerName: 'آوا',
        customerPhoneMasked: '0913***1111',
        serviceId: 'srv-1',
        serviceTitle: 'لیزر فول‌بادی',
        specialistId: 'sp-int-sync',
        specialistName: 'الهام رضایی',
        dateJalali: '1405/09/10',
        timeSlot: '10:00',
        durationMinutes: 45,
        priceToman: 800000,
        depositPaidToman: 200000,
        status: AppointmentStatus.Confirmed,
      },
      {
        id: 'apt-aff-1',
        referenceCode: 'T-302',
        businessId: 'biz-indie-sync',
        businessSlug: 'indie-sync',
        businessName: indieBiz.name,
        hostBusinessId: 'biz-host-sync',
        affiliationId: 'aff-sync-1',
        settlementMode: 'INDEPENDENT_PAYOUT',
        settlementRecipientBusinessId: 'biz-indie-sync',
        customerName: 'سارا',
        customerPhoneMasked: '0913***2222',
        serviceId: 'srv-2',
        serviceTitle: 'فیشیال تخصصی',
        specialistId: 'aff-spec-biz-indie-sync',
        specialistName: 'مریم ناصری',
        dateJalali: '1405/09/10',
        timeSlot: '11:00',
        durationMinutes: 60,
        priceToman: 1200000,
        depositPaidToman: 360000,
        status: AppointmentStatus.Completed,
      },
    ];

    const sync = computeSpecialistFinancialSync({
      hostBusinessId: 'biz-host-sync',
      hostBusinessSlug: 'host-sync',
      hostBusinessName: hostClinic.name,
      appointments: apts,
      internalSpecialists: [internalSp],
      affiliations: [aff],
      allBusinesses: [hostClinic, indieBiz],
    });

    assert.equal(sync.rows.length, 2);
    const affRow = sync.rows.find((r) => r.kind === 'AFFILIATED')!;
    const intRow = sync.rows.find((r) => r.kind === 'INTERNAL')!;

    assert.equal(affRow.totalAppointmentsCount, 1);
    assert.equal(affRow.specialistOwnDepositToman, 360000);
    assert.equal(affRow.hostAccountDepositToman, 0);

    assert.equal(intRow.totalAppointmentsCount, 1);
    assert.equal(intRow.hostAccountDepositToman, 200000);
    assert.equal(intRow.specialistOwnDepositToman, 0);
  });

  it('computes exact per-line specialist counts across alias slugs, free-text specialties, and unassigned staff without cross-line inflation', () => {
    assert.equal(canonicalizeServiceLineSlug('skincare-facial'), 'skin-facial');
    assert.equal(canonicalizeServiceLineSlug('nails'), 'nail-services');
    assert.equal(canonicalizeServiceLineSlug('brows-lashes'), 'lash-brow');
    assert.equal(areServiceLineSlugsEquivalent('skincare-facial', 'skin-facial'), true);
    assert.deepEqual(
      deduplicateCanonicalServiceLineSlugs([
        'laser-hair-removal',
        'skincare-facial',
        'skin-facial',
        'nails',
        'nail-services',
      ]),
      ['laser-hair-removal', 'skin-facial', 'nail-services']
    );

    const ayraClinic = makeBiz({
      id: 'biz-ayra-test',
      categorySlug: 'laser-hair-removal',
      categorySlugs: ['laser-hair-removal', 'skincare-facial', 'nail-services'],
    });
    const laserOperator: SpecialistItem = {
      id: 'sp-ayra-laser',
      businessId: 'biz-ayra-test',
      slug: 'sara-laser',
      fullName: 'سارا محمدی',
      roleTitle: 'اپراتور ارشد لیزر کندلا',
      experienceYears: 6,
      rating: 4.9,
      reviewCount: 12,
      specialties: ['لیزر فول‌بادی', 'کندلا ۲۰۲۴', 'مشاوره تیپ پوستی'],
      bio: '',
      isIndependent: false,
      isActive: true,
    };
    const facialSpecialist: SpecialistItem = {
      id: 'sp-ayra-facial',
      businessId: 'biz-ayra-test',
      slug: 'negin-facial',
      fullName: 'نگین راد',
      roleTitle: 'متخصص اسکین‌کر و فیشیال درمانی',
      experienceYears: 5,
      rating: 4.9,
      reviewCount: 8,
      specialties: ['فیشیال VIP', 'اسیدتراپی', 'پاکسازی عمقی'],
      bio: '',
      isIndependent: false,
      isActive: true,
    };
    const unassignedStaff: SpecialistItem = {
      id: 'sp-unassigned',
      businessId: 'biz-ayra-test',
      slug: 'new-member',
      fullName: 'همکار جدید',
      roleTitle: 'همکار پذیرش',
      experienceYears: 1,
      rating: 4.8,
      reviewCount: 0,
      specialties: [],
      bio: '',
      isIndependent: false,
      isActive: true,
    };

    assert.deepEqual(resolveInternalSpecialistMatchedLineSlugs(laserOperator), [
      'laser-hair-removal',
    ]);
    assert.deepEqual(resolveInternalSpecialistMatchedLineSlugs(facialSpecialist), [
      'skin-facial',
    ]);
    assert.deepEqual(resolveInternalSpecialistMatchedLineSlugs(unassignedStaff), []);

    const laserCount = resolveHostVisibleSpecialists({
      hostBusinessId: 'biz-ayra-test',
      internalSpecialists: [laserOperator, facialSpecialist, unassignedStaff],
      affiliations: [],
      allBusinesses: [ayraClinic],
      allServices: [],
      filterCategorySlug: 'laser-hair-removal',
    });
    assert.deepEqual(
      laserCount.map((c) => c.id),
      ['sp-ayra-laser']
    );

    // Alias slug skincare-facial matches skin-facial and NEVER includes laser operator or unassigned staff
    const facialCount = resolveHostVisibleSpecialists({
      hostBusinessId: 'biz-ayra-test',
      internalSpecialists: [laserOperator, facialSpecialist, unassignedStaff],
      affiliations: [],
      allBusinesses: [ayraClinic],
      allServices: [],
      filterCategorySlug: 'skincare-facial',
    });
    assert.deepEqual(
      facialCount.map((c) => c.id),
      ['sp-ayra-facial']
    );

    // Unassigned line has 0 specialists (unassignedStaff must NOT inflate count to 1)
    const nailCount = resolveHostVisibleSpecialists({
      hostBusinessId: 'biz-ayra-test',
      internalSpecialists: [laserOperator, facialSpecialist, unassignedStaff],
      affiliations: [],
      allBusinesses: [ayraClinic],
      allServices: [],
      filterCategorySlug: 'nail-services',
    });
    assert.equal(nailCount.length, 0);
  });

  it('respects per-service internal specialist restrictions and matches guided lines with independent specialist own menus', () => {
    const salon = makeBiz({
      id: 'biz-multi-salon',
      type: BusinessType.WomenSalon,
      categorySlug: 'nails',
      categorySlugs: ['nails', 'haircut', 'brows'],
    });
    const spAllNails: SpecialistItem = {
      id: 'sp-nail-all',
      businessId: 'biz-multi-salon',
      slug: 'maryam-nail',
      fullName: 'مریم کاشت',
      roleTitle: 'ناخن‌کار',
      experienceYears: 4,
      rating: 4.9,
      reviewCount: 5,
      specialties: ['ناخن'],
      bio: '',
      isIndependent: false,
      isActive: true,
    };
    const spOnlyGelish: SpecialistItem = {
      id: 'sp-nail-gel',
      businessId: 'biz-multi-salon',
      slug: 'nazanin-gel',
      fullName: 'نازنین ژلیش',
      roleTitle: 'ناخن‌کار',
      experienceYears: 2,
      rating: 4.8,
      reviewCount: 2,
      specialties: ['ناخن'],
      bio: '',
      isIndependent: false,
      isActive: true,
    };
    const srvKasht: ServiceItem = {
      id: 'srv-kasht',
      businessId: 'biz-multi-salon',
      categorySlug: 'nails',
      category: 'ناخن',
      title: 'کاشت ناخن',
      durationMinutes: 90,
      priceToman: 650000,
      description: '',
      assignedSpecialistIds: ['sp-nail-all'],
      isActive: true,
    };
    const srvGelish: ServiceItem = {
      id: 'srv-gelish',
      businessId: 'biz-multi-salon',
      categorySlug: 'nails',
      category: 'ناخن',
      title: 'ژلیش ناخن طبیعی',
      durationMinutes: 45,
      priceToman: 320000,
      description: '',
      isActive: true,
    };

    assert.equal(doesInternalSpecialistOfferService(spAllNails, srvKasht), true);
    assert.equal(doesInternalSpecialistOfferService(spOnlyGelish, srvKasht), false);
    assert.equal(doesInternalSpecialistOfferService(spOnlyGelish, srvGelish), true);

    // Independent specialist granted 'brows' keeps her own 'lash-brow' profile service & price
    const indieBrowBiz = makeBiz({
      id: 'biz-indie-brow',
      type: BusinessType.IndependentSpecialist,
      categorySlug: 'lash-brow',
      categorySlugs: ['lash-brow'],
      ownerName: 'رها ابرو',
    });
    const indieOwnBrowService: ServiceItem = {
      id: 'srv-indie-brow',
      businessId: 'biz-indie-brow',
      categorySlug: 'lash-brow',
      category: 'مژه، ابرو و لیفت',
      title: 'لیفت ابرو اختصاصی رها',
      durationMinutes: 45,
      priceToman: 590000,
      description: '',
      isActive: true,
    };
    const affBrow: BusinessSpecialistAffiliation = {
      id: 'aff-brow-1',
      hostBusinessId: 'biz-multi-salon',
      specialistBusinessId: 'biz-indie-brow',
      specialistName: 'رها ابرو',
      specialistPhone: '09131119988',
      status: 'ACTIVE',
      initiatedBy: 'HOST',
      settlementMode: 'INDEPENDENT_PAYOUT',
      commissionPercent: 0,
      allowedCategorySlugs: ['brows'],
      showAffiliationPublicly: true,
      createdAtJalali: '۱۴۰۵/۱۰/۰۱',
    };

    const visible = resolveHostVisibleSpecialists({
      hostBusinessId: 'biz-multi-salon',
      internalSpecialists: [spAllNails, spOnlyGelish],
      affiliations: [affBrow],
      allBusinesses: [salon, indieBrowBiz],
      allServices: [srvKasht, srvGelish, indieOwnBrowService],
      filterCategorySlug: 'ALL',
    });

    const indieCard = visible.find((c) => c.isLinkedIndependent)!;
    assert.equal(indieCard.services.length, 1);
    assert.equal(indieCard.services[0].id, 'srv-indie-brow');
    assert.equal(indieCard.services[0].priceToman, 590000);

    const maryamCard = visible.find((c) => c.id === 'sp-nail-all')!;
    const nazaninCard = visible.find((c) => c.id === 'sp-nail-gel')!;
    assert.equal(maryamCard.services.length, 2);
    assert.equal(nazaninCard.services.length, 1);
    assert.equal(nazaninCard.services[0].id, 'srv-gelish');
  });

  it('supports assigning multiple specialists to the same line and preserves inferred lines when adding another line', () => {
    const salon = makeBiz({
      id: 'biz-multi-line-staff',
      type: BusinessType.WomenSalon,
      categorySlug: 'laser-hair-removal',
      categorySlugs: ['laser-hair-removal', 'skin-facial'],
    });

    const spFirst: SpecialistItem = {
      id: 'sp-first',
      businessId: 'biz-multi-line-staff',
      slug: 'sp-first',
      fullName: 'سارا رضایی',
      roleTitle: 'متخصص پوست',
      experienceYears: 4,
      rating: 4.9,
      reviewCount: 4,
      specialties: ['فیشیال VIP'],
      bio: '',
      isIndependent: false,
      isActive: true,
    };

    const spSecond: SpecialistItem = {
      id: 'sp-second',
      businessId: 'biz-multi-line-staff',
      slug: 'sp-second',
      fullName: 'نازنین احمدی',
      roleTitle: 'اپراتور مجموعه',
      experienceYears: 3,
      rating: 4.8,
      reviewCount: 2,
      specialties: ['خدمات تخصصی زیبایی'],
      bio: '',
      isIndependent: false,
      isActive: true,
    };

    const toggleFirstLaser = computeNextSpecialtiesForLineToggle(
      spFirst,
      'laser-hair-removal',
      'لیزر موهای زائد'
    );
    assert.equal(toggleFirstLaser.hasLineBefore, false);
    const updatedFirst = { ...spFirst, specialties: toggleFirstLaser.nextSpecialties };
    assert.deepEqual(
      resolveInternalSpecialistMatchedLineSlugs(updatedFirst).sort(),
      ['laser-hair-removal', 'skin-facial'].sort()
    );

    const toggleSecondLaser = computeNextSpecialtiesForLineToggle(
      spSecond,
      'laser-hair-removal',
      'لیزر موهای زائد'
    );
    assert.equal(toggleSecondLaser.hasLineBefore, false);
    const updatedSecond = { ...spSecond, specialties: toggleSecondLaser.nextSpecialties };

    const visibleForLaser = resolveHostVisibleSpecialists({
      hostBusinessId: 'biz-multi-line-staff',
      internalSpecialists: [updatedFirst, updatedSecond],
      affiliations: [],
      allBusinesses: [salon],
      allServices: [],
      filterCategorySlug: 'laser-hair-removal',
    });

    assert.equal(visibleForLaser.length, 2);
    assert.deepEqual(
      visibleForLaser.map((c) => c.id).sort(),
      ['sp-first', 'sp-second']
    );
  });

  it('exposes rich, distinct profile service line options for every business type including barbershops', () => {
    const womenLines = getProfileServiceLineOptions(BusinessType.WomenSalon);
    const clinicLines = getProfileServiceLineOptions(BusinessType.BeautyClinic);
    const barberLines = getProfileServiceLineOptions(BusinessType.MenBarbershop);
    const specialistLines = getProfileServiceLineOptions(
      BusinessType.IndependentSpecialist
    );

    assert.ok(womenLines.length >= 10);
    assert.ok(clinicLines.length >= 6);
    assert.ok(barberLines.length >= 6);
    assert.ok(specialistLines.length >= 12);
    assert.ok(barberLines.some((l) => l.categorySlug === 'beard-styling'));
    assert.equal(getServiceLineLabel('beard-styling'), 'آنکادر و استایل تخصصی ریش');
    assert.equal(getServiceLineLabel('groom-package'), 'گریم و پکیج ویژه داماد');
  });
});


