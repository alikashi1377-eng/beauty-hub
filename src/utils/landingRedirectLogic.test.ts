import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isAutoPreviewDemoUser,
  isBusinessAccountUser,
  isExplicitLandingBypass,
  resolveHomeLandingRedirect,
  resolveLandingPanelShortcut,
  resolvePostAuthDestination,
  shouldDelegateToUnifiedAuthCard,
} from './landingRedirectLogic.ts';

test('guest visitor on / stays on landing page', () => {
  const target = resolveHomeLandingRedirect({
    pathname: '/',
    search: '',
    authUser: null,
    ownedBusinessId: null,
    isLoadingInitialData: false,
  });
  assert.equal(target, null);
});

test('synthetic AI Studio auto-preview user stays on landing page', () => {
  const previewUser = {
    sessionId: 'sess-preview-admin',
    userId: 'usr-preview-admin',
    roles: ['CUSTOMER', 'BUSINESS_OWNER', 'PLATFORM_ADMIN'],
    isPlatformAdmin: true,
  };
  assert.equal(isAutoPreviewDemoUser(previewUser), true);
  assert.equal(
    resolveHomeLandingRedirect({
      pathname: '/',
      search: '',
      authUser: previewUser,
      ownedBusinessId: 'biz-real-ayra',
      isLoadingInitialData: false,
    }),
    null
  );
  assert.equal(resolveLandingPanelShortcut(previewUser, 'biz-real-ayra'), null);
});

test('logged-in business owner on / redirects to /app', () => {
  const target = resolveHomeLandingRedirect({
    pathname: '/',
    search: '',
    authUser: {
      sessionId: 'sess-real-1',
      userId: 'usr-101',
      roles: ['CUSTOMER', 'BUSINESS_OWNER'],
    },
    ownedBusinessId: 'biz-101',
    isLoadingInitialData: false,
  });
  assert.equal(target, '/app');
});

test('logged-in staff member with businessMemberships on / redirects to /app', () => {
  const target = resolveHomeLandingRedirect({
    pathname: '/',
    search: '',
    authUser: {
      sessionId: 'sess-staff-9',
      userId: 'usr-staff-9',
      roles: ['CUSTOMER'],
      businessMemberships: [{ businessId: 'biz-9' }],
    },
    ownedBusinessId: null,
    isLoadingInitialData: false,
  });
  assert.equal(target, '/app');
});

test('logged-in regular customer on / redirects to /me', () => {
  const target = resolveHomeLandingRedirect({
    pathname: '/',
    search: '',
    authUser: {
      sessionId: 'sess-cust-1',
      userId: 'usr-cust-1',
      roles: ['CUSTOMER'],
    },
    ownedBusinessId: null,
    isLoadingInitialData: false,
  });
  assert.equal(target, '/me');
});

test('logged-in platform admin without owned business on / redirects to /admin', () => {
  const target = resolveHomeLandingRedirect({
    pathname: '/',
    search: '',
    authUser: {
      sessionId: 'sess-admin-1',
      userId: 'usr-admin-1',
      roles: ['CUSTOMER'],
      isPlatformAdmin: true,
    },
    ownedBusinessId: null,
    isLoadingInitialData: false,
  });
  assert.equal(target, '/admin');
});

test('logged-in business owner who is also admin prefers /app dashboard', () => {
  const target = resolveHomeLandingRedirect({
    pathname: '/',
    search: '',
    authUser: {
      sessionId: 'sess-real-2',
      userId: 'usr-real-2',
      roles: ['BUSINESS_OWNER'],
      isPlatformAdmin: true,
    },
    ownedBusinessId: 'biz-1',
    isLoadingInitialData: false,
  });
  assert.equal(target, '/app');
});

test('explicit /intro route never redirects logged-in users', () => {
  const target = resolveHomeLandingRedirect({
    pathname: '/intro',
    search: '',
    authUser: { sessionId: 'sess-1', roles: ['BUSINESS_OWNER'] },
    ownedBusinessId: 'biz-1',
    isLoadingInitialData: false,
  });
  assert.equal(target, null);
  assert.equal(isExplicitLandingBypass('/intro', ''), true);
});

test('explicit /?landing=1 query bypasses redirect for logged-in users', () => {
  const target = resolveHomeLandingRedirect({
    pathname: '/',
    search: '?landing=1',
    authUser: { sessionId: 'sess-1', roles: ['CUSTOMER'] },
    ownedBusinessId: null,
    isLoadingInitialData: false,
  });
  assert.equal(target, null);
  assert.equal(isExplicitLandingBypass('/', '?landing=1'), true);
  assert.equal(isExplicitLandingBypass('/', '?view=landing'), true);
});

test('does not redirect while initial data is still loading', () => {
  const target = resolveHomeLandingRedirect({
    pathname: '/',
    search: '',
    authUser: { sessionId: 'sess-1', roles: ['CUSTOMER'] },
    ownedBusinessId: null,
    isLoadingInitialData: true,
  });
  assert.equal(target, null);
});

test('resolveLandingPanelShortcut returns accurate label and destination', () => {
  assert.deepEqual(
    resolveLandingPanelShortcut(
      { sessionId: 'sess-biz', roles: ['BUSINESS_OWNER'] },
      'biz-7'
    ),
    { to: '/app', label: 'ورود به پیشخوان', roleKind: 'BUSINESS' }
  );
  assert.deepEqual(
    resolveLandingPanelShortcut(
      { sessionId: 'sess-cust', roles: ['CUSTOMER'] },
      null
    ),
    { to: '/me', label: 'صفحه من', roleKind: 'CUSTOMER' }
  );
  assert.equal(isBusinessAccountUser(null, 'biz-1'), false);
});

test('guest visitor on / stays on intro even when stale customer registration drafts exist', () => {
  for (const step of ['PHONE', 'PROFILE', 'OTP', 'AVATAR'] as const) {
    const target = resolveHomeLandingRedirect({
      pathname: '/',
      search: '',
      authUser: null,
      isLoadingInitialData: false,
      customerAuthDraft: {
        step,
        phoneInput: '09123456789',
        normalizedPhone: '09123456789',
        updatedAtMs: 1000,
      },
    });
    assert.equal(target, null);
  }
});

test('guest or logged-out user on / stays on intro even when stale business registration or onboarding progress exists', () => {
  for (const registerStep of ['PHONE', 'OTP', 'INTRO'] as const) {
    const target = resolveHomeLandingRedirect({
      pathname: '/',
      search: '',
      authUser: null,
      isLoadingInitialData: false,
      onboardingProgress: {
        phase: 'REGISTER',
        registerStep,
        wizardStage: 'WELCOME',
        phone: '09131112233',
        updatedAtMs: 2000,
      },
    });
    assert.equal(target, null);
  }

  const onboardingDraftTarget = resolveHomeLandingRedirect({
    pathname: '/',
    search: '',
    authUser: null,
    isLoadingInitialData: false,
    onboardingProgress: {
      phase: 'ONBOARDING',
      registerStep: 'INTRO',
      wizardStage: 'STEP_2_SERVICES',
      phone: '09131112233',
      updatedAtMs: 3000,
    },
  });
  assert.equal(onboardingDraftTarget, null);
});

test('logged-in regular customer on / always goes to /me even if stale business onboarding progress exists', () => {
  const target = resolveHomeLandingRedirect({
    pathname: '/',
    search: '',
    authUser: {
      sessionId: 'sess-cust-2',
      userId: 'usr-cust-2',
      phone: '09131112233',
      roles: ['CUSTOMER'],
    },
    ownedBusinessId: null,
    isLoadingInitialData: false,
    onboardingProgress: {
      phase: 'REGISTER',
      registerStep: 'OTP',
      wizardStage: 'WELCOME',
      phone: '09131112233',
      updatedAtMs: 3000,
    },
  });
  assert.equal(target, '/me');
});

test('logged-in business owner mid-onboarding resumes /business/onboarding on / but can freely view /intro', () => {
  const rootTarget = resolveHomeLandingRedirect({
    pathname: '/',
    search: '',
    authUser: {
      sessionId: 'sess-biz-1',
      userId: 'usr-biz-1',
      phone: '09131112233',
      roles: ['CUSTOMER', 'BUSINESS_OWNER'],
    },
    ownedBusinessId: 'biz-owner-09131112233',
    ownedBusinessIsCompleted: false,
    isLoadingInitialData: false,
    onboardingProgress: {
      phase: 'ONBOARDING',
      registerStep: 'INTRO',
      wizardStage: 'STEP_2_SERVICES',
      phone: '09131112233',
      updatedAtMs: 3000,
    },
  });
  assert.equal(rootTarget, '/business/onboarding');

  const introTarget = resolveHomeLandingRedirect({
    pathname: '/intro',
    search: '',
    authUser: {
      sessionId: 'sess-biz-1',
      userId: 'usr-biz-1',
      phone: '09131112233',
      roles: ['CUSTOMER', 'BUSINESS_OWNER'],
    },
    ownedBusinessId: 'biz-owner-09131112233',
    ownedBusinessIsCompleted: false,
    isLoadingInitialData: false,
  });
  assert.equal(introTarget, null);
});

test('logged-in business owner after finishing celebration redirects directly to /app', () => {
  const target = resolveHomeLandingRedirect({
    pathname: '/',
    search: '',
    authUser: {
      sessionId: 'sess-biz-1',
      userId: 'usr-biz-1',
      phone: '09131112233',
      roles: ['CUSTOMER', 'BUSINESS_OWNER'],
    },
    ownedBusinessId: 'biz-owner-09131112233',
    ownedBusinessIsCompleted: true,
    isLoadingInitialData: false,
    onboardingProgress: {
      phase: 'COMPLETED',
      registerStep: 'INTRO',
      wizardStage: 'CELEBRATION',
      phone: '09131112233',
      updatedAtMs: 4000,
    },
  });
  assert.equal(target, '/app');
});

test('already-completed business owner ignores stale onboarding progress from any phone', () => {
  const target = resolveHomeLandingRedirect({
    pathname: '/',
    search: '',
    authUser: {
      sessionId: 'sess-biz-2',
      userId: 'usr-biz-2',
      phone: '09139998877',
      roles: ['BUSINESS_OWNER'],
    },
    ownedBusinessId: 'biz-existing-2',
    ownedBusinessIsCompleted: true,
    isLoadingInitialData: false,
    onboardingProgress: {
      phase: 'ONBOARDING',
      registerStep: 'INTRO',
      wizardStage: 'STEP_1_ENVIRONMENT',
      phone: '09139998877',
      updatedAtMs: 2500,
    },
  });
  assert.equal(target, '/app');
});

test('guest with both stale customer and business drafts still stays on intro', () => {
  const target = resolveHomeLandingRedirect({
    pathname: '/',
    search: '',
    authUser: null,
    isLoadingInitialData: false,
    onboardingProgress: {
      phase: 'REGISTER',
      registerStep: 'OTP',
      wizardStage: 'WELCOME',
      updatedAtMs: 1000,
    },
    customerAuthDraft: {
      step: 'PROFILE',
      normalizedPhone: '09123456789',
      updatedAtMs: 5000,
    },
  });
  assert.equal(target, null);
});

test('shouldDelegateToUnifiedAuthCard routes /admin, /app, mode=login, and business routes to unified auth card', () => {
  assert.equal(shouldDelegateToUnifiedAuthCard(''), false);
  assert.equal(shouldDelegateToUnifiedAuthCard('?redirect=%2Fme'), false);
  assert.equal(shouldDelegateToUnifiedAuthCard('?redirect=%2Fadmin'), true);
  assert.equal(shouldDelegateToUnifiedAuthCard('?redirect=%2Fapp'), true);
  assert.equal(shouldDelegateToUnifiedAuthCard('?mode=login'), true);
  assert.equal(shouldDelegateToUnifiedAuthCard('?role=BUSINESS_OWNER'), true);
  assert.equal(shouldDelegateToUnifiedAuthCard('?inviteHost=nikoo-salon'), true);
});

test('resolvePostAuthDestination prioritizes /admin for platform admins even if generic /app redirect is passed', () => {
  assert.equal(
    resolvePostAuthDestination({
      redirectTo: '/app',
      isPlatformAdmin: true,
      isBusinessOwner: true,
    }),
    '/admin'
  );
  assert.equal(
    resolvePostAuthDestination({
      redirectTo: '/admin?tab=financial',
      isPlatformAdmin: true,
    }),
    '/admin?tab=financial'
  );
  assert.equal(
    resolvePostAuthDestination({
      redirectTo: '',
      isPlatformAdmin: false,
      isBusinessOwner: true,
    }),
    '/app'
  );
  assert.equal(
    resolvePostAuthDestination({
      redirectTo: '/me',
      isPlatformAdmin: false,
      isBusinessOwner: false,
    }),
    '/me'
  );
});


