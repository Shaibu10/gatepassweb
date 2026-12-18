import type {
  BackupRecordEntry,
  BulkImportOutcome,
  CsvParseResult,
  InstitutionSettings,
  RestoreMode,
  RestoreOutcome,
  StickerPhysicalSizeKey,
  VehicleRecord,
  VerificationResult,
} from '../types/gatepass';

const ADMIN_TOKEN_STORAGE_KEY = 'gatepass_admin_token';

export function getStoredAdminToken(): string | null {
  try {
    return sessionStorage.getItem(ADMIN_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredAdminToken(token: string | null): void {
  try {
    if (token) {
      sessionStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, token);
    } else {
      sessionStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage access errors
  }
}

async function apiFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredAdminToken();
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(url, { ...init, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data?.error === 'string' ? data.error : `Request failed (${res.status})`);
  }
  return data as T;
}

export async function fetchBootstrap(): Promise<{
  records: VehicleRecord[];
  settings: InstitutionSettings;
  adminUnlocked: boolean;
}> {
  return apiFetch('/api/bootstrap');
}

export async function verifyQueryApi(query: string): Promise<VerificationResult> {
  return apiFetch('/api/verify', {
    method: 'POST',
    body: JSON.stringify({ query }),
  });
}

export async function unlockAdminApi(accessCode: string): Promise<{ unlocked: boolean; token?: string }> {
  const res = await apiFetch<{ unlocked: boolean; token: string }>('/api/admin/unlock', {
    method: 'POST',
    body: JSON.stringify({ accessCode }),
  });
  if (res.unlocked && res.token) {
    setStoredAdminToken(res.token);
  }
  return res;
}

export async function lockAdminApi(): Promise<void> {
  await apiFetch('/api/admin/lock', { method: 'POST' }).catch(() => undefined);
  setStoredAdminToken(null);
}

export async function saveSettingsApi(payload: {
  institutionName: string;
  campusSubtitle: string;
  customLogoPath: string | null;
  stickerSize: StickerPhysicalSizeKey;
}): Promise<{ settings: InstitutionSettings }> {
  return apiFetch('/api/settings', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function saveRecordApi(payload: {
  existingId: number | null;
  driverName: string;
  licensePlate: string;
  registrationDateIso: string;
  expirationDateIso: string;
  driverLicenseNumber: string;
  phoneNumber: string;
  stationLocation: string;
  internalRegCode: string;
  vehicleType: string;
  vehicleImagePath: string | null;
}): Promise<{ record: VehicleRecord; records: VehicleRecord[] }> {
  return apiFetch('/api/records', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function renewRecordApi(id: number): Promise<{ record: VehicleRecord; records: VehicleRecord[] }> {
  return apiFetch(`/api/records/${id}/renew`, { method: 'POST' });
}

export async function deleteRecordApi(id: number): Promise<{ records: VehicleRecord[] }> {
  return apiFetch(`/api/records/${id}`, { method: 'DELETE' });
}

export async function purgeExpiredApi(): Promise<{ deletedCount: number; records: VehicleRecord[] }> {
  return apiFetch('/api/records/purge-expired', { method: 'POST' });
}

export async function importCsvApi(
  parseResult: CsvParseResult,
): Promise<{ outcome: BulkImportOutcome; records: VehicleRecord[] }> {
  return apiFetch('/api/records/import-csv', {
    method: 'POST',
    body: JSON.stringify(parseResult),
  });
}

export async function restoreBackupApi(payload: {
  mode: RestoreMode;
  entries: BackupRecordEntry[];
  photoDataUrlsByName: Record<string, string>;
}): Promise<{ outcome: RestoreOutcome; records: VehicleRecord[] }> {
  return apiFetch('/api/records/restore-backup', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
