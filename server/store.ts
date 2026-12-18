import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_INSTITUTION_SETTINGS,
  type BackupRecordEntry,
  type BulkImportOutcome,
  type ImportedDriverRow,
  type InstitutionSettings,
  type RestoreMode,
  type RestoreOutcome,
  type StickerPhysicalSizeKey,
  type VehicleRecord,
  type VerificationResult,
} from '../src/types/gatepass.ts';
import {
  addOneYearIso,
  daysUntilExpiration,
  evaluatePassStatus,
  todayIso,
} from '../src/utils/dateUtils.ts';
import {
  compactPlate,
  normalizeLicenseNumber,
  normalizePlate,
  parseStickerQr,
} from '../src/utils/qrStickerParser.ts';

interface PersistedDatabase {
  nextId: number;
  records: VehicleRecord[];
  settings: InstitutionSettings;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'gatepass-db.json');

function ensureDirs(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

function loadInitialDb(): PersistedDatabase {
  ensureDirs();
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedDatabase>;
      return {
        nextId: typeof parsed.nextId === 'number' && parsed.nextId > 0 ? parsed.nextId : 1,
        records: Array.isArray(parsed.records) ? parsed.records : [],
        settings: {
          ...DEFAULT_INSTITUTION_SETTINGS,
          ...(parsed.settings ?? {}),
        },
      };
    } catch {
      // Fall back to fresh DB if file is corrupt
    }
  }
  return {
    nextId: 1,
    records: [],
    settings: { ...DEFAULT_INSTITUTION_SETTINGS },
  };
}

let db: PersistedDatabase = loadInitialDb();

function persistDb(): void {
  ensureDirs();
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

export function getUploadsDir(): string {
  ensureDirs();
  return UPLOADS_DIR;
}

export function isValidUploadFilename(name: string): boolean {
  return /^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/i.test(name);
}

function saveDataUrlImage(dataUrl: string, prefix: 'veh_' | 'logo_'): string | null {
  const match = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/i.exec(dataUrl.trim());
  if (!match) return null;
  const rawExt = match[1].toLowerCase();
  const ext = rawExt === 'jpeg' ? 'jpg' : rawExt;
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0 || buffer.length > 10 * 1024 * 1024) return null;
  ensureDirs();
  const filename = `${prefix}${crypto.randomUUID()}.${ext}`;
  fs.writeFileSync(path.join(UPLOADS_DIR, filename), buffer);
  return `/api/uploads/${filename}`;
}

function deleteManagedUpload(imagePath: string | null | undefined, expectedPrefix: 'veh_' | 'logo_'): void {
  if (!imagePath || !imagePath.startsWith('/api/uploads/')) return;
  const filename = imagePath.slice('/api/uploads/'.length);
  if (!isValidUploadFilename(filename) || !filename.startsWith(expectedPrefix)) return;
  const fullPath = path.join(UPLOADS_DIR, filename);
  if (fs.existsSync(fullPath)) {
    try {
      fs.unlinkSync(fullPath);
    } catch {
      // Ignore cleanup errors
    }
  }
}

export function resolveImageInput(
  imageInput: string | null | undefined,
  prefix: 'veh_' | 'logo_',
): string | null {
  if (!imageInput || !imageInput.trim()) return null;
  const trimmed = imageInput.trim();
  if (trimmed.startsWith('data:image/')) {
    return saveDataUrlImage(trimmed, prefix);
  }
  if (trimmed.startsWith('/api/uploads/')) {
    const filename = trimmed.slice('/api/uploads/'.length);
    if (isValidUploadFilename(filename)) {
      return trimmed;
    }
  }
  return null;
}

export function getAllRecords(): VehicleRecord[] {
  return [...db.records].sort((a, b) => b.updatedAtMillis - a.updatedAtMillis);
}

export function getSettings(): InstitutionSettings {
  return { ...db.settings };
}

export function saveSettings(input: {
  institutionName: string;
  campusSubtitle: string;
  customLogoDataOrPath: string | null;
  stickerSize: StickerPhysicalSizeKey;
}): InstitutionSettings {
  const prevLogo = db.settings.customLogoPath;
  const nextLogo = resolveImageInput(input.customLogoDataOrPath, 'logo_');
  if (prevLogo && prevLogo !== nextLogo) {
    deleteManagedUpload(prevLogo, 'logo_');
  }

  db.settings = {
    institutionName: input.institutionName.trim() || DEFAULT_INSTITUTION_SETTINGS.institutionName,
    campusSubtitle: input.campusSubtitle.trim(),
    customLogoPath: nextLogo,
    stickerSize: input.stickerSize,
  };
  persistDb();
  return getSettings();
}

export function verifyQrOrQuery(rawInput: string): VerificationResult {
  const parsed = parseStickerQr(rawInput);
  const plateNorm = parsed.licensePlate ? compactPlate(parsed.licensePlate) : '';
  const code = (parsed.internalRegCode ?? '').trim();

  let found: VehicleRecord | undefined;
  if (plateNorm && code) {
    found =
      db.records.find((r) => r.internalRegCode.toUpperCase() === code.toUpperCase()) ??
      db.records.find((r) => r.licensePlateNormalized === plateNorm);
  } else if (code) {
    found = db.records.find((r) => r.internalRegCode.toUpperCase() === code.toUpperCase());
  } else if (plateNorm) {
    found = db.records.find((r) => r.licensePlateNormalized === plateNorm);
  }

  if (!found) {
    const licenseNorm = normalizeLicenseNumber(rawInput);
    if (licenseNorm) {
      found = db.records.find((r) => r.driverLicenseNormalized === licenseNorm);
    }
  }

  if (!found) {
    return {
      type: 'not_found',
      query: rawInput.trim(),
      parsedQr: parsed,
    };
  }

  const status = evaluatePassStatus(found.expirationDateIso);
  const daysRemaining = daysUntilExpiration(found.expirationDateIso);
  const nameMismatchWarning =
    Boolean(parsed.driverName && parsed.driverName.trim()) &&
    found.driverName.trim().toLowerCase() !== parsed.driverName!.trim().toLowerCase();

  return {
    type: 'verified',
    record: found,
    status,
    daysRemaining,
    parsedQr: parsed,
    nameMismatchWarning,
  };
}

export interface SaveRecordPayload {
  existingId?: number | null;
  driverName: string;
  licensePlate: string;
  registrationDateIso: string;
  expirationDateIso?: string;
  driverLicenseNumber: string;
  phoneNumber: string;
  stationLocation: string;
  internalRegCode: string;
  vehicleType: string;
  vehicleImagePath?: string | null;
}

export function saveRecord(payload: SaveRecordPayload): VehicleRecord {
  const now = Date.now();
  const cleanPlate = normalizePlate(payload.licensePlate);
  const compact = compactPlate(cleanPlate);
  const cleanCode = payload.internalRegCode.trim().toUpperCase();

  const existingById =
    payload.existingId != null ? db.records.find((r) => r.id === payload.existingId) : undefined;
  const existingByCode = db.records.find((r) => r.internalRegCode.toUpperCase() === cleanCode);
  const existingRecord = existingById ?? existingByCode;

  const targetId = existingRecord ? existingRecord.id : db.nextId++;
  const createdAt = existingRecord?.createdAtMillis ?? now;
  const previousImagePath = existingRecord?.vehicleImagePath ?? null;
  const nextImagePath = resolveImageInput(payload.vehicleImagePath, 'veh_');

  const record: VehicleRecord = {
    id: targetId,
    driverName: payload.driverName.trim(),
    licensePlate: cleanPlate,
    licensePlateNormalized: compact,
    registrationDateIso: payload.registrationDateIso,
    expirationDateIso: payload.expirationDateIso || addOneYearIso(payload.registrationDateIso),
    driverLicenseNumber: payload.driverLicenseNumber.trim().toUpperCase(),
    driverLicenseNormalized: normalizeLicenseNumber(payload.driverLicenseNumber),
    phoneNumber: payload.phoneNumber.trim(),
    stationLocation: payload.stationLocation.trim(),
    internalRegCode: cleanCode,
    vehicleType: payload.vehicleType.trim(),
    vehicleImagePath: nextImagePath,
    createdAtMillis: createdAt,
    updatedAtMillis: now,
  };

  // Enforce unique internalRegCode like Room unique index
  db.records = db.records.filter(
    (r) => r.id !== targetId && r.internalRegCode.toUpperCase() !== cleanCode,
  );
  db.records.unshift(record);

  if (previousImagePath && previousImagePath !== nextImagePath) {
    deleteManagedUpload(previousImagePath, 'veh_');
  }

  persistDb();
  return record;
}

export function renewRecordOneYear(id: number): VehicleRecord | null {
  const existing = db.records.find((r) => r.id === id);
  if (!existing) return null;
  const today = todayIso();
  const updated: VehicleRecord = {
    ...existing,
    registrationDateIso: today,
    expirationDateIso: addOneYearIso(today),
    updatedAtMillis: Date.now(),
  };
  db.records = db.records.map((r) => (r.id === id ? updated : r));
  persistDb();
  return updated;
}

export function deleteRecordById(id: number): VehicleRecord | null {
  const existing = db.records.find((r) => r.id === id);
  if (!existing) return null;
  db.records = db.records.filter((r) => r.id !== id);
  deleteManagedUpload(existing.vehicleImagePath, 'veh_');
  persistDb();
  return existing;
}

export function purgeExpiredRecords(refTodayIso: string = todayIso()): number {
  const expired = db.records.filter((r) => r.expirationDateIso < refTodayIso);
  if (expired.length === 0) return 0;
  for (const r of expired) {
    deleteManagedUpload(r.vehicleImagePath, 'veh_');
  }
  db.records = db.records.filter((r) => r.expirationDateIso >= refTodayIso);
  persistDb();
  return expired.length;
}

export function importCsvRows(
  rows: ImportedDriverRow[],
  parseErrors: string[],
  totalDataRows: number,
): BulkImportOutcome {
  let inserted = 0;
  let updated = 0;
  const now = Date.now();

  for (const row of rows) {
    const cleanPlate = normalizePlate(row.licensePlate);
    const compact = compactPlate(cleanPlate);
    const cleanCode = row.internalRegCode.trim().toUpperCase();

    const existing =
      db.records.find((r) => r.internalRegCode.toUpperCase() === cleanCode) ??
      db.records.find((r) => r.licensePlateNormalized === compact);

    const record: VehicleRecord = {
      id: existing ? existing.id : db.nextId++,
      driverName: row.driverName.trim(),
      licensePlate: cleanPlate,
      licensePlateNormalized: compact,
      registrationDateIso: row.registrationDateIso,
      expirationDateIso: row.expirationDateIso,
      driverLicenseNumber: row.driverLicenseNumber.trim().toUpperCase(),
      driverLicenseNormalized: normalizeLicenseNumber(row.driverLicenseNumber),
      phoneNumber: row.phoneNumber.trim(),
      stationLocation: row.stationLocation.trim(),
      internalRegCode: existing?.internalRegCode ?? cleanCode,
      vehicleType: row.vehicleType.trim(),
      vehicleImagePath: existing?.vehicleImagePath ?? resolveImageInput(row.vehicleImagePath, 'veh_'),
      createdAtMillis: existing?.createdAtMillis ?? now,
      updatedAtMillis: now,
    };

    db.records = db.records.filter((r) => r.id !== record.id);
    db.records.unshift(record);
    if (existing) updated++;
    else inserted++;
  }

  persistDb();
  return {
    insertedCount: inserted,
    updatedCount: updated,
    parseErrors,
    totalDataRows,
  };
}

export function restoreFromBackup(payload: {
  mode: RestoreMode;
  entries: BackupRecordEntry[];
  photoDataUrlsByName: Record<string, string>;
}): RestoreOutcome {
  const { mode, entries, photoDataUrlsByName } = payload;
  let inserted = 0;
  let updated = 0;
  let restoredPhotos = 0;

  if (mode === 'REPLACE_ALL') {
    for (const r of db.records) {
      deleteManagedUpload(r.vehicleImagePath, 'veh_');
    }
    db.records = [];
    for (const entry of entries) {
      const cleanPlate = normalizePlate(entry.licensePlate);
      const compact = compactPlate(cleanPlate);
      const cleanCode = entry.internalRegCode.trim().toUpperCase();
      const dataUrl = entry.imageFileName ? photoDataUrlsByName[entry.imageFileName] : undefined;
      const imagePath = dataUrl ? saveDataUrlImage(dataUrl, 'veh_') : null;
      if (imagePath) restoredPhotos++;

      db.records.push({
        id: db.nextId++,
        driverName: entry.driverName.trim(),
        licensePlate: cleanPlate,
        licensePlateNormalized: compact,
        registrationDateIso: entry.registrationDateIso,
        expirationDateIso: entry.expirationDateIso,
        driverLicenseNumber: entry.driverLicenseNumber.trim().toUpperCase(),
        driverLicenseNormalized: normalizeLicenseNumber(entry.driverLicenseNumber),
        phoneNumber: entry.phoneNumber.trim(),
        stationLocation: entry.stationLocation.trim(),
        internalRegCode: cleanCode,
        vehicleType: entry.vehicleType.trim(),
        vehicleImagePath: imagePath,
        createdAtMillis: entry.createdAtMillis,
        updatedAtMillis: entry.updatedAtMillis,
      });
      inserted++;
    }
  } else {
    for (const entry of entries) {
      const cleanPlate = normalizePlate(entry.licensePlate);
      const compact = compactPlate(cleanPlate);
      const cleanCode = entry.internalRegCode.trim().toUpperCase();
      const existing =
        db.records.find((r) => r.internalRegCode.toUpperCase() === cleanCode) ??
        db.records.find((r) => r.licensePlateNormalized === compact);

      const dataUrl = entry.imageFileName ? photoDataUrlsByName[entry.imageFileName] : undefined;
      const restoredImagePath = dataUrl ? saveDataUrlImage(dataUrl, 'veh_') : null;
      if (restoredImagePath) restoredPhotos++;

      const finalImagePath = restoredImagePath ?? existing?.vehicleImagePath ?? null;
      if (restoredImagePath && existing?.vehicleImagePath && existing.vehicleImagePath !== restoredImagePath) {
        deleteManagedUpload(existing.vehicleImagePath, 'veh_');
      }

      const record: VehicleRecord = {
        id: existing ? existing.id : db.nextId++,
        driverName: entry.driverName.trim(),
        licensePlate: cleanPlate,
        licensePlateNormalized: compact,
        registrationDateIso: entry.registrationDateIso,
        expirationDateIso: entry.expirationDateIso,
        driverLicenseNumber: entry.driverLicenseNumber.trim().toUpperCase(),
        driverLicenseNormalized: normalizeLicenseNumber(entry.driverLicenseNumber),
        phoneNumber: entry.phoneNumber.trim(),
        stationLocation: entry.stationLocation.trim(),
        internalRegCode: existing?.internalRegCode ?? cleanCode,
        vehicleType: entry.vehicleType.trim(),
        vehicleImagePath: finalImagePath,
        createdAtMillis: existing?.createdAtMillis ?? entry.createdAtMillis,
        updatedAtMillis: entry.updatedAtMillis,
      };

      db.records = db.records.filter((r) => r.id !== record.id);
      db.records.unshift(record);
      if (existing) updated++;
      else inserted++;
    }
  }

  persistDb();
  return {
    mode,
    insertedCount: inserted,
    updatedCount: updated,
    restoredPhotoCount: restoredPhotos,
  };
}
