import React, { useState } from 'react';
import {
  Archive,
  CheckSquare,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  KeyRound,
  Lock,
  LockOpen,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  Shield,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { StatusLabel, VehiclePhotoThumbnail } from '../components/StatusComponents';
import {
  STICKER_SIZES,
  resolveInstitutionTitle,
  type InstitutionSettings,
  type RegistryFilterState,
  type RegistryStats,
  type StatusFilter,
  type VehicleRecord,
} from '../types/gatepass';
import { evaluatePassStatus, formatDisplayDate } from '../utils/dateUtils';

interface AdminDashboardScreenProps {
  isUnlocked: boolean;
  authError: string | null;
  records: VehicleRecord[];
  stats: RegistryStats;
  filterState: RegistryFilterState;
  availableVehicleTypes: string[];
  selectedRecordIds: Set<number>;
  institutionSettings: InstitutionSettings;
  isBackupBusy: boolean;
  onUnlock: (code: string) => Promise<boolean>;
  onClearAuthError: () => void;
  onLock: () => void;
  onSearchQueryChange: (q: string) => void;
  onStatusFilterChange: (s: StatusFilter) => void;
  onVehicleTypeFilterChange: (t: string | null) => void;
  onExpirationDateChange: (iso: string | null) => void;
  onClearFilters: () => void;
  onToggleRecordSelection: (id: number) => void;
  onSelectAllFiltered: () => void;
  onClearSelection: () => void;
  onPrintFilteredPasses: () => void;
  onPrintSelectedPasses: () => void;
  onCreateDriver: () => void;
  onEditDriver: (record: VehicleRecord) => void;
  onRenewDriver: (record: VehicleRecord) => void;
  onDeleteDriver: (record: VehicleRecord) => void;
  onViewPass: (record: VehicleRecord) => void;
  onViewImage: (record: VehicleRecord) => void;
  onImportCsv: () => void;
  onExportCsv: () => void;
  onExportTablePdf: () => void;
  onCreateBackupZip: () => void;
  onRestoreBackupZip: (file: File) => void;
  onOpenSettings: () => void;
  onPurgeExpired: () => void;
}

export const AdminDashboardScreen: React.FC<AdminDashboardScreenProps> = ({
  isUnlocked,
  authError,
  records,
  stats,
  filterState,
  availableVehicleTypes,
  selectedRecordIds,
  institutionSettings,
  isBackupBusy,
  onUnlock,
  onClearAuthError,
  onLock,
  onSearchQueryChange,
  onStatusFilterChange,
  onVehicleTypeFilterChange,
  onExpirationDateChange,
  onClearFilters,
  onToggleRecordSelection,
  onSelectAllFiltered,
  onClearSelection,
  onPrintFilteredPasses,
  onPrintSelectedPasses,
  onCreateDriver,
  onEditDriver,
  onRenewDriver,
  onDeleteDriver,
  onViewPass,
  onViewImage,
  onImportCsv,
  onExportCsv,
  onExportTablePdf,
  onCreateBackupZip,
  onRestoreBackupZip,
  onOpenSettings,
  onPurgeExpired,
}) => {
  const [accessCode, setAccessCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [selectionMode, setSelectionMode] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<VehicleRecord | null>(null);
  const [showPurgeConfirm, setShowPurgeConfirm] = useState(false);

  const isSelecting = selectionMode || selectedRecordIds.size > 0;
  const spec = STICKER_SIZES[institutionSettings.stickerSize];

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessCode.trim() || unlocking) return;
    setUnlocking(true);
    const ok = await onUnlock(accessCode);
    setUnlocking(false);
    if (ok) {
      setAccessCode('');
    }
  };

  if (!isUnlocked) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center py-8">
        <form
          onSubmit={handleUnlockSubmit}
          className="w-full max-w-md rounded-2xl bg-white dark:bg-[#152019] border border-[#C2CCC4] dark:border-[#3A483F] p-7 space-y-5 text-center"
        >
          <div className="w-16 h-16 rounded-2xl bg-[#D2F0DB] dark:bg-[#0D4E2B] text-[#0B4C2A] dark:text-[#7ADBA0] flex items-center justify-center mx-auto">
            <Lock className="w-8 h-8" />
          </div>

          <div className="space-y-1.5">
            <h2 className="text-xl font-bold font-display text-[#151D17] dark:text-[#E2EAE4]">
              Admin Dashboard
            </h2>
            <p className="text-sm text-[#424E45] dark:text-[#B8C4BB]">
              Enter the administrator access code to create, edit, renew, bulk import, or delete
              vehicle records.
            </p>
          </div>

          <div className="text-left space-y-1.5">
            <label
              htmlFor="admin-access-code"
              className="block text-xs font-semibold text-[#424E45] dark:text-[#B8C4BB]"
            >
              Access Code
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-[#424E45] dark:text-[#B8C4BB] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="admin-access-code"
                type={showPassword ? 'text' : 'password'}
                value={accessCode}
                onChange={(e) => {
                  setAccessCode(e.target.value);
                  if (authError) onClearAuthError();
                }}
                placeholder="Enter admin access code"
                className={`w-full h-11 pl-9 pr-10 rounded-xl border bg-[#F6F8F5] dark:bg-[#0D1410] text-sm text-[#151D17] dark:text-[#E2EAE4] focus:outline-none ${
                  authError
                    ? 'border-[#D32F2F]'
                    : 'border-[#C2CCC4] dark:border-[#3A483F] focus:border-[#0B4C2A] dark:focus:border-[#7ADBA0]'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide code' : 'Show code'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#424E45] dark:text-[#B8C4BB] hover:text-[#151D17] cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {authError && (
              <p className="text-xs font-medium text-[#D32F2F] dark:text-[#FFB4AB]">{authError}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={!accessCode.trim() || unlocking}
            className="w-full h-11 rounded-xl bg-[#0B4C2A] hover:bg-[#083B20] disabled:opacity-45 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            <LockOpen className="w-4 h-4" />
            {unlocking ? 'Verifying...' : 'Unlock Admin Dashboard'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Delete confirmation dialog */}
      {pendingDelete && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#152019] border border-[#C2CCC4] dark:border-[#3A483F] p-5 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#FFE2E2] dark:bg-[#4D1010] text-[#D32F2F] flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#151D17] dark:text-[#E2EAE4]">
                  Delete Vehicle Record?
                </h3>
                <p className="text-xs text-[#424E45] dark:text-[#B8C4BB] mt-0.5">
                  Permanently remove {pendingDelete.licensePlate} ({pendingDelete.driverName}) from
                  the vehicle registry?
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="px-4 py-2 rounded-lg text-xs font-semibold border border-[#C2CCC4] dark:border-[#3A483F] hover:bg-[#EEF2EC] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteDriver(pendingDelete);
                  setPendingDelete(null);
                }}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#D32F2F] hover:bg-[#B71C1C] text-white cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Purge confirmation dialog */}
      {showPurgeConfirm && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#152019] border border-[#C2CCC4] dark:border-[#3A483F] p-5 space-y-4">
            <h3 className="text-base font-bold text-[#151D17] dark:text-[#E2EAE4]">
              Purge Expired Passes?
            </h3>
            <p className="text-sm text-[#424E45] dark:text-[#B8C4BB]">
              Delete all {stats.expired} expired registration record(s) from the registry? This
              cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowPurgeConfirm(false)}
                className="px-4 py-2 rounded-lg text-xs font-semibold border border-[#C2CCC4] dark:border-[#3A483F] hover:bg-[#EEF2EC] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onPurgeExpired();
                  setShowPurgeConfirm(false);
                }}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#D32F2F] hover:bg-[#B71C1C] text-white cursor-pointer"
              >
                Purge {stats.expired}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Command Center Header */}
      <div className="rounded-2xl bg-[#D2F0DB] dark:bg-[#0D4E2B] border border-[#0B4C2A]/25 px-5 py-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#0B4C2A] text-white flex items-center justify-center shrink-0">
            <Shield className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-bold font-display text-[#042111] dark:text-[#D2F0DB]">
              Admin Command Center
            </h2>
            <p className="text-xs text-[#042111]/80 dark:text-[#D2F0DB]/80">
              Full vehicle pass CRUD, bulk import, backups, and sticker configuration enabled
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onLock}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/90 dark:bg-[#152019] border border-[#0B4C2A]/30 text-xs font-semibold text-[#042111] dark:text-[#E2EAE4] hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Lock className="w-3.5 h-3.5" />
          Lock
        </button>
      </div>

      {/* Clickable Overview Stat Tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          {
            label: 'Total',
            count: stats.total,
            filter: 'ALL' as StatusFilter,
            cls: 'bg-white dark:bg-[#152019] border-[#C2CCC4] dark:border-[#3A483F] text-[#151D17] dark:text-[#E2EAE4]',
          },
          {
            label: 'Valid',
            count: stats.valid,
            filter: 'VALID' as StatusFilter,
            cls: 'bg-[#DFF5E6] dark:bg-[#0F3B22] border-[#0A5C2D]/25 text-[#0A5C2D] dark:text-[#8BE8AD]',
          },
          {
            label: 'Expiring',
            count: stats.expiringSoon,
            filter: 'EXPIRING_SOON' as StatusFilter,
            cls: 'bg-[#FFF2CC] dark:bg-[#3E2A00] border-[#7A4F00]/25 text-[#7A4F00] dark:text-[#FFD670]',
          },
          {
            label: 'Expired',
            count: stats.expired,
            filter: 'EXPIRED' as StatusFilter,
            cls: 'bg-[#FFE2E2] dark:bg-[#4D1010] border-[#9B1111]/25 text-[#9B1111] dark:text-[#FFB4AB]',
          },
        ].map((tile) => {
          const active = filterState.statusFilter === tile.filter;
          return (
            <button
              key={tile.label}
              type="button"
              onClick={() => onStatusFilterChange(tile.filter)}
              className={`rounded-xl border p-3.5 text-left transition-all cursor-pointer ${tile.cls} ${
                active ? 'ring-2 ring-[#0B4C2A] dark:ring-[#7ADBA0]' : ''
              }`}
            >
              <div className="text-2xl font-bold tabular-nums font-display">{tile.count}</div>
              <div className="text-xs font-semibold opacity-85 mt-0.5">{tile.label}</div>
            </button>
          );
        })}
      </div>

      {/* Primary Action Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onCreateDriver}
          className="h-9 px-4 rounded-xl bg-[#0B4C2A] hover:bg-[#083B20] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Register Driver
        </button>

        <button
          type="button"
          onClick={onImportCsv}
          className="h-9 px-3.5 rounded-xl border border-[#C2CCC4] dark:border-[#3A483F] bg-white dark:bg-[#152019] hover:bg-[#EEF2EC] dark:hover:bg-[#1E2B23] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
        >
          <Upload className="w-4 h-4" />
          Bulk CSV Import
        </button>

        <button
          type="button"
          disabled={stats.total === 0}
          onClick={onExportCsv}
          className="h-9 px-3.5 rounded-xl border border-[#C2CCC4] dark:border-[#3A483F] bg-white dark:bg-[#152019] hover:bg-[#EEF2EC] dark:hover:bg-[#1E2B23] disabled:opacity-45 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
        >
          <Download className="w-4 h-4" />
          Export CSV
        </button>

        <button
          type="button"
          disabled={stats.total === 0}
          onClick={onExportTablePdf}
          className="h-9 px-3.5 rounded-xl border border-[#C2CCC4] dark:border-[#3A483F] bg-white dark:bg-[#152019] hover:bg-[#EEF2EC] dark:hover:bg-[#1E2B23] disabled:opacity-45 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
        >
          <FileText className="w-4 h-4" />
          Export PDF Table
        </button>

        <button
          type="button"
          disabled={records.length === 0}
          onClick={onPrintFilteredPasses}
          className="h-9 px-3.5 rounded-xl border border-[#C2CCC4] dark:border-[#3A483F] bg-white dark:bg-[#152019] hover:bg-[#EEF2EC] dark:hover:bg-[#1E2B23] disabled:opacity-45 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
        >
          <Printer className="w-4 h-4" />
          Print Filtered ({records.length})
        </button>

        <button
          type="button"
          onClick={() => {
            if (isSelecting) {
              setSelectionMode(false);
              onClearSelection();
            } else {
              setSelectionMode(true);
            }
          }}
          className={`h-9 px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
            isSelecting
              ? 'bg-[#D2F0DB] dark:bg-[#0D4E2B] border-[#0B4C2A]/40 text-[#042111] dark:text-[#D2F0DB]'
              : 'border-[#C2CCC4] dark:border-[#3A483F] bg-white dark:bg-[#152019] hover:bg-[#EEF2EC]'
          }`}
        >
          <CheckSquare className="w-4 h-4" />
          {selectedRecordIds.size > 0
            ? `Selected (${selectedRecordIds.size})`
            : 'Select to Print'}
        </button>

        {stats.expired > 0 && (
          <button
            type="button"
            onClick={() => setShowPurgeConfirm(true)}
            className="h-9 px-3.5 rounded-xl border border-[#D32F2F]/50 text-[#D32F2F] dark:text-[#FFB4AB] hover:bg-[#FFE2E2]/50 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            Purge Expired ({stats.expired})
          </button>
        )}
      </div>

      {/* Backup & Settings 2-column strip */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white dark:bg-[#152019] border border-[#C2CCC4] dark:border-[#3A483F] p-4 flex flex-col justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-[#151D17] dark:text-[#E2EAE4]">
              Offline Backup &amp; Restoration
            </h3>
            <p className="text-xs text-[#424E45] dark:text-[#B8C4BB] mt-0.5">
              Archives all {stats.total} record(s) &amp; {stats.withPhoto} vehicle photo(s) into a
              portable .zip
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isBackupBusy || stats.total === 0}
              onClick={onCreateBackupZip}
              className="h-9 px-3.5 rounded-lg bg-[#0B4C2A] hover:bg-[#083B20] disabled:opacity-45 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
            >
              <Archive className="w-4 h-4" />
              Full Backup (.zip)
            </button>
            <label className="h-9 px-3.5 rounded-lg border border-[#C2CCC4] dark:border-[#3A483F] hover:bg-[#EEF2EC] dark:hover:bg-[#1E2B23] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer">
              <Upload className="w-4 h-4" />
              Restore Backup
              <input
                type="file"
                accept=".zip,application/zip"
                disabled={isBackupBusy}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) onRestoreBackupZip(file);
                }}
                className="hidden"
              />
            </label>
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#152019] border border-[#C2CCC4] dark:border-[#3A483F] p-4 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-[#151D17] dark:text-[#E2EAE4]">
              Institution &amp; Sticker Settings
            </h3>
            <p className="text-xs text-[#424E45] dark:text-[#B8C4BB] mt-0.5 truncate">
              {resolveInstitutionTitle(institutionSettings)} · {spec.title} ({spec.widthMm}×
              {spec.heightMm} mm)
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            className="h-9 px-3.5 rounded-lg border border-[#C2CCC4] dark:border-[#3A483F] hover:bg-[#EEF2EC] dark:hover:bg-[#1E2B23] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Settings className="w-4 h-4" />
            Configure
          </button>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="rounded-2xl bg-white dark:bg-[#152019] border border-[#C2CCC4] dark:border-[#3A483F] p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-[#424E45] dark:text-[#B8C4BB] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={filterState.searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              placeholder="Search by plate, driver name, license no., or code"
              className="w-full h-9 pl-9 pr-8 rounded-lg border border-[#C2CCC4] dark:border-[#3A483F] bg-[#F6F8F5] dark:bg-[#0D1410] text-xs text-[#151D17] dark:text-[#E2EAE4] focus:outline-none focus:border-[#0B4C2A]"
            />
            {filterState.searchQuery && (
              <button
                type="button"
                onClick={() => onSearchQueryChange('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#424E45] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <input
            type="date"
            aria-label="Filter expiration date"
            value={filterState.expirationDateFilterIso ?? ''}
            onChange={(e) => onExpirationDateChange(e.target.value || null)}
            className="h-9 px-2.5 rounded-lg border border-[#C2CCC4] dark:border-[#3A483F] bg-[#F6F8F5] dark:bg-[#0D1410] text-xs"
          />

          {availableVehicleTypes.length > 0 && (
            <select
              aria-label="Filter by vehicle type"
              value={filterState.vehicleTypeFilter ?? ''}
              onChange={(e) => onVehicleTypeFilterChange(e.target.value || null)}
              className="h-9 px-2.5 rounded-lg border border-[#C2CCC4] dark:border-[#3A483F] bg-[#F6F8F5] dark:bg-[#0D1410] text-xs"
            >
              <option value="">All Types</option>
              {availableVehicleTypes.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          )}

          {(filterState.searchQuery ||
            filterState.expirationDateFilterIso ||
            filterState.statusFilter !== 'ALL' ||
            filterState.vehicleTypeFilter) && (
            <button
              type="button"
              onClick={onClearFilters}
              className="h-9 px-2.5 rounded-lg text-xs font-semibold text-[#0B4C2A] dark:text-[#7ADBA0] hover:bg-[#D2F0DB]/50 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Filters
            </button>
          )}
        </div>

        {isSelecting && records.length > 0 && (
          <div className="rounded-xl bg-[#D2F0DB] dark:bg-[#0D4E2B] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold text-[#042111] dark:text-[#D2F0DB]">
              {selectedRecordIds.size} pass(es) selected for printing
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onSelectAllFiltered}
                className="px-2.5 py-1 rounded-md text-xs font-semibold text-[#042111] dark:text-[#D2F0DB] hover:bg-black/5 cursor-pointer"
              >
                All ({records.length})
              </button>
              {selectedRecordIds.size > 0 && (
                <button
                  type="button"
                  onClick={onClearSelection}
                  className="px-2.5 py-1 rounded-md text-xs font-semibold text-[#042111] dark:text-[#D2F0DB] hover:bg-black/5 cursor-pointer"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                disabled={selectedRecordIds.size === 0}
                onClick={onPrintSelectedPasses}
                className="px-3 py-1.5 rounded-lg bg-[#0B4C2A] text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-45 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Print ({selectedRecordIds.size})
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Admin Records List */}
      {records.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#152019] border border-[#C2CCC4] dark:border-[#3A483F] p-8 text-center space-y-2">
          <h3 className="text-base font-bold font-display text-[#151D17] dark:text-[#E2EAE4]">
            {stats.total === 0 ? 'Database is empty' : 'No records match the current filter'}
          </h3>
          <p className="text-sm text-[#424E45] dark:text-[#B8C4BB]">
            {stats.total === 0
              ? 'Use Register Driver or Bulk CSV Import above to add vehicle records.'
              : 'Reset your search or status filter to view all records.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {records.map((record) => {
            const status = evaluatePassStatus(record.expirationDateIso);
            const selected = selectedRecordIds.has(record.id);
            return (
              <div
                key={record.id}
                className={`rounded-2xl bg-white dark:bg-[#152019] border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  selected
                    ? 'border-[#0B4C2A] ring-2 ring-[#0B4C2A]/20'
                    : 'border-[#C2CCC4] dark:border-[#3A483F]'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  {isSelecting && (
                    <button
                      type="button"
                      onClick={() => onToggleRecordSelection(record.id)}
                      className="mt-2 text-[#0B4C2A] dark:text-[#7ADBA0] shrink-0 cursor-pointer"
                    >
                      {selected ? (
                        <CheckSquare className="w-5 h-5" />
                      ) : (
                        <Square className="w-5 h-5 text-[#727F75]" />
                      )}
                    </button>
                  )}

                  <VehiclePhotoThumbnail
                    record={record}
                    sizeClass="w-14 h-14"
                    onClick={() => onViewImage(record)}
                  />

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-base font-mono-tabular text-[#151D17] dark:text-[#E2EAE4]">
                        {record.licensePlate}
                      </span>
                      <StatusLabel status={status} />
                    </div>
                    <div className="text-sm font-semibold text-[#151D17] dark:text-[#E2EAE4]">
                      {record.driverName} · {record.vehicleType}
                    </div>
                    <div className="text-xs text-[#424E45] dark:text-[#B8C4BB] flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                      <span className="font-mono-tabular">{record.driverLicenseNumber}</span>
                      <span aria-hidden="true">·</span>
                      <span>{record.stationLocation}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">{record.internalRegCode}</span>
                      <span aria-hidden="true">·</span>
                      <span>Exp {formatDisplayDate(record.expirationDateIso)}</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onViewPass(record)}
                    className="h-8 px-2.5 rounded-lg border border-[#C2CCC4] dark:border-[#3A483F] hover:bg-[#EEF2EC] dark:hover:bg-[#1E2B23] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    Pass
                  </button>
                  <button
                    type="button"
                    onClick={() => onEditDriver(record)}
                    className="h-8 px-2.5 rounded-lg border border-[#C2CCC4] dark:border-[#3A483F] hover:bg-[#EEF2EC] dark:hover:bg-[#1E2B23] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => onRenewDriver(record)}
                    className="h-8 px-2.5 rounded-lg bg-[#D2F0DB] dark:bg-[#0D4E2B] hover:bg-[#BCE7CA] text-[#042111] dark:text-[#D2F0DB] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Renew
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingDelete(record)}
                    className="h-8 px-2.5 rounded-lg border border-[#D32F2F]/35 text-[#D32F2F] dark:text-[#FFB4AB] hover:bg-[#FFE2E2]/60 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
