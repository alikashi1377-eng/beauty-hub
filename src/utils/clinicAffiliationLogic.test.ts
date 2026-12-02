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
  computeHostAffiliatedTeamMetrics,
  doesBusinessMatchCategorySlug,
  normalizeBusinessCategorySlugs,
  resolveAppointmentSettlementRouting,
  resolveHostVisibleSpecialists,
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
});
