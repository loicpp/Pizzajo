import { StrictMode, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createRoot } from 'react-dom/client';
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
import { MobileActionDock, Navbar } from './components/Navbar';

function PublicApp() {
  const [catalog, setCatalog] = useState<CatalogData>(DEFAULT_CATALOG);
  const [announcements, setAnnouncements] = useState<AnnouncementRecord[]>([]);
  const [now, setNow] = useState<Date>(() => new Date());
  const stickyHeaderRef = useRef<HTMLDivElement | null>(null);
  const [stickyHeaderHeight, setStickyHeaderHeight] = useState<number>(61);

  useEffect(() => {
    let active = true;
    const loadLiveContent = async () => {
      const [catRes, notices] = await Promise.all([
        fetchActivePublicCatalog(),
        fetchActiveAnnouncements(),
      ]);
      if (!active) return;
      setCatalog(catRes.catalog);
      setAnnouncements(notices);
    };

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
        },
        now
      ),
    [catalog.generalInfo.schedule, evaluatedStatuses, now]
  );

  useEffect(() => {
    const el = stickyHeaderRef.current;
    if (!el) return;
    const updateHeight = () => setStickyHeaderHeight(el.getBoundingClientRect().height);
    updateHeight();
    const ro = new ResizeObserver(updateHeight);
    ro.observe(el);
    return () => ro.disconnect();
  }, [evaluatedStatuses.banners.length]);

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ '--sticky-header-h': `${stickyHeaderHeight}px` } as CSSProperties}
    >
      <div ref={stickyHeaderRef} className="sticky top-0 z-40">
        <Navbar phone={catalog.generalInfo.contact.phone} />
        <AnnouncementsBar banners={evaluatedStatuses.banners} />
      </div>

      <main className="flex-1">
        <HeroSection generalInfo={catalog.generalInfo} openStatus={openStatus} />
        <MenuSection catalog={catalog} />
        <DistributorSection
          statusMode={evaluatedStatuses.distributorStatusMode}
          statusText={evaluatedStatuses.distributorStatusText}
        />
        <GallerySection />
        <StorySection />
        <ReviewsSection uuid={catalog.generalInfo.contact.googleReviewsUuid} />
        <ScheduleContactSection
          schedule={catalog.generalInfo.schedule}
          contact={catalog.generalInfo.contact}
          currentDayIndex={openStatus.currentDayIndex}
          upcomingOpenHolidays={evaluatedStatuses.upcomingOpenHolidays}
        />
      </main>

      <Footer contact={catalog.generalInfo.contact} />
      <MobileActionDock phone={catalog.generalInfo.contact.phone} />
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PublicApp />
  </StrictMode>
);
