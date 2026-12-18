import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateBusinessOwnerRouteAccess,
  resolveCurrentUserBusiness,
} from './businessResolution';
import { BusinessItem, BusinessType, SubscriptionStatus } from '../types';
import { AuthenticatedSessionUser } from '../services/apiClient';

const fallbackHours = [
  { dayName: 'شنبه', isOpen: true, openTime: '۱۰:۰۰', closeTime: '۲۰:۰۰' },
];

const otherOwnerBusiness: BusinessItem = {
  id: 'biz-other-1',
  slug: 'other-salon',
  name: 'سالن کاربر قبلی',
  type: BusinessType.WomenSalon,
  typeLabel: 'سالن زیبایی بانوان',
  categorySlug: 'hair-color',
  city: 'اصفهان',
  neighborhood: 'چهارباغ بالا',
  address: 'اصفهان، خیابان چهارباغ بالا',
  phoneDisplay: '09131112233',
  ownerName: 'کاربر قبلی',
  ownerPhone: '09131112233',
  rating: 4.8,
  reviewCount: 5,
  startingPriceToman: 500000,
  shortDescription: 'توضیح کاربر قبلی',
  aboutText: 'توضیح کاربر قبلی',
  verifiedBadge: true,
  approvalStatus: 'APPROVED',
  subscriptionPlan: 'شروع رایگان',
  subscriptionStatus: SubscriptionStatus.Trial,
  workingHours: fallbackHours,
  workingHoursConfigured: true,
  visualTheme: 'violet',
};

test('resolveCurrentUserBusiness NEVER leaks another user business when a new specialist logs in', () => {
  const newSpecialist: AuthenticatedSessionUser = {
    sessionId: 'sess-new-spec',
    userId: 'user-new-spec',
    fullName: 'زهرا کریمی',
    phone: '09139998877',
    defaultCity: 'اصفهان',
    roles: ['BUSINESS_OWNER'],
    isPlatformAdmin: false,
    businessMemberships: [],
  };

  // Even if stale ownedBusinessId points to the previous user's business, it must NOT be returned!
  const resolved = resolveCurrentUserBusiness({
    authUser: newSpecialist,
    ownedBusinessId: 'biz-other-1',
    businesses: [otherOwnerBusiness],
    fallbackWorkingHours: fallbackHours,
  });

  assert.ok(resolved);
  assert.notEqual(resolved.id, otherOwnerBusiness.id);
  assert.notEqual(resolved.name, otherOwnerBusiness.name);
  assert.equal(resolved.name, '');
  assert.equal(resolved.neighborhood, '');
  assert.equal(resolved.address, '');
  assert.equal(resolved.ownerPhone, '09139998877');
  assert.equal(resolved.ownerName, 'زهرا کریمی');
});

test('resolveCurrentUserBusiness returns null when logged out', () => {
  const resolved = resolveCurrentUserBusiness({
    authUser: null,
    ownedBusinessId: 'biz-other-1',
    businesses: [otherOwnerBusiness],
    fallbackWorkingHours: fallbackHours,
  });

  assert.equal(resolved, null);
});

test('resolveCurrentUserBusiness matches strictly by businessMemberships or owner phone', () => {
  const ownBusiness: BusinessItem = {
    ...otherOwnerBusiness,
    id: 'biz-spec-own',
    slug: 'zahra-nails',
    name: 'ناخن زهرا',
    type: BusinessType.IndependentSpecialist,
    ownerName: 'زهرا کریمی',
    ownerPhone: '09139998877',
    phoneDisplay: '09139998877',
  };

  const specialistUser: AuthenticatedSessionUser = {
    sessionId: 'sess-new-spec',
    userId: 'user-new-spec',
    fullName: 'زهرا کریمی',
    phone: '09139998877',
    defaultCity: 'اصفهان',
    roles: ['BUSINESS_OWNER'],
    isPlatformAdmin: false,
    businessMemberships: [
      {
        businessId: 'biz-spec-own',
        businessUuid: 'biz-spec-own',
        businessSlug: 'zahra-nails',
        memberRole: 'OWNER',
      },
    ],
  };

  const resolved = resolveCurrentUserBusiness({
    authUser: specialistUser,
    ownedBusinessId: 'biz-other-1', // stale ID from another user
    businesses: [otherOwnerBusiness, ownBusiness],
    fallbackWorkingHours: fallbackHours,
  });

  assert.equal(resolved?.id, 'biz-spec-own');
  assert.equal(resolved?.name, 'ناخن زهرا');
});

test('resolveCurrentUserBusiness prioritizes completed business over an older incomplete draft membership', () => {
  const incompleteDraft: BusinessItem = {
    ...otherOwnerBusiness,
    id: 'biz-draft-1',
    slug: 'orkideh-salon',
    name: 'سالن ارکیده',
    ownerName: 'مریم رضایی',
    ownerPhone: '09135554433',
    phoneDisplay: '09135554433',
    address: '',
    approvalStatus: 'PENDING_REVIEW',
    workingHoursConfigured: false,
  };

  const completedBusiness: BusinessItem = {
    ...otherOwnerBusiness,
    id: 'biz-completed-2',
    slug: 'orkideh-salon-ab12',
    name: 'سالن ارکیده',
    ownerName: 'مریم رضایی',
    ownerPhone: '09135554433',
    phoneDisplay: '09135554433',
    address: 'اصفهان، خیابان نظر میانی، پلاک ۴۲',
    approvalStatus: 'PENDING_REVIEW',
    workingHoursConfigured: true,
  };

  const ownerUser: AuthenticatedSessionUser = {
    sessionId: 'sess-owner-2',
    userId: 'user-owner-2',
    fullName: 'مریم رضایی',
    phone: '09135554433',
    defaultCity: 'اصفهان',
    roles: ['BUSINESS_OWNER'],
    isPlatformAdmin: false,
    businessMemberships: [
      {
        businessId: 'biz-draft-1',
        businessUuid: 'biz-draft-1',
        businessSlug: 'orkideh-salon',
        memberRole: 'OWNER',
      },
      {
        businessId: 'biz-completed-2',
        businessUuid: 'biz-completed-2',
        businessSlug: 'orkideh-salon-ab12',
        memberRole: 'OWNER',
      },
    ],
  };

  const resolved = resolveCurrentUserBusiness({
    authUser: ownerUser,
    ownedBusinessId: 'biz-draft-1',
    businesses: [incompleteDraft, completedBusiness],
    fallbackWorkingHours: fallbackHours,
  });

  assert.equal(resolved?.id, 'biz-completed-2');
  assert.equal(resolved?.slug, 'orkideh-salon-ab12');
});

test('evaluateBusinessOwnerRouteAccess waits with LOADING instead of kicking owner to onboarding when initial data is loading and currentBusiness is synthetic placeholder', () => {
  const ownerUser: AuthenticatedSessionUser = {
    sessionId: 'sess-owner-loading',
    userId: 'user-owner-loading',
    fullName: 'سارا محمدی',
    phone: '09137778899',
    defaultCity: 'اصفهان',
    roles: ['CUSTOMER', 'BUSINESS_OWNER'],
    isPlatformAdmin: false,
    businessMemberships: [],
  };

  const syntheticPlaceholder = resolveCurrentUserBusiness({
    authUser: ownerUser,
    ownedBusinessId: null,
    businesses: [],
    fallbackWorkingHours: fallbackHours,
  });

  const decisionWhileLoading = evaluateBusinessOwnerRouteAccess({
    authUser: ownerUser,
    currentBusiness: syntheticPlaceholder,
    businesses: [],
    isLoadingInitialData: true,
    isLoggingOut: false,
    dataMode: 'real',
  });
  assert.equal(decisionWhileLoading, 'LOADING');

  const decisionAfterLoadStillIncomplete = evaluateBusinessOwnerRouteAccess({
    authUser: ownerUser,
    currentBusiness: syntheticPlaceholder,
    businesses: [],
    isLoadingInitialData: false,
    isLoggingOut: false,
    dataMode: 'real',
  });
  assert.equal(decisionAfterLoadStillIncomplete, 'REDIRECT_ONBOARDING');
});

test('evaluateBusinessOwnerRouteAccess allows owner into /app if any owned business has completed onboarding', () => {
  const ownerUser: AuthenticatedSessionUser = {
    sessionId: 'sess-owner-multi',
    userId: 'user-owner-multi',
    fullName: 'سارا محمدی',
    phone: '09137778899',
    defaultCity: 'اصفهان',
    roles: ['CUSTOMER', 'BUSINESS_OWNER'],
    isPlatformAdmin: false,
    businessMemberships: [],
  };

  const incompleteDraft: BusinessItem = {
    ...otherOwnerBusiness,
    id: 'biz-draft-1',
    ownerPhone: '09137778899',
    phoneDisplay: '09137778899',
    address: '',
    workingHoursConfigured: false,
  };

  const completedBiz: BusinessItem = {
    ...otherOwnerBusiness,
    id: 'biz-done-2',
    ownerPhone: '09137778899',
    phoneDisplay: '09137778899',
    address: 'اصفهان، خیابان نظر',
    workingHoursConfigured: true,
  };

  const decision = evaluateBusinessOwnerRouteAccess({
    authUser: ownerUser,
    currentBusiness: incompleteDraft,
    businesses: [incompleteDraft, completedBiz],
    isLoadingInitialData: false,
    isLoggingOut: false,
    dataMode: 'real',
  });

  assert.equal(decision, 'ALLOW');
});

test('evaluateBusinessOwnerRouteAccess waits with LOADING when stale cached business appears incomplete while workspace is still syncing', () => {
  const ownerUser: AuthenticatedSessionUser = {
    sessionId: 'sess-owner-stale',
    userId: 'user-owner-stale',
    fullName: 'سارا محمدی',
    phone: '09137778899',
    defaultCity: 'اصفهان',
    roles: ['CUSTOMER', 'BUSINESS_OWNER'],
    isPlatformAdmin: false,
    businessMemberships: [
      {
        businessId: 'biz-stale-1',
        businessUuid: 'biz-stale-1',
        businessSlug: 'sara-salon',
        memberRole: 'OWNER',
      },
    ],
  };

  const staleIncompleteBiz: BusinessItem = {
    ...otherOwnerBusiness,
    id: 'biz-stale-1',
    slug: 'sara-salon',
    ownerPhone: '09137778899',
    phoneDisplay: '09137778899',
    address: '',
    workingHoursConfigured: false,
  };

  const decisionWhileSyncing = evaluateBusinessOwnerRouteAccess({
    authUser: ownerUser,
    currentBusiness: staleIncompleteBiz,
    businesses: [staleIncompleteBiz],
    isLoadingInitialData: false,
    isWorkspaceSyncing: true,
    isLoggingOut: false,
    dataMode: 'real',
  });
  assert.equal(decisionWhileSyncing, 'LOADING');

  const decisionAfterSyncComplete = evaluateBusinessOwnerRouteAccess({
    authUser: ownerUser,
    currentBusiness: staleIncompleteBiz,
    businesses: [staleIncompleteBiz],
    isLoadingInitialData: false,
    isWorkspaceSyncing: false,
    isLoggingOut: false,
    dataMode: 'real',
  });
  assert.equal(decisionAfterSyncComplete, 'REDIRECT_ONBOARDING');
});



