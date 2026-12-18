import { expect, it } from 'vitest';
import { emailSuggestions, emailTypo } from './emailSuggestions';

it('offers the common endings after the @ and narrows as the person types', () => {
  expect(emailSuggestions('ana')).toEqual([]);
  expect(emailSuggestions('ana@')).toHaveLength(5);
  expect(emailSuggestions('ana@g')).toEqual(['ana@gmail.com']);
  expect(emailSuggestions('ana@gmail.com')).toEqual([]);
  expect(emailSuggestions('ana@empresa.com')).toEqual([]);
});

it('notices common typos', () => {
  expect(emailTypo('ana@gmial.com')).toBe('ana@gmail.com');
  expect(emailTypo('ana@empresa.com')).toBeUndefined();
});
