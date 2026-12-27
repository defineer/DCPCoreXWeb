import { describe, expect, it } from 'vitest';
import coreTr from '@/locales/core/tr-TR.json';
import coreEn from '@/locales/core/en-US.json';
import uiTr from '@/locales/ui/tr-TR.json';
import uiEn from '@/locales/ui/en-US.json';

function fields(value: string, key: string) {
  const names = new Set<string>();
  for (const token of value.matchAll(/\{\{|\}\}|\{([a-z][a-zA-Z0-9]*)\}|[{}]/g)) {
    expect.soft(token[0].length, key).toBeGreaterThan(1);
    if (token[1]) names.add(token[1]);
  }
  return names;
}

function checkCatalog(owner: string, primary: Record<string, string>, english: Record<string, string>) {
  describe(owner, () => {
    it('provides a Turkish fallback for every English key', () => {
      expect(Object.keys(english).length).toBeGreaterThan(0);
      expect(Object.keys(english).filter(key => !Object.hasOwn(primary, key))).toEqual([]);
    });

    it('uses matching named placeholders in translations', () => {
      for (const [key, value] of Object.entries(primary)) {
        expect.soft(key.trim()).not.toBe('');
        const expected = fields(value, 'tr-TR ' + key);
        if (Object.hasOwn(english, key)) {
          expect.soft(fields(english[key], 'en-US ' + key), key).toEqual(expected);
        }
      }
    });
  });
}

checkCatalog('Core', coreTr, coreEn);
checkCatalog('UI', uiTr, uiEn);
