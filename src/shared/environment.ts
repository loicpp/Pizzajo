/// <reference types="vite/client" />

export function resolveEnvironment(mode: string) {
  switch (mode) {
    case 'production':
      return { releases: 'catalog_releases', announcements: 'announcements', label: '' };
    case 'preprod':
      return { releases: 'preprod_catalog_releases', announcements: 'preprod_announcements', label: 'Préproduction' };
    case 'development':
    case 'test':
      return { releases: 'dev_catalog_releases', announcements: 'dev_announcements', label: 'Développement' };
    default:
      throw new Error(`Environnement Firebase inconnu : ${mode}`);
  }
}

const environment = resolveEnvironment(import.meta.env.MODE);
export const environmentLabel = environment.label;
export const releasesCollection = environment.releases;
export const announcementsCollection = environment.announcements;
