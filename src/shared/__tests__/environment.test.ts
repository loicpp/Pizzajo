import { expect, it } from 'vitest';
import { resolveEnvironment } from '../environment';

it.each([
  ['production', ''],
  ['preprod', 'preprod_'],
  ['development', 'dev_'],
  ['test', 'dev_'],
])('sélectionne les collections de %s', (mode, prefix) => {
  const env = resolveEnvironment(mode);
  expect(env.releases).toBe(`${prefix}catalog_releases`);
  expect(env.announcements).toBe(`${prefix}announcements`);
});

it('refuse un mode inconnu sans revenir en production', () => {
  expect(() => resolveEnvironment('preprd')).toThrow();
});
