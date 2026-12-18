import React, { useState } from 'react';
import {
  Camera,
  CheckSquare,
  FileText,
  Grid,
  List,
  Printer,
  RotateCcw,
  Search,
  Square,
  X,
} from 'lucide-react';
import { StatusLabel, VehiclePhotoThumbnail } from '../components/StatusComponents';
import type {
  DateFilterMode,
  PhotoFilter,
  RegistryFilterState,
  RegistryStats,
  SearchFieldFilter,
  SortOrder,
  StatusFilter,
  VehicleRecord,
} from '../types/gatepass';
import { evaluatePassStatus, formatDisplayDate } from '../utils/dateUtils';

interface RegistryScreenProps {
  records: VehicleRecord[];
  stats: RegistryStats;
  filterState: RegistryFilterState;
  availableVehicleTypes: string[];
  selectedRecordIds: Set<number>;
  onSearchQueryChange: (q: string) => void;
  onSearchFieldChange: (f: SearchFieldFilter) => void;
  onStatusFilterChange: (s: StatusFilter) => void;
  onPhotoFilterChange: (p: PhotoFilter) => void;
  onVehicleTypeFilterChange: (t: string | null) => void;
  onExpirationDateChange: (iso: string | null) => void;
  onDateFilterModeChange: (m: DateFilterMode) => void;
  onSortOrderChange: (s: SortOrder) => void;
  onClearFilters: () => void;
  onToggleRecordSelection: (id: number) => void;
  onSelectAllFiltered: () => void;
  onClearSelection: () => void;
  onPrintFilteredPasses: () => void;
  onPrintSelectedPasses: () => void;
  onExportTablePdf: () => void;
  onRecordClick: (record: VehicleRecord) => void;
  onViewImageClick: (record: VehicleRecord) => void;
  onOpenAdminClick: () => void;
}

const SEARCH_FIELDS: { value: SearchFieldFilter; label: string }[] = [
  { value: 'ALL', label: 'All Fields' },
  { value: 'LICENSE_NUMBER', label: 'License No.' },
  { value: 'PLATE', label: 'Plate' },
  { value: 'DRIVER_NAME', label: 'Driver' },
];

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: 'ALL', label: 'All Statuses' },
  { value: 'VALID', label: 'Approved' },
  { value: 'EXPIRING_SOON', label: 'Expiring Soon' },
  { value: 'EXPIRED', label: 'Expired' },
];

export const RegistryScreen: React.FC<RegistryScreenProps> = ({
  records,
  stats,
  filterState,
  availableVehicleTypes,
  selectedRecordIds,
  onSearchQueryChange,
  onSearchFieldChange,
  onStatusFilterChange,
  onPhotoFilterChange,
  onVehicleTypeFilterChange,
  onExpirationDateChange,
  onDateFilterModeChange,
  onSortOrderChange,
  onClearFilters,
  onToggleRecordSelection,
  onSelectAllFiltered,
  onClearSelection,
  onPrintFilteredPasses,
  onPrintSelectedPasses,
  onExportTablePdf,
  onRecordClick,
  onViewImageClick,
  onOpenAdminClick,
}) => {
  const [showGalleryGrid, setShowGalleryGrid] = useState(false);
  const [selectionMode, setSelectionMode] = useState(false);
  const isSelecting = selectionMode || selectedRecordIds.size > 0;

  const hasActiveFilters =
    filterState.searchQuery.trim() !== '' ||
    filterState.searchField !== 'ALL' ||
    filterState.statusFilter !== 'ALL' ||
    filterState.photoFilter !== 'ALL' ||
    filterState.vehicleTypeFilter !== null ||
    filterState.expirationDateFilterIso !== null;

  return (
    <div className="space-y-4">
      {/* Search & Controls Bar */}
      <div className="rounded-2xl bg-white dark:bg-[#152019] border border-[#C2CCC4] dark:border-[#3A483F] p-4 space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-[#424E45] dark:text-[#B8C4BB] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={filterState.searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              placeholder={
                filterState.searchField === 'LICENSE_NUMBER'
                  ? 'Filter by driver license number...'
                  : filterState.searchField === 'PLATE'
                    ? 'Filter by vehicle license plate...'
                    : filterState.searchField === 'DRIVER_NAME'
                      ? 'Filter by driver name...'
                      : 'Search license no., plate, driver, or internal code'
              }
              className="w-full h-10 pl-9 pr-9 rounded-xl border border-[#C2CCC4] dark:border-[#3A483F] bg-[#F6F8F5] dark:bg-[#0D1410] text-sm text-[#151D17] dark:text-[#E2EAE4] placeholder:text-[#727F75] focus:outline-none focus:border-[#0B4C2A] dark:focus:border-[#7ADBA0]"
            />
            {filterState.searchQuery && (
              <button
                type="button"
                onClick={() => onSearchQueryChange('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-[#424E45] dark:text-[#B8C4BB] hover:bg-black/5 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* View Mode Segmented Switch */}
          <div className="inline-flex items-center p-1 rounded-xl bg-[#EEF2EC] dark:bg-[#0D1410] border border-[#C2CCC4]/70 dark:border-[#3A483F] shrink-0">
            <button
              type="button"
              onClick={() => setShowGalleryGrid(false)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                !showGalleryGrid
                  ? 'bg-white dark:bg-[#1E2B23] text-[#151D17] dark:text-[#E2EAE4] shadow-xs'
                  : 'text-[#424E45] dark:text-[#B8C4BB] hover:text-[#151D17]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              List
            </button>
            <button
              type="button"
              onClick={() => setShowGalleryGrid(true)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                showGalleryGrid
                  ? 'bg-white dark:bg-[#1E2B23] text-[#151D17] dark:text-[#E2EAE4] shadow-xs'
                  : 'text-[#424E45] dark:text-[#B8C4BB] hover:text-[#151D17]'
              }`}
            >
              <Grid className="w-3.5 h-3.5" />
              Gallery ({stats.withPhoto}/{stats.total})
            </button>
          </div>
        </div>

        {/* Filter Controls Row */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Search Field Scope */}
          <div className="inline-flex items-center p-0.5 rounded-lg bg-[#EEF2EC] dark:bg-[#0D1410] border border-[#C2CCC4]/60 dark:border-[#3A483F]">
            {SEARCH_FIELDS.map((field) => (
              <button
                key={field.value}
                type="button"
                onClick={() => onSearchFieldChange(field.value)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  filterState.searchField === field.value
                    ? 'bg-white dark:bg-[#1E2B23] text-[#0B4C2A] dark:text-[#7ADBA0] font-semibold shadow-xs'
                    : 'text-[#424E45] dark:text-[#B8C4BB]'
                }`}
              >
                {field.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by status"
            value={filterState.statusFilter}
            onChange={(e) => onStatusFilterChange(e.target.value as StatusFilter)}
            className="h-8 px-2.5 rounded-lg border border-[#C2CCC4] dark:border-[#3A483F] bg-[#F6F8F5] dark:bg-[#0D1410] text-xs font-medium text-[#151D17] dark:text-[#E2EAE4]"
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          {availableVehicleTypes.length > 0 && (
            <select
              aria-label="Filter by vehicle type"
              value={filterState.vehicleTypeFilter ?? ''}
              onChange={(e) => onVehicleTypeFilterChange(e.target.value || null)}
              className="h-8 px-2.5 rounded-lg border border-[#C2CCC4] dark:border-[#3A483F] bg-[#F6F8F5] dark:bg-[#0D1410] text-xs font-medium text-[#151D17] dark:text-[#E2EAE4]"
            >
              <option value="">All Vehicle Types</option>
              {availableVehicleTypes.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() =>
              onPhotoFilterChange(filterState.photoFilter === 'WITH_PHOTO' ? 'ALL' : 'WITH_PHOTO')
            }
            className={`h-8 px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
              filterState.photoFilter === 'WITH_PHOTO'
                ? 'bg-[#D2F0DB] dark:bg-[#0D4E2B] border-[#0B4C2A]/40 text-[#042111] dark:text-[#D2F0DB]'
                : 'border-[#C2CCC4] dark:border-[#3A483F] text-[#424E45] dark:text-[#B8C4BB] hover:bg-[#EEF2EC] dark:hover:bg-[#1E2B23]'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            Has Photo ({stats.withPhoto})
          </button>

          <div className="inline-flex items-center gap-1.5">
            <input
              type="date"
              aria-label="Filter by expiration date"
              value={filterState.expirationDateFilterIso ?? ''}
              onChange={(e) => onExpirationDateChange(e.target.value || null)}
              className="h-8 px-2.5 rounded-lg border border-[#C2CCC4] dark:border-[#3A483F] bg-[#F6F8F5] dark:bg-[#0D1410] text-xs text-[#151D17] dark:text-[#E2EAE4]"
            />
            {filterState.expirationDateFilterIso && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    onDateFilterModeChange(
                      filterState.dateFilterMode === 'EXACT_DATE' ? 'ON_OR_BEFORE' : 'EXACT_DATE',
                    )
                  }
                  className="h-8 px-2.5 rounded-lg border border-[#0B4C2A]/40 bg-[#D2F0DB] dark:bg-[#0D4E2B] text-[#042111] dark:text-[#D2F0DB] text-xs font-semibold whitespace-nowrap cursor-pointer"
                >
                  {filterState.dateFilterMode === 'EXACT_DATE' ? 'Exact Date' : 'On or Before'}
                </button>
                <button
                  type="button"
                  onClick={() => onExpirationDateChange(null)}
                  title="Clear expiration date filter"
                  className="h-8 w-8 rounded-lg border border-[#C2CCC4] dark:border-[#3A483F] flex items-center justify-center text-[#424E45] hover:bg-[#EEF2EC] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>

          <select
            aria-label="Sort order"
            value={filterState.sortOrder}
            onChange={(e) => onSortOrderChange(e.target.value as SortOrder)}
            className="h-8 px-2.5 rounded-lg border border-[#C2CCC4] dark:border-[#3A483F] bg-[#F6F8F5] dark:bg-[#0D1410] text-xs font-medium text-[#151D17] dark:text-[#E2EAE4]"
          >
            <option value="SOONEST_EXPIRY">Sort: Soonest Expiry</option>
            <option value="RECENTLY_UPDATED">Sort: Recently Added</option>
            <option value="PLATE_ASC">Sort: Plate A–Z</option>
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onClearFilters}
              className="h-8 px-2.5 rounded-lg text-xs font-semibold text-[#0B4C2A] dark:text-[#7ADBA0] hover:bg-[#D2F0DB]/50 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Filters
            </button>
          )}
        </div>

        {/* Batch Actions & Export Bar */}
        <div className="pt-2.5 border-t border-[#C2CCC4]/60 dark:border-[#3A483F]/60 flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs text-[#424E45] dark:text-[#B8C4BB] tabular-nums">
            Showing <strong className="text-[#151D17] dark:text-[#E2EAE4]">{records.length}</strong> of{' '}
            {stats.total} vehicle(s)
          </div>

          <div className="flex flex-wrap items-center gap-2">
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
              className={`h-8 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                isSelecting
                  ? 'bg-[#D2F0DB] dark:bg-[#0D4E2B] border-[#0B4C2A]/40 text-[#042111] dark:text-[#D2F0DB]'
                  : 'border-[#C2CCC4] dark:border-[#3A483F] hover:bg-[#EEF2EC] dark:hover:bg-[#1E2B23]'
              }`}
            >
              <CheckSquare className="w-3.5 h-3.5" />
              {selectedRecordIds.size > 0
                ? `Selected (${selectedRecordIds.size})`
                : 'Select to Print'}
            </button>

            {isSelecting && records.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={onSelectAllFiltered}
                  className="h-8 px-2.5 rounded-lg text-xs font-semibold text-[#0B4C2A] dark:text-[#7ADBA0] hover:bg-[#D2F0DB]/50 whitespace-nowrap cursor-pointer"
                >
                  All ({records.length})
                </button>
                {selectedRecordIds.size > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={onClearSelection}
                      className="h-8 px-2.5 rounded-lg text-xs font-semibold text-[#424E45] hover:bg-[#EEF2EC] whitespace-nowrap cursor-pointer"
                    >
                      Clear
                    </button>
                    <button
                      type="button"
                      onClick={onPrintSelectedPasses}
                      className="h-8 px-3 rounded-lg bg-[#0B4C2A] hover:bg-[#083B20] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      Print Selected ({selectedRecordIds.size})
                    </button>
                  </>
                )}
              </>
            )}

            <button
              type="button"
              disabled={records.length === 0}
              onClick={onPrintFilteredPasses}
              className="h-8 px-3 rounded-lg border border-[#C2CCC4] dark:border-[#3A483F] hover:bg-[#EEF2EC] dark:hover:bg-[#1E2B23] disabled:opacity-45 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Filtered ({records.length})
            </button>

            <button
              type="button"
              disabled={stats.total === 0}
              onClick={onExportTablePdf}
              className="h-8 px-3 rounded-lg border border-[#C2CCC4] dark:border-[#3A483F] hover:bg-[#EEF2EC] dark:hover:bg-[#1E2B23] disabled:opacity-45 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
            >
              <FileText className="w-3.5 h-3.5" />
              Export PDF Table
            </button>
          </div>
        </div>
      </div>

      {/* Empty State or Data View */}
      {records.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#152019] border border-[#C2CCC4] dark:border-[#3A483F] p-10 text-center space-y-3">
          <h3 className="text-base font-bold font-display text-[#151D17] dark:text-[#E2EAE4]">
            {stats.total === 0 ? 'No vehicles registered yet' : 'No matching vehicles'}
          </h3>
          <p className="text-sm text-[#424E45] dark:text-[#B8C4BB] max-w-md mx-auto">
            {stats.total === 0
              ? 'Open the Admin tab to register individual drivers or import a bulk CSV file.'
              : 'Try adjusting your search query, status filter, or expiration date.'}
          </p>
          {stats.total === 0 ? (
            <button
              type="button"
              onClick={onOpenAdminClick}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0B4C2A] hover:bg-[#083B20] text-white text-xs font-semibold cursor-pointer"
            >
              Open Admin Dashboard
            </button>
          ) : (
            <button
              type="button"
              onClick={onClearFilters}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#C2CCC4] dark:border-[#3A483F] text-xs font-semibold hover:bg-[#EEF2EC] cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : showGalleryGrid ? (
        /* Vehicle Photo Gallery Grid */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {records.map((record) => {
            const status = evaluatePassStatus(record.expirationDateIso);
            const selected = selectedRecordIds.has(record.id);
            return (
              <div
                key={record.id}
                className={`rounded-2xl bg-white dark:bg-[#152019] border overflow-hidden transition-colors ${
                  selected
                    ? 'border-[#0B4C2A] ring-2 ring-[#0B4C2A]/25'
                    : 'border-[#C2CCC4] dark:border-[#3A483F]'
                }`}
              >
                <div className="relative h-44 bg-[#EEF2EC] dark:bg-[#1E2B23]">
                  <VehiclePhotoThumbnail
                    record={record}
                    sizeClass="w-full h-full rounded-none border-0"
                    onClick={() => onViewImageClick(record)}
                  />
                  {isSelecting && (
                    <button
                      type="button"
                      onClick={() => onToggleRecordSelection(record.id)}
                      className="absolute top-2.5 left-2.5 w-8 h-8 rounded-lg bg-white/95 dark:bg-[#152019]/95 shadow-sm flex items-center justify-center text-[#0B4C2A] dark:text-[#7ADBA0] cursor-pointer"
                    >
                      {selected ? <CheckSquare className="w-5 h-5" /> : <Square className="w-5 h-5" />}
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onRecordClick(record)}
                  className="w-full p-3.5 text-left hover:bg-[#F6F8F5] dark:hover:bg-[#1E2B23]/50 transition-colors cursor-pointer space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm font-mono-tabular text-[#151D17] dark:text-[#E2EAE4] truncate">
                      {record.licensePlate}
                    </span>
                    <StatusLabel status={status} />
                  </div>
                  <div className="text-sm font-semibold text-[#151D17] dark:text-[#E2EAE4] truncate">
                    {record.driverName}
                  </div>
                  <div className="text-xs text-[#424E45] dark:text-[#B8C4BB] flex items-center gap-1.5 truncate">
                    <span>{record.vehicleType}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">Exp {formatDisplayDate(record.expirationDateIso)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular truncate">{record.internalRegCode}</span>
                  </div>
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        /* High-Density Registry Table / List */
        <div className="rounded-2xl bg-white dark:bg-[#152019] border border-[#C2CCC4] dark:border-[#3A483F] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#C2CCC4] dark:border-[#3A483F] bg-[#EEF2EC] dark:bg-[#1E2B23] text-xs font-semibold text-[#424E45] dark:text-[#B8C4BB]">
                  {isSelecting && <th className="py-2.5 pl-4 pr-2 w-10">Pick</th>}
                  <th className="py-2.5 px-4">Vehicle &amp; Plate</th>
                  <th className="py-2.5 px-4">Driver &amp; License</th>
                  <th className="py-2.5 px-4">Station &amp; Code</th>
                  <th className="py-2.5 px-4">Expires</th>
                  <th className="py-2.5 px-4 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#C2CCC4]/50 dark:divide-[#3A483F]/60 text-sm">
                {records.map((record) => {
                  const status = evaluatePassStatus(record.expirationDateIso);
                  const selected = selectedRecordIds.has(record.id);
                  return (
                    <tr
                      key={record.id}
                      onClick={() =>
                        isSelecting ? onToggleRecordSelection(record.id) : onRecordClick(record)
                      }
                      className={`hover:bg-[#F6F8F5] dark:hover:bg-[#1E2B23]/60 transition-colors cursor-pointer ${
                        selected ? 'bg-[#D2F0DB]/35 dark:bg-[#0D4E2B]/30' : ''
                      }`}
                    >
                      {isSelecting && (
                        <td
                          className="py-2.5 pl-4 pr-2"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleRecordSelection(record.id);
                          }}
                        >
                          <button
                            type="button"
                            className="text-[#0B4C2A] dark:text-[#7ADBA0] flex items-center cursor-pointer"
                          >
                            {selected ? (
                              <CheckSquare className="w-4 h-4" />
                            ) : (
                              <Square className="w-4 h-4 text-[#727F75]" />
                            )}
                          </button>
                        </td>
                      )}
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-3">
                          <VehiclePhotoThumbnail
                            record={record}
                            sizeClass="w-11 h-11"
                            onClick={
                              record.vehicleImagePath
                                ? () => onViewImageClick(record)
                                : undefined
                            }
                          />
                          <div className="min-w-0">
                            <div className="font-bold font-mono-tabular text-[#151D17] dark:text-[#E2EAE4]">
                              {record.licensePlate}
                            </div>
                            <div className="text-xs text-[#424E45] dark:text-[#B8C4BB]">
                              {record.vehicleType}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="font-semibold text-[#151D17] dark:text-[#E2EAE4]">
                          {record.driverName}
                        </div>
                        <div className="text-xs text-[#424E45] dark:text-[#B8C4BB] font-mono-tabular">
                          {record.driverLicenseNumber} · {record.phoneNumber}
                        </div>
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="text-[#151D17] dark:text-[#E2EAE4]">{record.stationLocation}</div>
                        <div className="text-xs text-[#424E45] dark:text-[#B8C4BB] font-mono-tabular">
                          {record.internalRegCode}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 tabular-nums font-mono-tabular text-xs">
                        <div className="font-semibold text-[#151D17] dark:text-[#E2EAE4]">
                          {formatDisplayDate(record.expirationDateIso)}
                        </div>
                        <div className="text-[#424E45] dark:text-[#B8C4BB]">
                          Reg {formatDisplayDate(record.registrationDateIso)}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <StatusLabel status={status} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
