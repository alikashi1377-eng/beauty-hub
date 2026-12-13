import assert from 'node:assert/strict';
import test from 'node:test';
import {
  checkBusinessSlugAvailability,
  clearOnboardingProgressStorage,
  computeOnboardingHistoryBackDelta,
  isValidFullName,
  normalizeFullName,
  ONBOARDING_SERVICE_CATEGORIES,
  queryParamToRegisterStep,
  queryParamToWizardStage,
  readOnboardingProgressFromStorage,
  reconcileOnboardingHistoryStack,
  registerStepToQueryParam,
  sanitizeBusinessSlugInput,
  saveOnboardingProgressToStorage,
  TIMETO_ONBOARDING_PRESET_KITS,
  wizardStageToQueryParam,
} from './businessOnboardingCatalog.ts';

test('sanitizeBusinessSlugInput strips @ and instagram URLs and formats clean slug', () => {
  assert.equal(sanitizeBusinessSlugInput('@Royal.Beauty_Salon'), 'royal-beauty-salon');
  assert.equal(
    sanitizeBusinessSlugInput('https://instagram.com/sara.nail.art/'),
    'sara-nail-art'
  );
  assert.equal(sanitizeBusinessSlugInput('  timeto_clinic_1  '), 'timeto-clinic-1');
});

test('checkBusinessSlugAvailability detects reserved/taken slugs and suggests an available alternative', () => {
  const existing = ['roza-beauty-clinic', 'ayra-laser-isfahan'];
  const res1 = checkBusinessSlugAvailability('sara-salon', existing);
  assert.equal(res1.isValidFormat, true);
  assert.equal(res1.isAvailable, true);

  const res2 = checkBusinessSlugAvailability('roza-beauty-clinic', existing);
  assert.equal(res2.isAvailable, false);
  assert.equal(res2.suggestion, 'roza-beauty-clinic-2');

  const res3 = checkBusinessSlugAvailability('ab', existing);
  assert.equal(res3.isValidFormat, false);
});

test('ONBOARDING_SERVICE_CATEGORIES and TIMETO_ONBOARDING_PRESET_KITS include services and addons', () => {
  assert.ok(ONBOARDING_SERVICE_CATEGORIES.length >= 12);
  const barberGroup = ONBOARDING_SERVICE_CATEGORIES.find((c) => c.id === 'men-barber');
  assert.ok(barberGroup);
  assert.ok((barberGroup.items[0].addons?.length ?? 0) >= 2);
  assert.equal(TIMETO_ONBOARDING_PRESET_KITS.length, 4);
});

test('onboarding progress persistence saves, merges, resumes, and clears safely', () => {
  const map = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
  };

  assert.equal(readOnboardingProgressFromStorage(mockStorage), null);

  saveOnboardingProgressToStorage(
    { phase: 'REGISTER', registerStep: 'INTRO', phone: '09138201042' },
    mockStorage
  );
  const loaded1 = readOnboardingProgressFromStorage(mockStorage);
  assert.equal(loaded1?.phase, 'REGISTER');
  assert.equal(loaded1?.registerStep, 'INTRO');
  assert.equal(loaded1?.phone, '09138201042');

  saveOnboardingProgressToStorage(
    { phase: 'ONBOARDING', wizardStage: 'STEP_4_HOURS' },
    mockStorage
  );
  const loaded2 = readOnboardingProgressFromStorage(mockStorage);
  assert.equal(loaded2?.phase, 'ONBOARDING');
  assert.equal(loaded2?.wizardStage, 'STEP_4_HOURS');
  assert.equal(loaded2?.phone, '09138201042');

  assert.equal(queryParamToWizardStage('step3'), 'STEP_4_HOURS');
  assert.equal(queryParamToWizardStage('step4'), 'STEP_4_HOURS');
  assert.equal(queryParamToWizardStage('unknown'), null);

  clearOnboardingProgressStorage(mockStorage);
  assert.equal(readOnboardingProgressFromStorage(mockStorage), null);
});

test('wizardStageToQueryParam and registerStepToQueryParam round-trip cleanly with query parsers', () => {
  assert.equal(wizardStageToQueryParam('WELCOME'), null);
  assert.equal(wizardStageToQueryParam('STEP_1_ENVIRONMENT'), 'step1');
  assert.equal(wizardStageToQueryParam('STEP_2_SERVICES'), 'step2');
  assert.equal(wizardStageToQueryParam('STEP_TEAM_STAFF'), 'stepteam');
  assert.equal(wizardStageToQueryParam('STEP_4_HOURS'), 'step4');
  assert.equal(wizardStageToQueryParam('STEP_5_RULES'), 'step5');
  assert.equal(wizardStageToQueryParam('STEP_6_PROFILE'), 'step6');
  assert.equal(wizardStageToQueryParam('CELEBRATION'), 'celebration');

  assert.equal(
    queryParamToWizardStage(wizardStageToQueryParam('STEP_TEAM_STAFF')),
    'STEP_TEAM_STAFF'
  );
  assert.equal(
    queryParamToWizardStage(wizardStageToQueryParam('STEP_6_PROFILE')),
    'STEP_6_PROFILE'
  );
  assert.equal(
    queryParamToWizardStage(wizardStageToQueryParam('CELEBRATION')),
    'CELEBRATION'
  );

  assert.equal(registerStepToQueryParam('PHONE'), null);
  assert.equal(registerStepToQueryParam('OTP'), 'otp');
  assert.equal(registerStepToQueryParam('INTRO'), 'intro');
  assert.equal(queryParamToRegisterStep('otp'), 'OTP');
  assert.equal(queryParamToRegisterStep('intro'), 'INTRO');
  assert.equal(queryParamToRegisterStep('phone'), 'PHONE');
  assert.equal(queryParamToRegisterStep('invalid'), null);
});

test('onboarding history stack helpers compute exact back delta and reconcile browser pop navigation', () => {
  const stack = ['WELCOME', 'STEP_1_ENVIRONMENT', 'STEP_2_SERVICES', 'STEP_4_HOURS'];
  assert.equal(computeOnboardingHistoryBackDelta(stack, 'STEP_2_SERVICES'), -1);
  assert.equal(computeOnboardingHistoryBackDelta(stack, 'WELCOME'), -3);
  assert.equal(computeOnboardingHistoryBackDelta(stack, 'STEP_4_HOURS'), null);
  assert.equal(computeOnboardingHistoryBackDelta(stack, 'STEP_5_RULES'), null);

  assert.deepEqual(
    reconcileOnboardingHistoryStack(stack, 'STEP_2_SERVICES'),
    ['WELCOME', 'STEP_1_ENVIRONMENT', 'STEP_2_SERVICES']
  );
  assert.deepEqual(
    reconcileOnboardingHistoryStack(stack, 'STEP_5_RULES'),
    ['WELCOME', 'STEP_1_ENVIRONMENT', 'STEP_2_SERVICES', 'STEP_4_HOURS', 'STEP_5_RULES']
  );
});

test('isValidFullName requires both first name and last name with valid letters', () => {
  assert.equal(normalizeFullName('  سارا    احمدی  '), 'سارا احمدی');
  assert.equal(isValidFullName('سارا احمدی'), true);
  assert.equal(isValidFullName('سید امیرحسین حسینی'), true);
  assert.equal(isValidFullName('Ali Rezaei'), true);

  assert.equal(isValidFullName(''), false);
  assert.equal(isValidFullName('سارا'), false);
  assert.equal(isValidFullName('   علی   '), false);
  assert.equal(isValidFullName('سارا ا'), false);
  assert.equal(isValidFullName('1234 5678'), false);
});


