export type IngredientCategory =
  | 'base'
  | 'fromage'
  | 'viande'
  | 'poisson'
  | 'legume'
  | 'sauce_autre';

export interface IngredientItem {
  id: string;
  name: string;
  category: IngredientCategory;
  isVegetarian: boolean;
}

export interface CategoryItem {
  id: string;
  name: string;
  description: string;
  order: number;
}

export type PizzaBase = 'tomate' | 'creme' | 'au_choix';

export interface PizzaItem {
  id: string;
  name: string;
  categoryId: string;
  base: PizzaBase;
  ingredientIds: string[];
  customIngredientsNote: string;
  priceCents: number;
  badge: string;
  order: number;
}

export interface TrayItem {
  id: string;
  name: string;
  priceCents: number;
}

export interface TraysInfo {
  items: TrayItem[];
}

export type DistributorStatusMode = 'available' | 'maintenance' | 'closed';

export interface TimeSlot {
  open: string; // "HH:MM"
  close: string; // "HH:MM"
}

export interface DaySchedule {
  dayIndex: number; // 1 = Lundi ... 7 = Dimanche
  dayName: string;
  closed: boolean;
  lunch: TimeSlot | null;
  dinner: TimeSlot | null;
}

export interface ContactInfo {
  phone: string;
  addressLine1: string;
  addressLine2: string;
  mapsEmbedUrl: string;
  mapsDirectionsUrl: string;
  googleReviewsUuid: string;
}

export type FrenchHolidayId =
  | 'jour-de-lan'
  | 'lundi-de-paques'
  | 'fete-du-travail'
  | 'victoire-1945'
  | 'ascension'
  | 'lundi-de-pentecote'
  | 'fete-nationale'
  | 'assomption'
  | 'toussaint'
  | 'armistice-1918'
  | 'noel';

export interface GeneralInfo {
  pizzaDiameterCm: number;
  cheeseBlendText: string;
  meatCheeseExtraCents: number;
  otherExtraCents: number;
  traysInfo: TraysInfo;
  schedule: DaySchedule[];
  openHolidays: FrenchHolidayId[];
  contact: ContactInfo;
}

export interface CatalogData {
  categories: CategoryItem[];
  ingredients: IngredientItem[];
  pizzas: PizzaItem[];
  generalInfo: GeneralInfo;
}

export type ReleaseStatus = 'published' | 'cancelled' | 'archived';

export interface CatalogReleaseRecord {
  id: string;
  versionNumber: number;
  status: ReleaseStatus;
  effectiveAtMs: number;
  createdAtMs: number;
  updatedAtMs: number;
  createdByUid: string;
  changeSummary: string;
  restoredFromVersion: number;
  catalog: CatalogData;
}

export type AnnouncementKind = 'closure' | 'distributor_state' | 'custom_info' | 'special_hours';
export type CustomAnnouncementStyle = 'info' | 'highlight' | 'warning' | 'positive';
export type DistributorAnnouncementState = 'maintenance' | 'available_notice';

export interface AnnouncementInput {
  kind: AnnouncementKind;
  startDate: string; // "YYYY-MM-DD"
  endDate: string; // "YYYY-MM-DD"
  // Pour 'closure'
  redirectToDistributor: boolean;
  announceDaysBefore: number; // 0..10
  // Pour 'distributor_state'
  distributorState: DistributorAnnouncementState | '';
  // Pour 'custom_info'
  style: CustomAnnouncementStyle;
  title: string;
  message: string;
}

export interface AnnouncementRecord extends AnnouncementInput {
  id: string;
  startsAtMs: number;
  endsAtMs: number;
  createdAtMs: number;
  updatedAtMs: number;
  createdByUid: string;
}
