import React, { useState } from 'react';
import {
  Edit3,
  Printer,
  RefreshCw,
  RotateCcw,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { PassStickerCard } from './PassStickerCard';
import {
  ExpiredRedAlertBanner,
  StatusLabel,
  VehiclePhotoBanner,
  VehicleTypeIcon,
} from './StatusComponents';
import {
  STICKER_SIZES,
  type InstitutionSettings,
  type VehicleRecord,
} from '../types/gatepass';
import { daysUntilExpiration, evaluatePassStatus, formatDisplayDate } from '../utils/dateUtils';

interface VehicleDetailDialogProps {
  record: VehicleRecord;
  institutionSettings: InstitutionSettings;
  isAdminUnlocked: boolean;
  onDismiss: () => void;
  onRenew: (record: VehicleRecord) => void;
  onEdit: (record: VehicleRecord) => void;
  onDelete: (record: VehicleRecord) => void;
  onViewImage: (record: VehicleRecord) => void;
  onPrintPass: (record: VehicleRecord) => void;
  onOpenAdmin: () => void;
}

export const VehicleDetailDialog: React.FC<VehicleDetailDialogProps> = ({
  record,
  institutionSettings,
  isAdminUnlocked,
  onDismiss,
  onRenew,
  onEdit,
  onDelete,
  onViewImage,
  onPrintPass,
  onOpenAdmin,
}) => {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const status = evaluatePassStatus(record.expirationDateIso);
  const days = daysUntilExpiration(record.expirationDateIso);
  const spec = STICKER_SIZES[institutionSettings.stickerSize];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4"
      onClick={onDismiss}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[90vh] rounded-2xl bg-white dark:bg-[#152019] border border-[#C2CCC4] dark:border-[#3A483F] flex flex-col overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-[#C2CCC4]/70 dark:border-[#3A483F] flex items-center justify-between">
          <h3 className="text-base font-bold font-display text-[#151D17] dark:text-[#E2EAE4]">
            Vehicle Registration Pass
          </h3>
          <button
            type="button"
            onClick={onDismiss}
            className="p-1.5 rounded-lg hover:bg-[#EEF2EC] dark:hover:bg-[#1E2B23] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {status === 'EXPIRED' && (
            <ExpiredRedAlertBanner
              daysOverdue={Math.abs(days)}
              onRenewClick={isAdminUnlocked ? () => onRenew(record) : undefined}
            />
          )}

          <VehiclePhotoBanner
            record={record}
            isAdminUnlocked={isAdminUnlocked}
            onViewFullImage={onViewImage}
            onAddPhotoClick={() => onEdit(record)}
          />

          <PassStickerCard record={record} institutionSettings={institutionSettings} />

          <div className="text-center text-[11px] text-[#424E45] dark:text-[#B8C4BB] font-mono-tabular">
            Actual Sticker Size: {spec.dimensionsLabel}
          </div>

          <div className="pt-3 border-t border-[#C2CCC4]/70 dark:border-[#3A483F] space-y-2 text-xs">
            <InfoRow label="Driver" value={record.driverName} />
            <InfoRow label="License Plate" value={record.licensePlate} mono />
            <InfoRow label="Driver License" value={record.driverLicenseNumber} mono />
            <InfoRow label="Phone" value={record.phoneNumber} mono />
            <InfoRow label="Station" value={record.stationLocation} />
            <InfoRow label="Vehicle Type" value={record.vehicleType} />
            <InfoRow label="Registered" value={formatDisplayDate(record.registrationDateIso)} mono />
            <InfoRow label="Expires" value={formatDisplayDate(record.expirationDateIso)} mono />
            <InfoRow label="Internal Code" value={record.internalRegCode} mono />
          </div>

          {isAdminUnlocked && confirmDelete && (
            <div className="rounded-xl bg-[#FFE2E2] dark:bg-[#4D1010] p-3 space-y-2">
              <div className="text-xs font-bold text-[#9B1111] dark:text-[#FFB4AB]">
                Delete {record.licensePlate} from registry?
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onDelete(record);
                    onDismiss();
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#D32F2F] text-white text-xs font-semibold cursor-pointer"
                >
                  Delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-[#9B1111] dark:text-[#FFB4AB] hover:bg-black/5 cursor-pointer"
                >
                  Keep
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-[#C2CCC4]/70 dark:border-[#3A483F] flex flex-wrap items-center justify-between gap-2 bg-[#F6F8F5] dark:bg-[#0D1410]">
          <div className="flex items-center gap-2">
            {isAdminUnlocked && !confirmDelete && (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="h-9 px-3 rounded-lg text-xs font-semibold text-[#D32F2F] hover:bg-[#FFE2E2]/60 inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onPrintPass(record)}
              className="h-9 px-3.5 rounded-lg border border-[#C2CCC4] dark:border-[#3A483F] bg-white dark:bg-[#152019] hover:bg-[#EEF2EC] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              {isAdminUnlocked ? 'Print' : 'Print Pass'}
            </button>

            {isAdminUnlocked ? (
              <>
                <button
                  type="button"
                  onClick={() => onEdit(record)}
                  className="h-9 px-3.5 rounded-lg border border-[#C2CCC4] dark:border-[#3A483F] bg-white dark:bg-[#152019] hover:bg-[#EEF2EC] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => onRenew(record)}
                  className="h-9 px-3.5 rounded-lg bg-[#0B4C2A] hover:bg-[#083B20] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Renew
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="h-9 px-3.5 rounded-lg bg-[#0B4C2A] hover:bg-[#083B20] text-white text-xs font-semibold cursor-pointer"
              >
                Manage in Admin
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const InfoRow: React.FC<{ label: string; value: string; mono?: boolean }> = ({
  label,
  value,
  mono = false,
}) => (
  <div className="flex items-center justify-between gap-4">
    <span className="text-[#424E45] dark:text-[#B8C4BB]">{label}</span>
    <span
      className={`font-semibold text-[#151D17] dark:text-[#E2EAE4] text-right ${
        mono ? 'font-mono-tabular' : ''
      }`}
    >
      {value}
    </span>
  </div>
);

interface VehicleImageViewerDialogProps {
  record: VehicleRecord;
  onDismiss: () => void;
  onOpenDetails: () => void;
}

export const VehicleImageViewerDialog: React.FC<VehicleImageViewerDialogProps> = ({
  record,
  onDismiss,
  onOpenDetails,
}) => {
  const [scale, setScale] = useState(1);
  const [imgFailed, setImgFailed] = useState(false);
  const status = evaluatePassStatus(record.expirationDateIso);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      onClick={onDismiss}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-2xl bg-[#0A100D] border border-[#3A483F] overflow-hidden text-white"
      >
        <div className="px-4 py-3 flex items-center justify-between gap-3 border-b border-[#1E2B23]">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-md bg-[#0B4C2A] text-white text-xs font-bold font-mono-tabular">
                {record.licensePlate}
              </span>
              <StatusLabel status={status} />
            </div>
            <div className="text-sm font-medium text-white/90 mt-1 truncate">
              {record.driverName} · {record.vehicleType}
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setScale((s) => Math.max(1, Number((s - 0.5).toFixed(1))))}
              title="Zoom out"
              className="p-2 rounded-lg hover:bg-white/10 cursor-pointer"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setScale((s) => Math.min(3.5, Number((s + 0.5).toFixed(1))))}
              title="Zoom in"
              className="p-2 rounded-lg hover:bg-white/10 cursor-pointer"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setScale(1)}
              title="Reset zoom"
              className="p-2 rounded-lg hover:bg-white/10 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Close vehicle photo"
              className="p-2 rounded-lg hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div
          onDoubleClick={() => setScale((s) => (s > 1.2 ? 1 : 2))}
          className="h-[380px] bg-black flex items-center justify-center overflow-auto select-none"
        >
          {record.vehicleImagePath && !imgFailed ? (
            <img
              src={record.vehicleImagePath}
              alt={`Full photo of ${record.licensePlate}`}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              style={{ transform: `scale(${scale})` }}
              className="max-h-full max-w-full object-contain transition-transform duration-150"
            />
          ) : (
            <div className="flex flex-col items-center gap-2 text-white/60">
              <VehicleTypeIcon vehicleType={record.vehicleType} className="w-16 h-16" />
              <span className="text-sm">No vehicle photo uploaded</span>
            </div>
          )}
        </div>

        <div className="px-4 py-3 flex items-center justify-between gap-3 border-t border-[#1E2B23] text-xs text-white/80">
          <span className="font-mono-tabular truncate">
            {record.internalRegCode} · Exp {formatDisplayDate(record.expirationDateIso)}
          </span>
          <button
            type="button"
            onClick={onOpenDetails}
            className="font-semibold text-[#F5C344] hover:underline cursor-pointer shrink-0"
          >
            Pass Details
          </button>
        </div>
      </div>
    </div>
  );
};
