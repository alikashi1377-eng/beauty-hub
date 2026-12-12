import assert from 'node:assert/strict';
import test from 'node:test';
import {
  checkBusinessSlugAvailability,
  clearOnboardingProgressStorage,
  isValidFullName,
  normalizeFullName,
  ONBOARDING_SERVICE_CATEGORIES,
  queryParamToWizardStage,
  readOnboardingProgressFromStorage,
  sanitizeBusinessSlugInput,
  saveOnboardingProgressToStorage,
  TIMETO_ONBOARDING_PRESET_KITS,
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

