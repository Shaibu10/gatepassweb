import React, { useRef, useState } from 'react';
import {
  FileText,
  Image,
  Printer,
  RotateCcw,
  Ruler,
  Settings,
  X,
} from 'lucide-react';
import { PassStickerCard } from './PassStickerCard';
import {
  STICKER_SIZES,
  STICKER_SIZE_LIST,
  resolveInstitutionTitle,
  type InstitutionSettings,
  type StickerPhysicalSizeKey,
  type VehicleRecord,
} from '../types/gatepass';
import { addOneYearIso, todayIso } from '../utils/dateUtils';
import { compressImageFileToDataUrl } from '../utils/imageUtils';
import { calculateStickerPageCount } from '../utils/pdfExporter';

interface PrintPassesDialogProps {
  records: VehicleRecord[];
  institutionSettings: InstitutionSettings;
  isBusy: boolean;
  onPrintNow: (records: VehicleRecord[], size: StickerPhysicalSizeKey) => void;
  onSavePdf: (records: VehicleRecord[], size: StickerPhysicalSizeKey) => void;
  onDismiss: () => void;
}

export const PrintPassesDialog: React.FC<PrintPassesDialogProps> = ({
  records,
  institutionSettings,
  isBusy,
  onPrintNow,
  onSavePdf,
  onDismiss,
}) => {
  const [selectedSize, setSelectedSize] = useState<StickerPhysicalSizeKey>(
    institutionSettings.stickerSize,
  );
  const spec = STICKER_SIZES[selectedSize];
  const pageCount = calculateStickerPageCount(records.length, selectedSize);
  const previewSettings: InstitutionSettings = {
    ...institutionSettings,
    stickerSize: selectedSize,
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4 no-print"
      onClick={() => !isBusy && onDismiss()}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[90vh] rounded-2xl bg-white dark:bg-[#152019] border border-[#C2CCC4] dark:border-[#3A483F] flex flex-col overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-[#C2CCC4]/70 dark:border-[#3A483F] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Printer className="w-5 h-5 text-[#0B4C2A] dark:text-[#7ADBA0]" />
            <h3 className="text-base font-bold font-display text-[#151D17] dark:text-[#E2EAE4]">
              Print Vehicle Stickers (1:1 Scale)
            </h3>
          </div>
          <button
            type="button"
            disabled={isBusy}
            onClick={onDismiss}
            className="p-1.5 rounded-lg hover:bg-[#EEF2EC] dark:hover:bg-[#1E2B23] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <div className="rounded-xl bg-[#D2F0DB] dark:bg-[#0D4E2B] border border-[#0B4C2A]/25 px-4 py-3">
            <div className="text-sm font-bold text-[#042111] dark:text-[#D2F0DB]">
              {records.length} Vehicle Sticker{records.length === 1 ? '' : 's'} Ready
            </div>
            <div className="text-xs text-[#042111]/85 dark:text-[#D2F0DB]/85 tabular-nums mt-0.5">
              Physical Size: {spec.dimensionsLabel} · {pageCount} A4 page
              {pageCount === 1 ? '' : 's'}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-[#0B4C2A] dark:text-[#7ADBA0]">
              Real Sticker Dimensions
            </div>
            <div className="flex flex-wrap gap-2">
              {STICKER_SIZE_LIST.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setSelectedSize(opt.key)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                    selectedSize === opt.key
                      ? 'bg-[#D2F0DB] dark:bg-[#0D4E2B] border-[#0B4C2A] text-[#042111] dark:text-[#D2F0DB]'
                      : 'border-[#C2CCC4] dark:border-[#3A483F] hover:bg-[#EEF2EC] dark:hover:bg-[#1E2B23]'
                  }`}
                >
                  {opt.sheetSummaryLabel}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <div className="text-xs font-semibold text-[#0B4C2A] dark:text-[#7ADBA0]">
              Sticker Preview ({resolveInstitutionTitle(institutionSettings)})
            </div>
            <div className="space-y-3">
              {records.slice(0, 3).map((rec) => (
                <PassStickerCard
                  key={rec.id}
                  record={rec}
                  institutionSettings={previewSettings}
                />
              ))}
            </div>
            {records.length > 3 && (
              <p className="text-xs text-[#424E45] dark:text-[#B8C4BB] text-center">
                + {records.length - 3} more vehicle sticker(s) included in this print batch
              </p>
            )}
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-[#C2CCC4]/70 dark:border-[#3A483F] flex items-center justify-end gap-2 bg-[#F6F8F5] dark:bg-[#0D1410]">
          <button
            type="button"
            disabled={isBusy}
            onClick={onDismiss}
            className="h-9 px-3.5 rounded-lg text-xs font-semibold hover:bg-[#EEF2EC] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isBusy || records.length === 0}
            onClick={() => onSavePdf(records, selectedSize)}
            className="h-9 px-3.5 rounded-lg border border-[#C2CCC4] dark:border-[#3A483F] bg-white dark:bg-[#152019] hover:bg-[#EEF2EC] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
          >
            <FileText className="w-3.5 h-3.5" />
            {isBusy ? 'Generating...' : 'Save PDF'}
          </button>
          <button
            type="button"
            disabled={isBusy || records.length === 0}
            onClick={() => onPrintNow(records, selectedSize)}
            className="h-9 px-4 rounded-lg bg-[#0B4C2A] hover:bg-[#083B20] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
          >
            <Printer className="w-3.5 h-3.5" />
            Print
          </button>
        </div>
      </div>
    </div>
  );
};

interface StickerSettingsDialogProps {
  currentSettings: InstitutionSettings;
  onSave: (payload: {
    institutionName: string;
    campusSubtitle: string;
    customLogoPath: string | null;
    stickerSize: StickerPhysicalSizeKey;
  }) => Promise<void>;
  onDismiss: () => void;
}

export const StickerSettingsDialog: React.FC<StickerSettingsDialogProps> = ({
  currentSettings,
  onSave,
  onDismiss,
}) => {
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const [institutionName, setInstitutionName] = useState(currentSettings.institutionName);
  const [campusSubtitle, setCampusSubtitle] = useState(currentSettings.campusSubtitle);
  const [customLogoPath, setCustomLogoPath] = useState<string | null>(
    currentSettings.customLogoPath,
  );
  const [stickerSize, setStickerSize] = useState<StickerPhysicalSizeKey>(
    currentSettings.stickerSize,
  );
  const [isSavingLogo, setIsSavingLogo] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const today = todayIso();
  const sampleRecord: VehicleRecord = {
    id: 0,
    driverName: 'Preview Driver',
    licensePlate: 'GR 9206-19',
    licensePlateNormalized: 'GR920619',
    registrationDateIso: today,
    expirationDateIso: addOneYearIso(today),
    driverLicenseNumber: 'DL-SAMPLE',
    driverLicenseNormalized: 'DLSAMPLE',
    phoneNumber: '0240000000',
    stationLocation: 'Main Gate',
    internalRegCode: 'SAMPLE-2026',
    vehicleType: 'Motorbike',
    vehicleImagePath: null,
    createdAtMillis: Date.now(),
    updatedAtMillis: Date.now(),
  };

  const previewSettings: InstitutionSettings = {
    institutionName,
    campusSubtitle,
    customLogoPath,
    stickerSize,
  };

  const handleLogoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setIsSavingLogo(true);
    setLogoError(null);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, {
        maxDimensionPx: 512,
        mimeType: 'image/png',
      });
      setCustomLogoPath(dataUrl);
    } catch {
      setLogoError('Unable to load selected logo image.');
    } finally {
      setIsSavingLogo(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await onSave({
        institutionName: institutionName.trim() || 'UMaT',
        campusSubtitle,
        customLogoPath,
        stickerSize,
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4"
      onClick={onDismiss}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[90vh] rounded-2xl bg-white dark:bg-[#152019] border border-[#C2CCC4] dark:border-[#3A483F] flex flex-col overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-[#C2CCC4]/70 dark:border-[#3A483F] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Settings className="w-5 h-5 text-[#0B4C2A] dark:text-[#7ADBA0]" />
            <h3 className="text-base font-bold font-display text-[#151D17] dark:text-[#E2EAE4]">
              Institution &amp; Sticker Settings
            </h3>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            className="p-1.5 rounded-lg hover:bg-[#EEF2EC] dark:hover:bg-[#1E2B23] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <p className="text-xs text-[#424E45] dark:text-[#B8C4BB]">
            Customize the institution header, crest, and true physical vehicle sticker print size.
          </p>

          <div>
            <label className="block text-xs font-semibold text-[#424E45] dark:text-[#B8C4BB] mb-1">
              Institution Name *
            </label>
            <input
              type="text"
              value={institutionName}
              onChange={(e) => setInstitutionName(e.target.value)}
              placeholder="e.g. UMaT"
              className="w-full h-10 px-3 rounded-xl border border-[#C2CCC4] dark:border-[#3A483F] bg-[#F6F8F5] dark:bg-[#0D1410] text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#424E45] dark:text-[#B8C4BB] mb-1">
              Campus / Location Lines (Optional)
            </label>
            <textarea
              rows={2}
              value={campusSubtitle}
              onChange={(e) => setCampusSubtitle(e.target.value)}
              placeholder={'e.g. ESSIKADO CAMPUS\n(SEKONDI TAKORADI)'}
              className="w-full p-3 rounded-xl border border-[#C2CCC4] dark:border-[#3A483F] bg-[#F6F8F5] dark:bg-[#0D1410] text-sm"
            />
          </div>

          <input
            ref={logoInputRef}
            type="file"
            accept="image/*"
            onChange={handleLogoFile}
            className="hidden"
          />
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isSavingLogo}
              onClick={() => logoInputRef.current?.click()}
              className="h-9 px-3.5 rounded-lg border border-[#C2CCC4] dark:border-[#3A483F] hover:bg-[#EEF2EC] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Image className="w-3.5 h-3.5" />
              {customLogoPath ? 'Change Crest' : 'Custom Crest'}
            </button>
            {customLogoPath && (
              <button
                type="button"
                onClick={() => setCustomLogoPath(null)}
                className="h-9 px-3 rounded-lg text-xs font-semibold text-[#424E45] hover:bg-[#EEF2EC] inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Default Crest
              </button>
            )}
          </div>
          {logoError && <p className="text-xs text-[#D32F2F]">{logoError}</p>}

          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0B4C2A] dark:text-[#7ADBA0]">
              <Ruler className="w-4 h-4" />
              <span>Real Vehicle Sticker Size (1:1 Print Scale)</span>
            </div>
            <div className="space-y-2">
              {STICKER_SIZE_LIST.map((opt) => {
                const selected = stickerSize === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setStickerSize(opt.key)}
                    className={`w-full text-left px-3.5 py-2.5 rounded-xl border transition-colors flex items-center gap-3 cursor-pointer ${
                      selected
                        ? 'bg-[#D2F0DB]/70 dark:bg-[#0D4E2B]/70 border-[#0B4C2A]'
                        : 'bg-[#F6F8F5] dark:bg-[#0D1410] border-[#C2CCC4] dark:border-[#3A483F]'
                    }`}
                  >
                    <input
                      type="radio"
                      checked={selected}
                      readOnly
                      className="accent-[#0B4C2A]"
                    />
                    <div>
                      <div className="text-xs font-bold text-[#151D17] dark:text-[#E2EAE4]">
                        {opt.title}
                      </div>
                      <div className="text-[11px] text-[#424E45] dark:text-[#B8C4BB] tabular-nums">
                        {opt.dimensionsLabel} · {opt.passesPerPage} per A4 sheet
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-[#0B4C2A] dark:text-[#7ADBA0]">
              Live Sticker Preview
            </div>
            <PassStickerCard record={sampleRecord} institutionSettings={previewSettings} />
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-[#C2CCC4]/70 dark:border-[#3A483F] flex items-center justify-end gap-2 bg-[#F6F8F5] dark:bg-[#0D1410]">
          <button
            type="button"
            onClick={onDismiss}
            className="h-9 px-3.5 rounded-lg text-xs font-semibold hover:bg-[#EEF2EC] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSaving || isSavingLogo}
            className="h-9 px-4 rounded-lg bg-[#0B4C2A] hover:bg-[#083B20] text-white text-xs font-semibold cursor-pointer disabled:opacity-45"
          >
            {isSaving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>
    </div>
  );
};
