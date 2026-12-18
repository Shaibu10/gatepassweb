export type PassStatus = 'VALID' | 'EXPIRING_SOON' | 'EXPIRED';

export type StatusFilter = 'ALL' | 'VALID' | 'EXPIRING_SOON' | 'EXPIRED';

export type DateFilterMode = 'EXACT_DATE' | 'ON_OR_BEFORE';

export type SortOrder = 'SOONEST_EXPIRY' | 'RECENTLY_UPDATED' | 'PLATE_ASC';

export type SearchFieldFilter = 'ALL' | 'LICENSE_NUMBER' | 'PLATE' | 'DRIVER_NAME';

export type PhotoFilter = 'ALL' | 'WITH_PHOTO' | 'NO_PHOTO';

export type StickerPhysicalSizeKey = 'MOTORBIKE_COMPACT' | 'CAR_WINDSHIELD' | 'LARGE_FLEET';

export interface StickerSizeSpec {
  key: StickerPhysicalSizeKey;
  title: string;
  widthMm: number;
  heightMm: number;
  columnsOnA4: number;
  rowsOnA4: number;
  passesPerPage: number;
  aspectRatio: number;
  dimensionsLabel: string;
  sheetSummaryLabel: string;
}

export const STICKER_SIZES: Record<StickerPhysicalSizeKey, StickerSizeSpec> = {
  MOTORBIKE_COMPACT: {
    key: 'MOTORBIKE_COMPACT',
    title: 'Motorbike / Compact',
    widthMm: 70,
    heightMm: 75,
    columnsOnA4: 2,
    rowsOnA4: 3,
    passesPerPage: 6,
    aspectRatio: 70 / 75,
    dimensionsLabel: '70 × 75 mm (2.76" × 2.95")',
    sheetSummaryLabel: 'Motorbike / Compact • 70×75 mm (6/page)',
  },
  CAR_WINDSHIELD: {
    key: 'CAR_WINDSHIELD',
    title: 'Car Windshield',
    widthMm: 85,
    heightMm: 90,
    columnsOnA4: 2,
    rowsOnA4: 2,
    passesPerPage: 4,
    aspectRatio: 85 / 90,
    dimensionsLabel: '85 × 90 mm (3.35" × 3.54")',
    sheetSummaryLabel: 'Car Windshield • 85×90 mm (4/page)',
  },
  LARGE_FLEET: {
    key: 'LARGE_FLEET',
    title: 'Large Fleet Pass',
    widthMm: 100,
    heightMm: 106,
    columnsOnA4: 1,
    rowsOnA4: 2,
    passesPerPage: 2,
    aspectRatio: 100 / 106,
    dimensionsLabel: '100 × 106 mm (3.94" × 4.17")',
    sheetSummaryLabel: 'Large Fleet Pass • 100×106 mm (2/page)',
  },
};

export const STICKER_SIZE_LIST: StickerSizeSpec[] = [
  STICKER_SIZES.MOTORBIKE_COMPACT,
  STICKER_SIZES.CAR_WINDSHIELD,
  STICKER_SIZES.LARGE_FLEET,
];

export const DEFAULT_INSTITUTION_NAME = 'UMaT';
export const DEFAULT_CAMPUS_SUBTITLE = 'ESSIKADO CAMPUS\n(SEKONDI TAKORADI)';

export interface InstitutionSettings {
  institutionName: string;
  campusSubtitle: string;
  customLogoPath: string | null;
  stickerSize: StickerPhysicalSizeKey;
}

export const DEFAULT_INSTITUTION_SETTINGS: InstitutionSettings = {
  institutionName: DEFAULT_INSTITUTION_NAME,
  campusSubtitle: DEFAULT_CAMPUS_SUBTITLE,
  customLogoPath: null,
  stickerSize: 'MOTORBIKE_COMPACT',
};

export interface VehicleRecord {
  id: number;
  driverName: string;
  licensePlate: string;
  licensePlateNormalized: string;
  registrationDateIso: string;
  expirationDateIso: string;
  driverLicenseNumber: string;
  driverLicenseNormalized: string;
  phoneNumber: string;
  stationLocation: string;
  internalRegCode: string;
  vehicleType: string;
  vehicleImagePath: string | null;
  createdAtMillis: number;
  updatedAtMillis: number;
}

export interface ParsedQrPayload {
  rawText: string;
  licensePlate: string | null;
  driverName: string | null;
  internalRegCode: string | null;
  isStructuredSticker: boolean;
}

export type VerificationResult =
  | {
      type: 'verified';
      record: VehicleRecord;
      status: PassStatus;
      daysRemaining: number;
      parsedQr: ParsedQrPayload;
      nameMismatchWarning: boolean;
    }
  | {
      type: 'not_found';
      query: string;
      parsedQr: ParsedQrPayload;
    };

export interface RecentScanEntry {
  rawQuery: string;
  label: string;
  isFound: boolean;
  status: PassStatus | null;
  timestampMillis: number;
}

export interface RegistryStats {
  total: number;
  valid: number;
  expiringSoon: number;
  expired: number;
  withPhoto: number;
}

export interface RegistryFilterState {
  searchQuery: string;
  searchField: SearchFieldFilter;
  statusFilter: StatusFilter;
  photoFilter: PhotoFilter;
  vehicleTypeFilter: string | null;
  expirationDateFilterIso: string | null;
  dateFilterMode: DateFilterMode;
  sortOrder: SortOrder;
}

export interface RegistrationPrefill {
  existingRecordId: number | null;
  driverName: string;
  licensePlate: string;
  driverLicenseNumber: string;
  phoneNumber: string;
  stationLocation: string;
  vehicleType: string;
  registrationDateIso: string;
  expirationDateIso: string;
  internalRegCode: string;
  vehicleImagePath: string | null;
}

export interface ImportedDriverRow {
  driverName: string;
  licensePlate: string;
  driverLicenseNumber: string;
  phoneNumber: string;
  stationLocation: string;
  vehicleType: string;
  registrationDateIso: string;
  expirationDateIso: string;
  internalRegCode: string;
  vehicleImagePath: string | null;
}

export interface CsvParseResult {
  validRows: ImportedDriverRow[];
  errors: string[];
  totalDataRows: number;
}

export interface BulkImportOutcome {
  insertedCount: number;
  updatedCount: number;
  parseErrors: string[];
  totalDataRows: number;
}

export type RestoreMode = 'MERGE' | 'REPLACE_ALL';

export interface BackupRecordEntry {
  driverName: string;
  licensePlate: string;
  registrationDateIso: string;
  expirationDateIso: string;
  driverLicenseNumber: string;
  phoneNumber: string;
  stationLocation: string;
  internalRegCode: string;
  vehicleType: string;
  imageFileName: string | null;
  createdAtMillis: number;
  updatedAtMillis: number;
}

export interface BackupArchivePreview {
  schemaVersion: number;
  createdAtIso: string;
  records: BackupRecordEntry[];
  photoDataUrlsByName: Record<string, string>;
}

export interface RestoreOutcome {
  mode: RestoreMode;
  insertedCount: number;
  updatedCount: number;
  restoredPhotoCount: number;
}

export const VEHICLE_TYPE_PRESETS = [
  'Motorbike',
  'Tricycle',
  'Sedan',
  'SUV',
  'Pickup',
  'Van',
  'Bus',
  'Truck',
] as const;

export function resolveInstitutionTitle(settings: InstitutionSettings, fallbackStation = ''): string {
  const name = settings.institutionName.trim();
  if (name) return name;
  const fallback = fallbackStation.trim();
  return fallback || DEFAULT_INSTITUTION_NAME;
}

export function resolveSubtitleLines(settings: InstitutionSettings): string[] {
  return settings.campusSubtitle
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}
