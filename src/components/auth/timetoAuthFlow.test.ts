import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyOtpDigitChange,
  extractOtpDigitsFromInput,
} from './timetoAuthFlow';

test('extractOtpDigitsFromInput parses clean, spaced, hyphenated, and Persian/Arabic SMS OTP strings', () => {
  assert.equal(extractOtpDigitsFromInput('123456'), '123456');
  assert.equal(extractOtpDigitsFromInput('۱۲۳۴۵۶'), '123456');
  assert.equal(extractOtpDigitsFromInput('١٢٣ ٤٥٦'), '123456');
  assert.equal(extractOtpDigitsFromInput('123-456'), '123456');
  assert.equal(
    extractOtpDigitsFromInput('\u200fکد تایید تایم‌تو: ۱۲۳ ۴۵۶ (اعتبار ۲ دقیقه)'),
    '123456'
  );
  assert.equal(
    extractOtpDigitsFromInput('کد ورود شما به Timeto: 849201 است. ۲ دقیقه اعتبار'),
    '849201'
  );
});

test('extractOtpDigitsFromInput supports partial manual typing cleanly', () => {
  assert.equal(extractOtpDigitsFromInput('۴۵'), '45');
  assert.equal(extractOtpDigitsFromInput(''), '');
  assert.equal(extractOtpDigitsFromInput('abc'), '');
});

test('applyOtpDigitChange fills all 6 boxes when full SMS OTP is pasted or autofilled', () => {
  const res = applyOtpDigitChange(['', '', '', '', '', ''], 0, 'کد شما: ۹۸۷ ۶۵۴');
  assert.deepEqual(res.digits, ['9', '8', '7', '6', '5', '4']);
  assert.equal(res.completedCode, '987654');
});
