import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BadgeCheck,
  IdCard,
  Lock,
  LockOpen,
  Moon,
  Plus,
  QrCode,
  Settings,
  Shield,
  Sun,
} from 'lucide-react';
import {
  deleteRecordApi,
  fetchBootstrap,
  importCsvApi,
  lockAdminApi,
  purgeExpiredApi,
  renewRecordApi,
  restoreBackupApi,
  saveRecordApi,
  saveSettingsApi,
  unlockAdminApi,
  verifyQueryApi,
} from './api/client';
import {
  CsvGuideDialog,
  CsvOutcomeDialog,
  CsvPreviewImportDialog,
  RestoreBackupPreviewDialog,
  RestoreOutcomeDialog,
} from './components/ImportAndBackupDialogs';
import { PassStickerCard } from './components/PassStickerCard';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import {
  PrintPassesDialog,
  StickerSettingsDialog,
} from './components/PrintAndSettingsDialogs';
import {
  VehicleDetailDialog,
  VehicleImageViewerDialog,
} from './components/VehicleDialogs';
import { AdminDashboardScreen } from './screens/AdminDashboardScreen';
import { RegisterFormScreen } from './screens/RegisterFormScreen';
import { RegistryScreen } from './screens/RegistryScreen';
import { VerifyScreen } from './screens/VerifyScreen';
import {
  DEFAULT_INSTITUTION_SETTINGS,
  STICKER_SIZES,
  resolveInstitutionTitle,
  type BackupArchivePreview,
  type BulkImportOutcome,
  type CsvParseResult,
  type InstitutionSettings,
  type RecentScanEntry,
  type RegistrationPrefill,
  type RegistryFilterState,
  type RegistryStats,
  type RestoreMode,
  type RestoreOutcome,
  type StickerPhysicalSizeKey,
  type VehicleRecord,
  type VerificationResult,
} from './types/gatepass';
import { createBackupZipBlob, parseBackupZipFile } from './utils/backupManager';
import {
  SAMPLE_CSV_CONTENT,
  exportRecordsToCsv,
  parseCsvText,
  triggerBlobDownload,
  triggerTextDownload,
} from './utils/csvImporter';
import {
  addOneYearIso,
  evaluatePassStatus,
  formatDisplayDate,
  generateInternalRegCode,
  todayIso,
} from './utils/dateUtils';
import { exportPassesPdf, exportRegistryTablePdf } from './utils/pdfExporter';
import { compactPlate } from './utils/qrStickerParser';

type AppRoute = 'verify' | 'registry' | 'admin' | 'register';

const INITIAL_FILTER_STATE: RegistryFilterState = {
  searchQuery: '',
  searchField: 'ALL',
  statusFilter: 'ALL',
  photoFilter: 'ALL',
  vehicleTypeFilter: null,
  expirationDateFilterIso: null,
  dateFilterMode: 'EXACT_DATE',
  sortOrder: 'SOONEST_EXPIRY',
};

function createDefaultPrefill(): RegistrationPrefill {
  const today = todayIso();
  return {
    existingRecordId: null,
    driverName: '',
    licensePlate: '',
    driverLicenseNumber: '',
    phoneNumber: '',
    stationLocation: '',
    vehicleType: 'Motorbike',
    registrationDateIso: today,
    expirationDateIso: addOneYearIso(today),
    internalRegCode: generateInternalRegCode('UMAT', today),
    vehicleImagePath: null,
  };
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>('verify');
  const [previousTab, setPreviousTab] = useState<'verify' | 'registry' | 'admin'>('verify');
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('gatepass_theme') === 'dark';
    } catch {
      return false;
    }
  });

  const [records, setRecords] = useState<VehicleRecord[]>([]);
  const [institutionSettings, setInstitutionSettings] = useState<InstitutionSettings>(
    DEFAULT_INSTITUTION_SETTINGS,
  );
  const [isAdminUnlocked, setIsAdminUnlocked] = useState(false);
  const [adminAuthError, setAdminAuthError] = useState<string | null>(null);

  const [filterState, setFilterState] = useState<RegistryFilterState>(INITIAL_FILTER_STATE);
  const [selectedRecordIds, setSelectedRecordIds] = useState<Set<number>>(new Set());

  const [verificationResult, setVerificationResult] = useState<VerificationResult | null>(null);
  const [recentScans, setRecentScans] = useState<RecentScanEntry[]>([]);

  const [showSettingsDialog, setShowSettingsDialog] = useState(false);
  const [showCsvGuideDialog, setShowCsvGuideDialog] = useState(false);
  const [pendingCsvParse, setPendingCsvParse] = useState<CsvParseResult | null>(null);
  const [lastImportOutcome, setLastImportOutcome] = useState<BulkImportOutcome | null>(null);

  const [pendingBackupRestore, setPendingBackupRestore] = useState<BackupArchivePreview | null>(null);
  const [lastRestoreOutcome, setLastRestoreOutcome] = useState<RestoreOutcome | null>(null);
  const [isBackupBusy, setIsBackupBusy] = useState(false);

  const [pendingPrintRecords, setPendingPrintRecords] = useState<VehicleRecord[] | null>(null);
  const [isPrintExportBusy, setIsPrintExportBusy] = useState(false);
  const [printSheetJob, setPrintSheetJob] = useState<{
    records: VehicleRecord[];
    size: StickerPhysicalSizeKey;
  } | null>(null);

  const [selectedDetailRecord, setSelectedDetailRecord] = useState<VehicleRecord | null>(null);
  const [selectedImageRecord, setSelectedImageRecord] = useState<VehicleRecord | null>(null);
  const [formPrefill, setFormPrefill] = useState<RegistrationPrefill>(createDefaultPrefill);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const lastScannedRef = useRef<{ raw: string; at: number }>({ raw: '', at: 0 });

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 3500);
    return () => clearTimeout(t);
  }, [toastMessage]);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem('gatepass_theme', darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage error
    }
  }, [darkMode]);

  const hydrate = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const data = await fetchBootstrap();
      setRecords(data.records);
      setInstitutionSettings(data.settings);
      setIsAdminUnlocked(data.adminUnlocked);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to connect to GatePass server');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const stats: RegistryStats = useMemo(() => {
    const today = todayIso();
    let valid = 0;
    let expiringSoon = 0;
    let expired = 0;
    let withPhoto = 0;

    for (const r of records) {
      const s = evaluatePassStatus(r.expirationDateIso, today);
      if (s === 'VALID') valid++;
      else if (s === 'EXPIRING_SOON') expiringSoon++;
      else expired++;
      if (r.vehicleImagePath) withPhoto++;
    }

    return {
      total: records.length,
      valid,
      expiringSoon,
      expired,
      withPhoto,
    };
  }, [records]);

  const availableVehicleTypes = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of records) {
      const trimmed = r.vehicleType.trim();
      if (trimmed && !map.has(trimmed.toLowerCase())) {
        map.set(trimmed.toLowerCase(), trimmed);
      }
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [records]);

  const filteredRecords = useMemo(() => {
    const today = todayIso();
    const query = filterState.searchQuery.trim();
    const queryLower = query.toLowerCase();
    const queryCompact = compactPlate(query);

    const list = records.filter((record) => {
      const status = evaluatePassStatus(record.expirationDateIso, today);
      const matchesStatus =
        filterState.statusFilter === 'ALL' || status === filterState.statusFilter;

      const matchesExpDate = filterState.expirationDateFilterIso
        ? filterState.dateFilterMode === 'EXACT_DATE'
          ? record.expirationDateIso === filterState.expirationDateFilterIso
          : record.expirationDateIso <= filterState.expirationDateFilterIso
        : true;

      let matchesQuery = true;
      if (query) {
        if (filterState.searchField === 'LICENSE_NUMBER') {
          matchesQuery =
            record.driverLicenseNumber.toLowerCase().includes(queryLower) ||
            record.driverLicenseNormalized.includes(queryCompact);
        } else if (filterState.searchField === 'PLATE') {
          matchesQuery =
            record.licensePlate.toLowerCase().includes(queryLower) ||
            record.licensePlateNormalized.includes(queryCompact);
        } else if (filterState.searchField === 'DRIVER_NAME') {
          matchesQuery = record.driverName.toLowerCase().includes(queryLower);
        } else {
          matchesQuery =
            record.driverLicenseNumber.toLowerCase().includes(queryLower) ||
            record.driverLicenseNormalized.includes(queryCompact) ||
            record.licensePlate.toLowerCase().includes(queryLower) ||
            record.licensePlateNormalized.includes(queryCompact) ||
            record.driverName.toLowerCase().includes(queryLower) ||
            record.internalRegCode.toLowerCase().includes(queryLower) ||
            record.stationLocation.toLowerCase().includes(queryLower);
        }
      }

      const matchesPhoto =
        filterState.photoFilter === 'ALL' ||
        (filterState.photoFilter === 'WITH_PHOTO'
          ? Boolean(record.vehicleImagePath)
          : !record.vehicleImagePath);

      const matchesType =
        !filterState.vehicleTypeFilter ||
        record.vehicleType.toLowerCase() === filterState.vehicleTypeFilter.toLowerCase();

      return matchesStatus && matchesExpDate && matchesQuery && matchesPhoto && matchesType;
    });

    if (filterState.sortOrder === 'SOONEST_EXPIRY') {
      return [...list].sort((a, b) => a.expirationDateIso.localeCompare(b.expirationDateIso));
    }
    if (filterState.sortOrder === 'RECENTLY_UPDATED') {
      return [...list].sort((a, b) => b.updatedAtMillis - a.updatedAtMillis);
    }
    return [...list].sort((a, b) => a.licensePlate.localeCompare(b.licensePlate));
  }, [records, filterState]);

  const navigateToTab = (tab: 'verify' | 'registry' | 'admin') => {
    setPreviousTab(tab);
    setRoute(tab);
  };

  const openNewRegistration = (prefill: RegistrationPrefill = createDefaultPrefill()) => {
    if (!isAdminUnlocked) {
      navigateToTab('admin');
      return;
    }
    if (route !== 'register') {
      setPreviousTab(route);
    }
    setFormPrefill(prefill);
    setRoute('register');
  };

  const openEditRegistration = (record: VehicleRecord) => {
    if (!isAdminUnlocked) {
      navigateToTab('admin');
      return;
    }
    if (route !== 'register') {
      setPreviousTab(route);
    }
    setFormPrefill({
      existingRecordId: record.id,
      driverName: record.driverName,
      licensePlate: record.licensePlate,
      driverLicenseNumber: record.driverLicenseNumber,
      phoneNumber: record.phoneNumber,
      stationLocation: record.stationLocation,
      vehicleType: record.vehicleType,
      registrationDateIso: record.registrationDateIso,
      expirationDateIso: record.expirationDateIso,
      internalRegCode: record.internalRegCode,
      vehicleImagePath: record.vehicleImagePath,
    });
    setRoute('register');
  };

  const handleVerifyQuery = useCallback(
    async (rawCode: string, fromLiveCamera: boolean) => {
      const trimmed = rawCode.trim();
      if (!trimmed) return;
      const now = Date.now();
      if (
        fromLiveCamera &&
        trimmed === lastScannedRef.current.raw &&
        now - lastScannedRef.current.at < 2500
      ) {
        return;
      }
      lastScannedRef.current = { raw: trimmed, at: now };

      try {
        const result = await verifyQueryApi(trimmed);
        setVerificationResult(result);

        const entry: RecentScanEntry =
          result.type === 'verified'
            ? {
                rawQuery: trimmed,
                label: `${result.record.licensePlate} · ${result.record.driverName}`,
                isFound: true,
                status: result.status,
                timestampMillis: now,
              }
            : {
                rawQuery: trimmed,
                label: result.parsedQr.licensePlate || trimmed,
                isFound: false,
                status: null,
                timestampMillis: now,
              };

        setRecentScans((prev) =>
          [entry, ...prev.filter((p) => p.rawQuery.toLowerCase() !== trimmed.toLowerCase())].slice(
            0,
            6,
          ),
        );
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Verification failed');
      }
    },
    [showToast],
  );

  const handleUnlockAdmin = async (code: string): Promise<boolean> => {
    try {
      await unlockAdminApi(code);
      setIsAdminUnlocked(true);
      setAdminAuthError(null);
      showToast('Admin Dashboard unlocked');
      return true;
    } catch (err) {
      setAdminAuthError(
        err instanceof Error ? err.message : 'Incorrect access code. Enter valid admin code.',
      );
      return false;
    }
  };

  const handleLockAdmin = async () => {
    await lockAdminApi();
    setIsAdminUnlocked(false);
    setAdminAuthError(null);
    setPendingCsvParse(null);
    setLastImportOutcome(null);
    setPendingBackupRestore(null);
    setLastRestoreOutcome(null);
    if (route === 'register') setRoute('admin');
    showToast('Admin Dashboard locked');
  };

  const handleSaveRecord = async (payload: {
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
  }) => {
    try {
      const res = await saveRecordApi(payload);
      setRecords(res.records);
      if (verificationResult) {
        const q =
          verificationResult.type === 'verified'
            ? verificationResult.parsedQr.rawText
            : verificationResult.query;
        const refreshed = await verifyQueryApi(q).catch(() => null);
        if (refreshed && refreshed.type === 'verified') {
          setVerificationResult(refreshed);
        }
      }
      showToast(
        payload.existingId !== null
          ? 'Driver registration updated'
          : 'Driver registered successfully',
      );
      setRoute(previousTab);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save vehicle record');
    }
  };

  const handleRenewRecord = async (record: VehicleRecord) => {
    if (!isAdminUnlocked) {
      showToast('Admin access required to renew passes');
      return;
    }
    try {
      const res = await renewRecordApi(record.id);
      setRecords(res.records);
      if (verificationResult?.type === 'verified' && verificationResult.record.id === record.id) {
        const refreshed = await verifyQueryApi(verificationResult.parsedQr.rawText);
        setVerificationResult(refreshed);
      }
      showToast(`Pass renewed until ${formatDisplayDate(res.record.expirationDateIso)}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to renew pass');
    }
  };

  const handleDeleteRecord = async (record: VehicleRecord) => {
    if (!isAdminUnlocked) {
      showToast('Admin access required to delete records');
      return;
    }
    try {
      const res = await deleteRecordApi(record.id);
      setRecords(res.records);
      setSelectedRecordIds((prev) => {
        const next = new Set(prev);
        next.delete(record.id);
        return next;
      });
      if (verificationResult?.type === 'verified' && verificationResult.record.id === record.id) {
        setVerificationResult(null);
      }
      showToast(`Removed ${record.licensePlate} from registry`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete record');
    }
  };

  const handlePurgeExpired = async () => {
    if (!isAdminUnlocked) return;
    try {
      const res = await purgeExpiredApi();
      setRecords(res.records);
      if (verificationResult?.type === 'verified' && verificationResult.status === 'EXPIRED') {
        setVerificationResult(null);
      }
      showToast(
        res.deletedCount > 0
          ? `Removed ${res.deletedCount} expired record(s)`
          : 'No expired records to remove',
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to purge expired records');
    }
  };

  const handlePickCsvFile = async (file: File) => {
    setShowCsvGuideDialog(false);
    try {
      const text = await file.text();
      const parsed = parseCsvText(text);
      setPendingCsvParse(parsed);
    } catch {
      showToast('Unable to read selected CSV file');
    }
  };

  const handleConfirmCsvImport = async () => {
    if (!pendingCsvParse) return;
    try {
      const res = await importCsvApi(pendingCsvParse);
      setRecords(res.records);
      setPendingCsvParse(null);
      setLastImportOutcome(res.outcome);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Bulk CSV import failed');
    }
  };

  const handleCreateBackupZip = async () => {
    if (records.length === 0) return;
    setIsBackupBusy(true);
    try {
      const blob = await createBackupZipBlob(records);
      triggerBlobDownload(`gatepass_backup_${todayIso()}.zip`, blob);
      showToast(`Saved backup (${records.length} records)`);
    } catch {
      showToast('Failed to create backup ZIP');
    } finally {
      setIsBackupBusy(false);
    }
  };

  const handleRestoreBackupZip = async (file: File) => {
    setIsBackupBusy(true);
    try {
      const preview = await parseBackupZipFile(file);
      setPendingBackupRestore(preview);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Invalid backup ZIP file');
    } finally {
      setIsBackupBusy(false);
    }
  };

  const handleConfirmRestore = async (mode: RestoreMode) => {
    if (!pendingBackupRestore) return;
    setIsBackupBusy(true);
    try {
      const res = await restoreBackupApi({
        mode,
        entries: pendingBackupRestore.records,
        photoDataUrlsByName: pendingBackupRestore.photoDataUrlsByName,
      });
      setRecords(res.records);
      setPendingBackupRestore(null);
      setLastRestoreOutcome(res.outcome);
      setSelectedRecordIds(new Set());
      setVerificationResult(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Backup restore failed');
    } finally {
      setIsBackupBusy(false);
    }
  };

  const handlePrintSelected = () => {
    if (selectedRecordIds.size === 0) {
      showToast('Select one or more vehicles to print passes');
      return;
    }
    const ordered = filteredRecords.filter((r) => selectedRecordIds.has(r.id));
    const seen = new Set(ordered.map((r) => r.id));
    const extra = records.filter((r) => selectedRecordIds.has(r.id) && !seen.has(r.id));
    const combined = [...ordered, ...extra];
    if (combined.length === 0) {
      setSelectedRecordIds(new Set());
      return;
    }
    setPendingPrintRecords(combined);
  };

  const handlePrintFiltered = () => {
    if (filteredRecords.length === 0) {
      showToast('No filtered vehicles available to print');
      return;
    }
    setPendingPrintRecords(filteredRecords);
  };

  const handleSavePassesPdf = async (
    recs: VehicleRecord[],
    size: StickerPhysicalSizeKey,
  ) => {
    setIsPrintExportBusy(true);
    try {
      await exportPassesPdf(recs, institutionSettings, size);
      setPendingPrintRecords(null);
      showToast(`Exported ${recs.length} pass sticker(s) to PDF`);
    } catch {
      showToast('Failed to export pass stickers PDF');
    } finally {
      setIsPrintExportBusy(false);
    }
  };

  const handleBrowserPrintNow = (recs: VehicleRecord[], size: StickerPhysicalSizeKey) => {
    setPendingPrintRecords(null);
    setPrintSheetJob({ records: recs, size });
    setTimeout(() => {
      window.print();
    }, 350);
  };

  const handleSaveSettings = async (payload: {
    institutionName: string;
    campusSubtitle: string;
    customLogoPath: string | null;
    stickerSize: StickerPhysicalSizeKey;
  }) => {
    try {
      const res = await saveSettingsApi(payload);
      setInstitutionSettings(res.settings);
      setShowSettingsDialog(false);
      const spec = STICKER_SIZES[res.settings.stickerSize];
      showToast(`Sticker settings saved (${spec.widthMm}×${spec.heightMm} mm)`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save settings');
    }
  };

  const routeTitle =
    route === 'verify'
      ? 'Gate Verification'
      : route === 'registry'
        ? 'Vehicle Registry'
        : route === 'admin'
          ? 'Admin Command Center'
          : formPrefill.existingRecordId !== null
            ? 'Edit Vehicle Pass'
            : 'Register Driver & Vehicle';

  return (
    <>
      <div className="min-h-screen flex bg-[#F6F8F5] dark:bg-[#0D1410] text-[#151D17] dark:text-[#E2EAE4] no-print">
        {/* Desktop Sidebar Navigation */}
        {route !== 'register' && (
          <aside className="hidden md:flex md:w-60 shrink-0 flex-col border-r border-[#C2CCC4] dark:border-[#3A483F] bg-[#EEF2EC] dark:bg-[#152019]">
            <div className="h-16 px-5 flex items-center gap-2.5 border-b border-[#C2CCC4]/70 dark:border-[#3A483F]">
              <BadgeCheck className="w-6 h-6 text-[#0B4C2A] dark:text-[#7ADBA0] shrink-0" />
              <span className="font-display font-bold text-base tracking-tight whitespace-nowrap">
                GatePass Verify
              </span>
            </div>

            <nav className="flex-1 p-3 space-y-1">
              {[
                { id: 'verify' as const, label: 'Verify Gate Pass', Icon: QrCode },
                { id: 'registry' as const, label: 'Vehicle Registry', Icon: IdCard },
                { id: 'admin' as const, label: 'Admin Dashboard', Icon: Shield },
              ].map(({ id, label, Icon }) => {
                const active = route === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => navigateToTab(id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#D2F0DB] dark:bg-[#0D4E2B] text-[#042111] dark:text-[#D2F0DB]'
                        : 'text-[#424E45] dark:text-[#B8C4BB] hover:bg-black/5 dark:hover:bg-white/5'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="p-4 border-t border-[#C2CCC4]/70 dark:border-[#3A483F] space-y-2.5 text-xs text-[#424E45] dark:text-[#B8C4BB]">
              <PWAInstallButton variant="sidebar" />
              <div className="font-semibold text-[#151D17] dark:text-[#E2EAE4] truncate">
                {resolveInstitutionTitle(institutionSettings)}
              </div>
              <div className="tabular-nums">
                {stats.total} registered · {stats.valid} valid
              </div>
            </div>
          </aside>
        )}

        {/* Main Shell */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Clean Top Bar */}
          {route !== 'register' && (
            <header className="h-16 px-4 sm:px-6 border-b border-[#C2CCC4] dark:border-[#3A483F] bg-white dark:bg-[#152019] flex items-center justify-between gap-4 sticky top-0 z-30">
              <div className="flex items-center gap-3 min-w-0">
                <BadgeCheck className="w-6 h-6 text-[#0B4C2A] dark:text-[#7ADBA0] md:hidden shrink-0" />
                <h1 className="font-display font-bold text-lg tracking-tight truncate">
                  {routeTitle}
                </h1>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <PWAInstallButton variant="header" />

                <button
                  type="button"
                  onClick={() => setDarkMode((d) => !d)}
                  title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
                  className="w-9 h-9 rounded-lg border border-[#C2CCC4] dark:border-[#3A483F] hover:bg-[#EEF2EC] dark:hover:bg-[#1E2B23] flex items-center justify-center cursor-pointer"
                >
                  {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  onClick={() => setShowSettingsDialog(true)}
                  title="Institution & Sticker Settings"
                  className="w-9 h-9 rounded-lg border border-[#C2CCC4] dark:border-[#3A483F] hover:bg-[#EEF2EC] dark:hover:bg-[#1E2B23] flex items-center justify-center cursor-pointer"
                >
                  <Settings className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (route === 'admin' && isAdminUnlocked) {
                      handleLockAdmin();
                    } else {
                      navigateToTab('admin');
                    }
                  }}
                  title={isAdminUnlocked ? 'Admin unlocked' : 'Admin locked'}
                  className={`h-9 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                    isAdminUnlocked
                      ? 'bg-[#D2F0DB] dark:bg-[#0D4E2B] border-[#0B4C2A]/30 text-[#042111] dark:text-[#D2F0DB]'
                      : 'border-[#C2CCC4] dark:border-[#3A483F] hover:bg-[#EEF2EC] dark:hover:bg-[#1E2B23]'
                  }`}
                >
                  {isAdminUnlocked ? (
                    <>
                      <LockOpen className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Unlocked</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Admin</span>
                    </>
                  )}
                </button>

                {isAdminUnlocked && (
                  <button
                    type="button"
                    onClick={() => openNewRegistration(createDefaultPrefill())}
                    className="h-9 px-3.5 rounded-lg bg-[#0B4C2A] hover:bg-[#083B20] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Register
                  </button>
                )}
              </div>
            </header>
          )}

          {/* Content Viewport */}
          <main className="flex-1 p-4 sm:p-6 pb-24 md:pb-8 max-w-6xl w-full mx-auto">
            {isLoading ? (
              <div className="space-y-4 animate-pulse">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[0, 1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="h-16 rounded-xl bg-[#EEF2EC] dark:bg-[#152019] border border-[#C2CCC4]/50 dark:border-[#3A483F]"
                    />
                  ))}
                </div>
                <div className="h-72 rounded-2xl bg-[#EEF2EC] dark:bg-[#152019] border border-[#C2CCC4]/50 dark:border-[#3A483F]" />
              </div>
            ) : loadError ? (
              <div className="rounded-2xl bg-white dark:bg-[#152019] border border-[#D32F2F] p-8 text-center space-y-3">
                <h2 className="text-base font-bold text-[#D32F2F]">Connection Error</h2>
                <p className="text-sm text-[#424E45] dark:text-[#B8C4BB]">{loadError}</p>
                <button
                  type="button"
                  onClick={hydrate}
                  className="px-4 py-2 rounded-lg bg-[#0B4C2A] text-white text-xs font-semibold cursor-pointer"
                >
                  Retry
                </button>
              </div>
            ) : route === 'verify' ? (
              <VerifyScreen
                stats={stats}
                isAdminUnlocked={isAdminUnlocked}
                verificationResult={verificationResult}
                recentScans={recentScans}
                onVerifyQuery={handleVerifyQuery}
                onClearResult={() => {
                  setVerificationResult(null);
                  lastScannedRef.current = { raw: '', at: 0 };
                }}
                onPhotoError={(msg) => showToast(msg)}
                onRenewRecord={handleRenewRecord}
                onViewPass={(rec) => setSelectedDetailRecord(rec)}
                onViewImage={(rec) => setSelectedImageRecord(rec)}
                onEditRecord={openEditRegistration}
                onRegisterPrefilled={openNewRegistration}
                onOpenAdmin={() => navigateToTab('admin')}
                onFilterExpiredClick={() => {
                  setFilterState((prev) => ({ ...prev, statusFilter: 'EXPIRED' }));
                  navigateToTab('registry');
                }}
              />
            ) : route === 'registry' ? (
              <RegistryScreen
                records={filteredRecords}
                stats={stats}
                filterState={filterState}
                availableVehicleTypes={availableVehicleTypes}
                selectedRecordIds={selectedRecordIds}
                onSearchQueryChange={(q) => setFilterState((p) => ({ ...p, searchQuery: q }))}
                onSearchFieldChange={(f) => setFilterState((p) => ({ ...p, searchField: f }))}
                onStatusFilterChange={(s) => setFilterState((p) => ({ ...p, statusFilter: s }))}
                onPhotoFilterChange={(pf) => setFilterState((p) => ({ ...p, photoFilter: pf }))}
                onVehicleTypeFilterChange={(vt) =>
                  setFilterState((p) => ({ ...p, vehicleTypeFilter: vt }))
                }
                onExpirationDateChange={(iso) =>
                  setFilterState((p) => ({ ...p, expirationDateFilterIso: iso }))
                }
                onDateFilterModeChange={(m) =>
                  setFilterState((p) => ({ ...p, dateFilterMode: m }))
                }
                onSortOrderChange={(so) => setFilterState((p) => ({ ...p, sortOrder: so }))}
                onClearFilters={() => setFilterState(INITIAL_FILTER_STATE)}
                onToggleRecordSelection={(id) =>
                  setSelectedRecordIds((prev) => {
                    const next = new Set(prev);
                    if (next.has(id)) next.delete(id);
                    else next.add(id);
                    return next;
                  })
                }
                onSelectAllFiltered={() =>
                  setSelectedRecordIds((prev) => {
                    const next = new Set(prev);
                    filteredRecords.forEach((r) => next.add(r.id));
                    return next;
                  })
                }
                onClearSelection={() => setSelectedRecordIds(new Set())}
                onPrintFilteredPasses={handlePrintFiltered}
                onPrintSelectedPasses={handlePrintSelected}
                onExportTablePdf={() => exportRegistryTablePdf(records)}
                onRecordClick={(rec) => setSelectedDetailRecord(rec)}
                onViewImageClick={(rec) => setSelectedImageRecord(rec)}
                onOpenAdminClick={() => navigateToTab('admin')}
              />
            ) : route === 'admin' ? (
              <AdminDashboardScreen
                isUnlocked={isAdminUnlocked}
                authError={adminAuthError}
                records={filteredRecords}
                stats={stats}
                filterState={filterState}
                availableVehicleTypes={availableVehicleTypes}
                selectedRecordIds={selectedRecordIds}
                institutionSettings={institutionSettings}
                isBackupBusy={isBackupBusy}
                onUnlock={handleUnlockAdmin}
                onClearAuthError={() => setAdminAuthError(null)}
                onLock={handleLockAdmin}
                onSearchQueryChange={(q) => setFilterState((p) => ({ ...p, searchQuery: q }))}
                onStatusFilterChange={(s) => setFilterState((p) => ({ ...p, statusFilter: s }))}
                onVehicleTypeFilterChange={(vt) =>
                  setFilterState((p) => ({ ...p, vehicleTypeFilter: vt }))
                }
                onExpirationDateChange={(iso) =>
                  setFilterState((p) => ({ ...p, expirationDateFilterIso: iso }))
                }
                onClearFilters={() => setFilterState(INITIAL_FILTER_STATE)}
                onToggleRecordSelection={(id) =>
                  setSelectedRecordIds((prev) => {
                    const next = new Set(prev);
                    if (next.has(id)) next.delete(id);
                    else next.add(id);
                    return next;
                  })
                }
                onSelectAllFiltered={() =>
                  setSelectedRecordIds((prev) => {
                    const next = new Set(prev);
                    filteredRecords.forEach((r) => next.add(r.id));
                    return next;
                  })
                }
                onClearSelection={() => setSelectedRecordIds(new Set())}
                onPrintFilteredPasses={handlePrintFiltered}
                onPrintSelectedPasses={handlePrintSelected}
                onCreateDriver={() => openNewRegistration(createDefaultPrefill())}
                onEditDriver={openEditRegistration}
                onRenewDriver={handleRenewRecord}
                onDeleteDriver={handleDeleteRecord}
                onViewPass={(rec) => setSelectedDetailRecord(rec)}
                onViewImage={(rec) => setSelectedImageRecord(rec)}
                onImportCsv={() => setShowCsvGuideDialog(true)}
                onExportCsv={() => {
                  const csv = exportRecordsToCsv(records);
                  triggerTextDownload(
                    `gatepass_registry_backup_${todayIso()}.csv`,
                    csv,
                    'text/csv;charset=utf-8',
                  );
                  showToast(`Exported ${records.length} record(s) to CSV`);
                }}
                onExportTablePdf={() => exportRegistryTablePdf(records)}
                onCreateBackupZip={handleCreateBackupZip}
                onRestoreBackupZip={handleRestoreBackupZip}
                onOpenSettings={() => setShowSettingsDialog(true)}
                onPurgeExpired={handlePurgeExpired}
              />
            ) : (
              <RegisterFormScreen
                prefill={formPrefill}
                institutionSettings={institutionSettings}
                onNavigateBack={() => setRoute(previousTab)}
                onSave={handleSaveRecord}
              />
            )}
          </main>

          {/* Mobile Bottom Navigation */}
          {route !== 'register' && (
            <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white dark:bg-[#152019] border-t border-[#C2CCC4] dark:border-[#3A483F] flex items-center justify-around h-14">
              {[
                { id: 'verify' as const, label: 'Verify', Icon: QrCode },
                { id: 'registry' as const, label: 'Registry', Icon: IdCard },
                { id: 'admin' as const, label: 'Admin', Icon: Shield },
              ].map(({ id, label, Icon }) => {
                const active = route === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => navigateToTab(id)}
                    className={`flex-1 h-full flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold cursor-pointer ${
                      active
                        ? 'text-[#0B4C2A] dark:text-[#7ADBA0]'
                        : 'text-[#424E45] dark:text-[#B8C4BB]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </nav>
          )}
        </div>
      </div>

      {/* Dialogs */}
      {showSettingsDialog && (
        <StickerSettingsDialog
          currentSettings={institutionSettings}
          onSave={handleSaveSettings}
          onDismiss={() => setShowSettingsDialog(false)}
        />
      )}

      {showCsvGuideDialog && (
        <CsvGuideDialog
          onPickCsvFile={handlePickCsvFile}
          onDownloadTemplate={() => {
            triggerTextDownload(
              'driver_registration_template.csv',
              SAMPLE_CSV_CONTENT,
              'text/csv;charset=utf-8',
            );
            setShowCsvGuideDialog(false);
            showToast('Sample CSV template downloaded');
          }}
          onDismiss={() => setShowCsvGuideDialog(false)}
        />
      )}

      {pendingCsvParse && (
        <CsvPreviewImportDialog
          parseResult={pendingCsvParse}
          onConfirmImport={handleConfirmCsvImport}
          onDismiss={() => setPendingCsvParse(null)}
        />
      )}

      {lastImportOutcome && (
        <CsvOutcomeDialog
          outcome={lastImportOutcome}
          onDismiss={() => setLastImportOutcome(null)}
        />
      )}

      {pendingBackupRestore && (
        <RestoreBackupPreviewDialog
          preview={pendingBackupRestore}
          onConfirmRestore={handleConfirmRestore}
          onDismiss={() => setPendingBackupRestore(null)}
        />
      )}

      {lastRestoreOutcome && (
        <RestoreOutcomeDialog
          outcome={lastRestoreOutcome}
          onDismiss={() => setLastRestoreOutcome(null)}
        />
      )}

      {pendingPrintRecords && (
        <PrintPassesDialog
          records={pendingPrintRecords}
          institutionSettings={institutionSettings}
          isBusy={isPrintExportBusy}
          onPrintNow={handleBrowserPrintNow}
          onSavePdf={handleSavePassesPdf}
          onDismiss={() => setPendingPrintRecords(null)}
        />
      )}

      {selectedDetailRecord && (
        <VehicleDetailDialog
          record={selectedDetailRecord}
          institutionSettings={institutionSettings}
          isAdminUnlocked={isAdminUnlocked}
          onDismiss={() => setSelectedDetailRecord(null)}
          onRenew={(rec) => {
            handleRenewRecord(rec);
            setSelectedDetailRecord(null);
          }}
          onEdit={(rec) => {
            setSelectedDetailRecord(null);
            openEditRegistration(rec);
          }}
          onDelete={(rec) => {
            handleDeleteRecord(rec);
            setSelectedDetailRecord(null);
          }}
          onViewImage={(rec) => {
            setSelectedDetailRecord(null);
            setSelectedImageRecord(rec);
          }}
          onPrintPass={(rec) => {
            setSelectedDetailRecord(null);
            setPendingPrintRecords([rec]);
          }}
          onOpenAdmin={() => {
            setSelectedDetailRecord(null);
            navigateToTab('admin');
          }}
        />
      )}

      {selectedImageRecord && (
        <VehicleImageViewerDialog
          record={selectedImageRecord}
          onDismiss={() => setSelectedImageRecord(null)}
          onOpenDetails={() => {
            const rec = selectedImageRecord;
            setSelectedImageRecord(null);
            setSelectedDetailRecord(rec);
          }}
        />
      )}

      {/* Offline Indicator & Toast Banner */}
      <OfflineIndicator />
      {toastMessage && (
        <div className="fixed bottom-18 md:bottom-6 right-4 sm:right-6 z-50 max-w-sm rounded-xl bg-[#151D17] dark:bg-[#E2EAE4] text-white dark:text-[#151D17] px-4 py-2.5 text-xs font-semibold shadow-lg no-print">
          {toastMessage}
        </div>
      )}

      {/* Hidden A4 1:1 Print Sheet */}
      {printSheetJob && (
        <PrintSheetOverlay
          records={printSheetJob.records}
          settings={{ ...institutionSettings, stickerSize: printSheetJob.size }}
        />
      )}
    </>
  );
}

const PrintSheetOverlay: React.FC<{
  records: VehicleRecord[];
  settings: InstitutionSettings;
}> = ({ records, settings }) => {
  const spec = STICKER_SIZES[settings.stickerSize];
  const perPage = spec.passesPerPage;
  const pages: VehicleRecord[][] = [];
  for (let i = 0; i < records.length; i += perPage) {
    pages.push(records.slice(i, i + perPage));
  }

  return (
    <div className="hidden print-only-sheet">
      {pages.map((pageRecords, pageIdx) => (
        <div
          key={pageIdx}
          className="print-a4-page flex flex-col justify-between p-[10mm] bg-white text-black"
        >
          <div className="flex items-center justify-between border-b border-gray-300 pb-2 text-[9pt]">
            <strong>
              GatePass Verify — {resolveInstitutionTitle(settings)} Vehicle Stickers ({spec.widthMm}×
              {spec.heightMm} mm)
            </strong>
            <span>
              Page {pageIdx + 1} of {pages.length}
            </span>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: `repeat(${spec.columnsOnA4}, ${spec.widthMm}mm)`,
              gap: '6mm 8mm',
              justifyContent: 'center',
              alignContent: 'center',
            }}
          >
            {pageRecords.map((rec) => (
              <div
                key={rec.id}
                style={{ padding: '1.5mm', border: '0.3mm dashed #9ca3af' }}
              >
                <PassStickerCard
                  record={rec}
                  institutionSettings={settings}
                  physicalPrintMode
                />
              </div>
            ))}
          </div>

          <div className="text-[8pt] text-gray-600 pt-2">
            Cut along dashed lines · True 1:1 physical print scale ({spec.widthMm}×{spec.heightMm}{' '}
            mm) · Issued {formatDisplayDate(todayIso())}
          </div>
        </div>
      ))}
    </div>
  );
};
