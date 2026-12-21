import { StrictMode, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { environmentLabel } from '../shared/environment';
import '../styles.css';
import { DEFAULT_CATALOG } from '../shared/defaultCatalog';
import { fetchActiveAnnouncements, fetchActivePublicCatalog } from '../shared/firebase';
import { computeOpenStatus } from '../shared/scheduleUtils';
import { evaluateLiveSiteStatuses } from '../shared/statusEngine';
import type { AnnouncementRecord, CatalogData } from '../shared/types';
import { AnnouncementsBar } from './components/AnnouncementsBar';
import {
  Footer,
  GallerySection,
  ReviewsSection,
  ScheduleContactSection,
  StorySection,
} from './components/ContentSections';
import { DistributorSection } from './components/DistributorSection';
import { HeroSection } from './components/HeroSection';
import { MenuSection } from './components/MenuSection';
import { Navbar } from './components/Navbar';

export function PublicApp() {
  const [catalog, setCatalog] = useState<CatalogData>(DEFAULT_CATALOG);
  const [announcements, setAnnouncements] = useState<AnnouncementRecord[]>([]);
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    let active = true;

    async function loadLiveContent() {
      const [release, activeNotices] = await Promise.all([
        fetchActivePublicCatalog(),
        fetchActiveAnnouncements(),
      ]);
      if (!active) return;
      if (release?.catalog) {
        setCatalog(release.catalog);
      }
      setAnnouncements(activeNotices);
    }

    void loadLiveContent();

    const timer = window.setInterval(() => {
      setNow(new Date());
      void loadLiveContent();
    }, 60_000);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  const evaluatedStatuses = useMemo(
    () =>
      evaluateLiveSiteStatuses({
        announcements,
        openHolidays: catalog.generalInfo.openHolidays,
        phone: catalog.generalInfo.contact.phone,
        nowDate: now,
      }),
    [announcements, catalog.generalInfo.openHolidays, catalog.generalInfo.contact.phone, now]
  );

  const openStatus = useMemo(
    () =>
      computeOpenStatus(
        catalog.generalInfo.schedule,
        {
          isPizzeriaExceptionallyClosedToday: evaluatedStatuses.isPizzeriaExceptionallyClosedToday,
          activeClosureTitle: evaluatedStatuses.activeClosureTitle,
          isOpenHolidayToday: evaluatedStatuses.isOpenHolidayToday,
          openHolidayTodayLabel: evaluatedStatuses.openHolidayTodayLabel,
          openHolidayTodayLunch: evaluatedStatuses.openHolidayTodayLunch,
          openHolidayTodayDinner: evaluatedStatuses.openHolidayTodayDinner,
          isSpecialHoursToday: evaluatedStatuses.isSpecialHoursToday,
          specialHoursTodayLabel: evaluatedStatuses.specialHoursTodayLabel,
          specialHoursTodayLunch: evaluatedStatuses.specialHoursTodayLunch,
          specialHoursTodayDinner: evaluatedStatuses.specialHoursTodayDinner,
        },
        now
      ),
    [catalog.generalInfo.schedule, evaluatedStatuses, now]
  );

  return (
    <div id="accueil" className="public-site min-h-screen flex flex-col [--nav-height:4.25rem] lg:[--nav-height:3.75rem]">
      {/* La Navbar seule occupe le flux ; AnnouncementsBar flotte juste en dessous en overlay pour ne jamais décaler la page à la fermeture */}
      <div className="sticky top-0 z-40 relative">
        <Navbar phone={catalog.generalInfo.contact.phone} />
        <div className="absolute top-full inset-x-0 z-40">
          <AnnouncementsBar banners={evaluatedStatuses.banners} />
        </div>
      </div>

      <main className="flex-1">
        <HeroSection
          openStatus={openStatus}
          distributorStatusMode={evaluatedStatuses.distributorStatusMode}
          distributorStatusText={evaluatedStatuses.distributorStatusText}
          maintenanceMessage={evaluatedStatuses.distributorMaintenanceMessage}
        />
        <MenuSection catalog={catalog} />
        <DistributorSection
          statusMode={evaluatedStatuses.distributorStatusMode}
          statusText={evaluatedStatuses.distributorStatusText}
          maintenanceMessage={evaluatedStatuses.distributorMaintenanceMessage}
        />
        <GallerySection />
        <ReviewsSection uuid={catalog.generalInfo.contact.googleReviewsUuid} />
        <ScheduleContactSection
          schedule={catalog.generalInfo.schedule}
          contact={catalog.generalInfo.contact}
          currentDayIndex={openStatus.currentDayIndex}
          upcomingOpenHolidays={evaluatedStatuses.upcomingOpenHolidays}
          upcomingSpecialHours={evaluatedStatuses.upcomingSpecialHours}
          upcomingClosuresByDayIndex={evaluatedStatuses.upcomingClosuresByDayIndex}
        />
        <StorySection />
      </main>

      <Footer contact={catalog.generalInfo.contact} />
    </div>
  );
}

const publicRootEl = document.getElementById('root');
if (publicRootEl) {
  createRoot(publicRootEl).render(
    <StrictMode>
      {environmentLabel && <div className="pointer-events-none fixed bottom-1 left-1 z-50 rounded bg-amber-300 px-2 text-xs font-bold text-stone-900">{environmentLabel}</div>}
      <PublicApp />
    </StrictMode>
  );
}
