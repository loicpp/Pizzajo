import { expect, it } from 'vitest';
import { resolveEnvironment } from '../environment';

it.each([
  ['production', ''],
  ['preprod', 'Préproduction'],
  ['development', 'Développement'],
  ['test', 'Développement'],
])('sélectionne les collections de %s', (mode, label) => {
  const env = resolveEnvironment(mode);
  expect(env.label).toBe(label);
  expect(env.releases).toBe('catalog_releases');
  expect(env.announcements).toBe('announcements');
});

it('refuse un mode inconnu sans revenir en production', () => {
  expect(() => resolveEnvironment('preprd')).toThrow();
});
