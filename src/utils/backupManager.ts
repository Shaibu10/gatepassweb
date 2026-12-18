import JSZip from 'jszip';
import type {
  BackupArchivePreview,
  BackupRecordEntry,
  VehicleRecord,
} from '../types/gatepass';
import { addOneYearIso, parseFlexibleDateToIso, todayIso, generateInternalRegCode } from './dateUtils';

const BACKUP_SCHEMA_VERSION = 1;
const MANIFEST_ENTRY = 'manifest.json';
const IMAGES_PREFIX = 'images/';

export async function createBackupZipBlob(records: VehicleRecord[]): Promise<Blob> {
  const zip = new JSZip();
  const usedNames = new Set<string>();
  const manifestRecords: BackupRecordEntry[] = [];

  for (let i = 0; i < records.length; i++) {
    const record = records[i];
    let imageFileName: string | null = null;

    if (record.vehicleImagePath) {
      try {
        const res = await fetch(record.vehicleImagePath);
        if (res.ok) {
          const blob = await res.blob();
          const ext = blob.type.includes('png') ? 'png' : 'jpg';
          const safeCode = record.internalRegCode.replace(/[^A-Za-z0-9_-]/g, '_');
          let candidate = `${safeCode}_${i + 1}.${ext}`;
          while (usedNames.has(candidate)) {
            candidate = `${safeCode}_${i + 1}_${usedNames.size}.${ext}`;
          }
          usedNames.add(candidate);
          zip.file(`${IMAGES_PREFIX}${candidate}`, blob);
          imageFileName = candidate;
        }
      } catch {
        // Skip missing or unreachable image
      }
    }

    manifestRecords.push({
      driverName: record.driverName,
      licensePlate: record.licensePlate,
      registrationDateIso: record.registrationDateIso,
      expirationDateIso: record.expirationDateIso,
      driverLicenseNumber: record.driverLicenseNumber,
      phoneNumber: record.phoneNumber,
      stationLocation: record.stationLocation,
      internalRegCode: record.internalRegCode,
      vehicleType: record.vehicleType,
      imageFileName,
      createdAtMillis: record.createdAtMillis,
      updatedAtMillis: record.updatedAtMillis,
    });
  }

  const manifest = {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    createdAtIso: todayIso(),
    recordCount: manifestRecords.length,
    records: manifestRecords,
  };

  zip.file(MANIFEST_ENTRY, JSON.stringify(manifest, null, 2));
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
}

function isSafeZipEntryName(name: string): boolean {
  if (!name.trim() || name.startsWith('/') || name.includes('\\') || name.includes('..')) {
    return false;
  }
  return true;
}

export async function parseBackupZipFile(file: File): Promise<BackupArchivePreview> {
  const zip = await JSZip.loadAsync(file);
  const manifestEntry = zip.file(MANIFEST_ENTRY);
  if (!manifestEntry) {
    throw new Error('Backup file is missing manifest.json');
  }

  const manifestJson = await manifestEntry.async('string');
  const root = JSON.parse(manifestJson) as {
    schemaVersion?: number;
    createdAtIso?: string;
    records?: Array<Record<string, unknown>>;
  };

  const photoDataUrlsByName: Record<string, string> = {};
  const entriesList = Object.entries(zip.files);

  for (const [entryName, zipObj] of entriesList) {
    if (zipObj.dir || !isSafeZipEntryName(entryName)) continue;
    if (entryName.startsWith(IMAGES_PREFIX)) {
      const fileName = entryName.slice(IMAGES_PREFIX.length);
      if (!fileName || fileName.includes('/')) continue;
      const base64 = await zipObj.async('base64');
      const lower = fileName.toLowerCase();
      const mime = lower.endsWith('.png')
        ? 'image/png'
        : lower.endsWith('.webp')
          ? 'image/webp'
          : 'image/jpeg';
      photoDataUrlsByName[fileName] = `data:${mime};base64,${base64}`;
    }
  }

  const rawRecords = Array.isArray(root.records) ? root.records : [];
  const entries: BackupRecordEntry[] = [];

  for (const item of rawRecords) {
    if (!item || typeof item !== 'object') continue;
    const driverName = typeof item.driverName === 'string' ? item.driverName.trim() : '';
    const licensePlate = typeof item.licensePlate === 'string' ? item.licensePlate.trim() : '';
    if (!driverName || !licensePlate) continue;

    const regIso =
      parseFlexibleDateToIso(typeof item.registrationDateIso === 'string' ? item.registrationDateIso : '') ??
      todayIso();
    const expIso =
      parseFlexibleDateToIso(typeof item.expirationDateIso === 'string' ? item.expirationDateIso : '') ??
      addOneYearIso(regIso);
    const station =
      (typeof item.stationLocation === 'string' ? item.stationLocation.trim() : '') ||
      'Main Gate Station';
    const code =
      (typeof item.internalRegCode === 'string' ? item.internalRegCode.trim() : '') ||
      generateInternalRegCode(station, regIso);
    const imageFileName =
      typeof item.imageFileName === 'string' && item.imageFileName.trim()
        ? item.imageFileName.trim()
        : null;

    entries.push({
      driverName,
      licensePlate,
      registrationDateIso: regIso,
      expirationDateIso: expIso,
      driverLicenseNumber:
        (typeof item.driverLicenseNumber === 'string' ? item.driverLicenseNumber.trim() : '') ||
        'N/A',
      phoneNumber:
        (typeof item.phoneNumber === 'string' ? item.phoneNumber.trim() : '') || 'N/A',
      stationLocation: station,
      internalRegCode: code,
      vehicleType:
        (typeof item.vehicleType === 'string' ? item.vehicleType.trim() : '') || 'Sedan',
      imageFileName,
      createdAtMillis:
        typeof item.createdAtMillis === 'number' ? item.createdAtMillis : Date.now(),
      updatedAtMillis:
        typeof item.updatedAtMillis === 'number' ? item.updatedAtMillis : Date.now(),
    });
  }

  return {
    schemaVersion: typeof root.schemaVersion === 'number' ? root.schemaVersion : BACKUP_SCHEMA_VERSION,
    createdAtIso:
      typeof root.createdAtIso === 'string' && root.createdAtIso.trim()
        ? root.createdAtIso
        : todayIso(),
    records: entries,
    photoDataUrlsByName,
  };
}
