import React, { useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Camera,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
  X,
} from 'lucide-react';
import type {
  BackupArchivePreview,
  BulkImportOutcome,
  CsvParseResult,
  RestoreMode,
  RestoreOutcome,
} from '../types/gatepass';
import { formatDisplayDate } from '../utils/dateUtils';

export const CsvGuideDialog: React.FC<{
  onPickCsvFile: (file: File) => void;
  onDownloadTemplate: () => void;
  onDismiss: () => void;
}> = ({ onPickCsvFile, onDownloadTemplate, onDismiss }) => (
  <div
    className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4"
    onClick={onDismiss}
  >
    <div
      onClick={(e) => e.stopPropagation()}
      className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#152019] border border-[#C2CCC4] dark:border-[#3A483F] p-5 space-y-4"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <FileSpreadsheet className="w-5 h-5 text-[#0B4C2A] dark:text-[#7ADBA0]" />
          <h3 className="text-base font-bold font-display text-[#151D17] dark:text-[#E2EAE4]">
            Bulk CSV Driver Import
          </h3>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="p-1.5 rounded-lg hover:bg-[#EEF2EC] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <p className="text-xs text-[#424E45] dark:text-[#B8C4BB] leading-relaxed">
        Upload a CSV file with driver and vehicle registration columns. Missing expiration dates
        automatically default to 1 year after registration date.
      </p>

      <div className="rounded-xl bg-[#EEF2EC] dark:bg-[#0D1410] p-3 text-[11px] font-mono-tabular text-[#151D17] dark:text-[#E2EAE4] overflow-x-auto">
        driver_name, license_plate, driver_license_number, phone_number, station_location,
        vehicle_type, registration_date, expiration_date, internal_reg_code
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onDownloadTemplate}
          className="h-9 px-3.5 rounded-lg border border-[#C2CCC4] dark:border-[#3A483F] hover:bg-[#EEF2EC] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          Download Template
        </button>
        <label className="h-9 px-4 rounded-lg bg-[#0B4C2A] hover:bg-[#083B20] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
          <Upload className="w-3.5 h-3.5" />
          Select CSV File
          <input
            type="file"
            accept=".csv,text/csv,text/plain"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) onPickCsvFile(file);
            }}
            className="hidden"
          />
        </label>
      </div>
    </div>
  </div>
);

export const CsvPreviewImportDialog: React.FC<{
  parseResult: CsvParseResult;
  onConfirmImport: () => void;
  onDismiss: () => void;
}> = ({ parseResult, onConfirmImport, onDismiss }) => (
  <div
    className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4"
    onClick={onDismiss}
  >
    <div
      onClick={(e) => e.stopPropagation()}
      className="w-full max-w-lg max-h-[85vh] rounded-2xl bg-white dark:bg-[#152019] border border-[#C2CCC4] dark:border-[#3A483F] flex flex-col overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-[#C2CCC4]/70 dark:border-[#3A483F] flex items-center justify-between">
        <h3 className="text-base font-bold font-display text-[#151D17] dark:text-[#E2EAE4]">
          CSV Import Preview
        </h3>
        <button type="button" onClick={onDismiss} className="p-1.5 rounded-lg cursor-pointer">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-5 overflow-y-auto space-y-3">
        <div className="rounded-xl bg-[#D2F0DB] dark:bg-[#0D4E2B] px-3.5 py-2.5 text-xs font-semibold text-[#042111] dark:text-[#D2F0DB] tabular-nums">
          {parseResult.validRows.length} valid row(s) ready out of {parseResult.totalDataRows} data
          row(s)
        </div>

        {parseResult.errors.length > 0 && (
          <div className="rounded-xl bg-[#FFE2E2] dark:bg-[#4D1010] p-3 text-xs text-[#9B1111] dark:text-[#FFB4AB] space-y-1">
            <div className="font-bold">Skipped rows ({parseResult.errors.length}):</div>
            {parseResult.errors.slice(0, 5).map((err, i) => (
              <div key={i}>{err}</div>
            ))}
          </div>
        )}

        <div className="space-y-2">
          {parseResult.validRows.slice(0, 5).map((row, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-[#C2CCC4] dark:border-[#3A483F] p-3 text-xs"
            >
              <div className="font-bold text-[#151D17] dark:text-[#E2EAE4]">
                {row.licensePlate} — {row.driverName}
              </div>
              <div className="text-[#424E45] dark:text-[#B8C4BB] mt-0.5 tabular-nums">
                {row.vehicleType} · {row.driverLicenseNumber} · Exp{' '}
                {formatDisplayDate(row.expirationDateIso)}
              </div>
            </div>
          ))}
          {parseResult.validRows.length > 5 && (
            <div className="text-xs text-[#424E45] dark:text-[#B8C4BB]">
              + {parseResult.validRows.length - 5} more rows
            </div>
          )}
        </div>
      </div>

      <div className="px-5 py-3.5 border-t border-[#C2CCC4]/70 dark:border-[#3A483F] flex justify-end gap-2">
        <button
          type="button"
          onClick={onDismiss}
          className="h-9 px-3.5 rounded-lg text-xs font-semibold hover:bg-[#EEF2EC] cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={parseResult.validRows.length === 0}
          onClick={onConfirmImport}
          className="h-9 px-4 rounded-lg bg-[#0B4C2A] hover:bg-[#083B20] disabled:opacity-45 text-white text-xs font-semibold cursor-pointer"
        >
          Import {parseResult.validRows.length} Records
        </button>
      </div>
    </div>
  </div>
);

export const CsvOutcomeDialog: React.FC<{
  outcome: BulkImportOutcome;
  onDismiss: () => void;
}> = ({ outcome, onDismiss }) => (
  <div
    className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4"
    onClick={onDismiss}
  >
    <div
      onClick={(e) => e.stopPropagation()}
      className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#152019] border border-[#C2CCC4] dark:border-[#3A483F] p-5 space-y-4"
    >
      <div className="flex items-center gap-2.5">
        <CheckCircle2 className="w-6 h-6 text-[#168A47]" />
        <h3 className="text-base font-bold font-display">Bulk Import Complete</h3>
      </div>
      <div className="text-sm space-y-1 tabular-nums">
        <div>New drivers added: {outcome.insertedCount}</div>
        <div>Existing drivers updated: {outcome.updatedCount}</div>
        {outcome.parseErrors.length > 0 && (
          <div className="text-[#D32F2F]">Skipped rows: {outcome.parseErrors.length}</div>
        )}
      </div>
      <div className="flex justify-end">
        <button
          type="button"
          onClick={onDismiss}
          className="h-9 px-4 rounded-lg bg-[#0B4C2A] text-white text-xs font-semibold cursor-pointer"
        >
          Done
        </button>
      </div>
    </div>
  </div>
);

export const RestoreBackupPreviewDialog: React.FC<{
  preview: BackupArchivePreview;
  onConfirmRestore: (mode: RestoreMode) => void;
  onDismiss: () => void;
}> = ({ preview, onConfirmRestore, onDismiss }) => {
  const [selectedMode, setSelectedMode] = useState<RestoreMode>('MERGE');
  const photoCount = Object.keys(preview.photoDataUrlsByName).length;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4"
      onClick={onDismiss}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[88vh] rounded-2xl bg-white dark:bg-[#152019] border border-[#C2CCC4] dark:border-[#3A483F] flex flex-col overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-[#C2CCC4]/70 dark:border-[#3A483F] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Archive className="w-5 h-5 text-[#0B4C2A] dark:text-[#7ADBA0]" />
            <h3 className="text-base font-bold font-display">Restore Offline Backup</h3>
          </div>
          <button type="button" onClick={onDismiss} className="p-1.5 rounded-lg cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <div className="rounded-xl bg-[#D2F0DB] dark:bg-[#0D4E2B] px-3.5 py-2.5 text-xs text-[#042111] dark:text-[#D2F0DB]">
            <div className="font-bold">
              Backup Snapshot ({formatDisplayDate(preview.createdAtIso)})
            </div>
            <div className="mt-0.5 tabular-nums">
              {preview.records.length} vehicle record(s) · {photoCount} vehicle photo(s)
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-[#0B4C2A] dark:text-[#7ADBA0]">
              Select Restore Mode
            </div>

            <button
              type="button"
              onClick={() => setSelectedMode('MERGE')}
              className={`w-full text-left p-3 rounded-xl border flex items-start gap-2.5 cursor-pointer ${
                selectedMode === 'MERGE'
                  ? 'border-[#0B4C2A] bg-[#EEF2EC] dark:bg-[#1E2B23]'
                  : 'border-[#C2CCC4] dark:border-[#3A483F]'
              }`}
            >
              <input
                type="radio"
                checked={selectedMode === 'MERGE'}
                readOnly
                className="mt-1 accent-[#0B4C2A]"
              />
              <div>
                <div className="text-xs font-bold">Merge &amp; Update</div>
                <div className="text-[11px] text-[#424E45] dark:text-[#B8C4BB]">
                  Keep existing records, update matching passes, and add missing vehicles &amp;
                  photos.
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSelectedMode('REPLACE_ALL')}
              className={`w-full text-left p-3 rounded-xl border flex items-start gap-2.5 cursor-pointer ${
                selectedMode === 'REPLACE_ALL'
                  ? 'border-[#D32F2F] bg-[#FFE2E2]/40 dark:bg-[#4D1010]/40'
                  : 'border-[#C2CCC4] dark:border-[#3A483F]'
              }`}
            >
              <input
                type="radio"
                checked={selectedMode === 'REPLACE_ALL'}
                readOnly
                className="mt-1 accent-[#D32F2F]"
              />
              <div>
                <div className="text-xs font-bold text-[#D32F2F] dark:text-[#FFB4AB]">
                  Replace Entire Database
                </div>
                <div className="text-[11px] text-[#424E45] dark:text-[#B8C4BB]">
                  Delete all current local records &amp; photos, then restore only this backup.
                </div>
              </div>
            </button>

            {selectedMode === 'REPLACE_ALL' && (
              <div className="rounded-xl bg-[#FFE2E2] dark:bg-[#4D1010] p-2.5 text-xs text-[#9B1111] dark:text-[#FFB4AB] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>All current records not in this backup file will be permanently erased.</span>
              </div>
            )}
          </div>

          {preview.records.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-[#424E45] dark:text-[#B8C4BB]">Preview</div>
              {preview.records.slice(0, 4).map((entry, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-[#C2CCC4] dark:border-[#3A483F] p-2.5 flex items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="font-bold">
                      {entry.licensePlate} — {entry.driverName}
                    </div>
                    <div className="text-[#424E45] dark:text-[#B8C4BB] tabular-nums">
                      {entry.vehicleType} · Exp {formatDisplayDate(entry.expirationDateIso)}
                    </div>
                  </div>
                  {entry.imageFileName && preview.photoDataUrlsByName[entry.imageFileName] && (
                    <Camera className="w-4 h-4 text-[#0B4C2A] dark:text-[#7ADBA0] shrink-0" />
                  )}
                </div>
              ))}
              {preview.records.length > 4 && (
                <div className="text-xs text-[#424E45] dark:text-[#B8C4BB]">
                  + {preview.records.length - 4} more vehicle(s)
                </div>
              )}
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-[#C2CCC4]/70 dark:border-[#3A483F] flex justify-end gap-2">
          <button
            type="button"
            onClick={onDismiss}
            className="h-9 px-3.5 rounded-lg text-xs font-semibold hover:bg-[#EEF2EC] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={preview.records.length === 0 && selectedMode !== 'REPLACE_ALL'}
            onClick={() => onConfirmRestore(selectedMode)}
            className={`h-9 px-4 rounded-lg text-white text-xs font-semibold cursor-pointer ${
              selectedMode === 'REPLACE_ALL'
                ? 'bg-[#D32F2F] hover:bg-[#B71C1C]'
                : 'bg-[#0B4C2A] hover:bg-[#083B20]'
            }`}
          >
            {selectedMode === 'REPLACE_ALL' ? 'Replace & Restore' : 'Restore Backup'}
          </button>
        </div>
      </div>
    </div>
  );
};

export const RestoreOutcomeDialog: React.FC<{
  outcome: RestoreOutcome;
  onDismiss: () => void;
}> = ({ outcome, onDismiss }) => (
  <div
    className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4"
    onClick={onDismiss}
  >
    <div
      onClick={(e) => e.stopPropagation()}
      className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#152019] border border-[#C2CCC4] dark:border-[#3A483F] p-5 space-y-4"
    >
      <div className="flex items-center gap-2.5">
        <CheckCircle2 className="w-6 h-6 text-[#168A47]" />
        <h3 className="text-base font-bold font-display">Restore Complete</h3>
      </div>
      <div className="text-sm space-y-1 tabular-nums">
        <div>
          Mode: {outcome.mode === 'REPLACE_ALL' ? 'Replace Entire Database' : 'Merge & Update'}
        </div>
        <div>Records added: {outcome.insertedCount}</div>
        <div>Records updated: {outcome.updatedCount}</div>
        <div>Vehicle photos restored: {outcome.restoredPhotoCount}</div>
      </div>
      <div className="flex justify-end">
        <button
          type="button"
          onClick={onDismiss}
          className="h-9 px-4 rounded-lg bg-[#0B4C2A] text-white text-xs font-semibold cursor-pointer"
        >
          Done
        </button>
      </div>
    </div>
  </div>
);
