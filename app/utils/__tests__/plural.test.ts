import { pluralForm } from '../plural';

test('Polish forms follow the one / few / many rule', () => {
  expect(pluralForm('pl', 1)).toBe('One');
  expect(pluralForm('pl', 2)).toBe('Few');
  expect(pluralForm('pl', 4)).toBe('Few');
  expect(pluralForm('pl', 5)).toBe('Many');
  expect(pluralForm('pl', 12)).toBe('Many');
  expect(pluralForm('pl', 14)).toBe('Many');
  expect(pluralForm('pl', 22)).toBe('Few');
  expect(pluralForm('pl', 25)).toBe('Many');
  expect(pluralForm('pl', 0)).toBe('Many');
});

test('English has one and other', () => {
  expect(pluralForm('en', 1)).toBe('One');
  expect(pluralForm('en', 0)).toBe('Other');
  expect(pluralForm('en', 25)).toBe('Other');
});
