import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bike,
  Bus,
  Camera,
  Car,
  CheckCircle2,
  Edit3,
  Hash,
  IdCard,
  ImageOff,
  MapPin,
  Phone,
  QrCode,
  RefreshCw,
  ScanLine,
  ShieldAlert,
  Truck,
  User,
  XCircle,
  ZoomIn,
} from 'lucide-react';
import type {
  PassStatus,
  RegistrationPrefill,
  VehicleRecord,
  VerificationResult,
} from '../types/gatepass';
import { addOneYearIso, formatDisplayDate, generateInternalRegCode, todayIso } from '../utils/dateUtils';

export const VehicleTypeIcon: React.FC<{ vehicleType: string; className?: string }> = ({
  vehicleType,
  className = 'w-5 h-5',
}) => {
  const normalized = vehicleType.trim().toLowerCase();
  if (normalized.includes('motor') || normalized.includes('bike') || normalized.includes('scooter') || normalized.includes('cycle')) {
    return <Bike className={className} />;
  }
  if (normalized.includes('bus') || normalized.includes('van') || normalized.includes('shuttle')) {
    return <Bus className={className} />;
  }
  if (normalized.includes('truck') || normalized.includes('pickup') || normalized.includes('lorry')) {
    return <Truck className={className} />;
  }
  return <Car className={className} />;
};

export const StatusLabel: React.FC<{ status: PassStatus; className?: string }> = ({
  status,
  className = '',
}) => {
  const config =
    status === 'VALID'
      ? {
          label: 'APPROVED',
          cls: 'bg-[#DFF5E6] text-[#0A5C2D] border-[#0A5C2D]/25 dark:bg-[#0F3B22] dark:text-[#8BE8AD] dark:border-[#8BE8AD]/25',
          Icon: CheckCircle2,
        }
      : status === 'EXPIRING_SOON'
        ? {
            label: 'EXPIRING SOON',
            cls: 'bg-[#FFF2CC] text-[#7A4F00] border-[#7A4F00]/25 dark:bg-[#3E2A00] dark:text-[#FFD670] dark:border-[#FFD670]/25',
            Icon: AlertTriangle,
          }
        : {
            label: 'EXPIRED ALERT',
            cls: 'bg-[#FFE2E2] text-[#9B1111] border-[#9B1111]/25 dark:bg-[#4D1010] dark:text-[#FFB4AB] dark:border-[#FFB4AB]/25',
            Icon: XCircle,
          };

  const { Icon, label, cls } = config;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-semibold whitespace-nowrap shrink-0 ${cls} ${className}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{label}</span>
    </span>
  );
};

export const ExpiredRedAlertBanner: React.FC<{
  daysOverdue: number;
  onRenewClick?: () => void;
}> = ({ daysOverdue, onRenewClick }) => {
  const overdueText =
    daysOverdue <= 0
      ? 'Expired today — renewal required before entry'
      : daysOverdue === 1
        ? '1 day overdue — deny gate passage'
        : `${daysOverdue} days overdue — deny gate passage`;

  return (
    <div className="w-full rounded-xl bg-[#D32F2F] text-white px-4 py-3 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-9 h-9 rounded-lg bg-white/20 flex items-center justify-center shrink-0">
          <ShieldAlert className="w-5 h-5 text-white" />
        </div>
        <div className="min-w-0">
          <div className="text-sm font-bold tracking-tight">REGISTRATION EXPIRED</div>
          <div className="text-xs text-white/90">{overdueText}</div>
        </div>
      </div>
      {onRenewClick && (
        <button
          type="button"
          onClick={onRenewClick}
          className="px-3 py-1.5 rounded-lg bg-white text-[#D32F2F] text-xs font-bold hover:bg-white/90 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Renew
        </button>
      )}
    </div>
  );
};

export const VehiclePhotoThumbnail: React.FC<{
  record: VehicleRecord;
  sizeClass?: string;
  onClick?: () => void;
}> = ({ record, sizeClass = 'w-14 h-14', onClick }) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [record.vehicleImagePath]);

  const hasValidImage = Boolean(record.vehicleImagePath && !imgFailed);

  const inner = hasValidImage ? (
    <img
      src={record.vehicleImagePath!}
      alt={`Vehicle photo for ${record.licensePlate}`}
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      className="w-full h-full object-cover"
    />
  ) : (
    <div className="w-full h-full flex items-center justify-center bg-[#EEF2EC] dark:bg-[#1E2B23] text-[#424E45] dark:text-[#B8C4BB]">
      <VehicleTypeIcon vehicleType={record.vehicleType} className="w-6 h-6" />
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        title={hasValidImage ? 'Enlarge vehicle photo' : 'View vehicle details'}
        className={`${sizeClass} rounded-xl overflow-hidden border border-[#C2CCC4] dark:border-[#3A483F] shrink-0 relative group cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0B4C2A]`}
      >
        {inner}
        {hasValidImage && (
          <span className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition-colors flex items-center justify-center">
            <ZoomIn className="w-4 h-4 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
          </span>
        )}
      </button>
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-xl overflow-hidden border border-[#C2CCC4] dark:border-[#3A483F] shrink-0`}
    >
      {inner}
    </div>
  );
};

export const VehiclePhotoBanner: React.FC<{
  record: VehicleRecord;
  isAdminUnlocked: boolean;
  onViewFullImage: (record: VehicleRecord) => void;
  onAddPhotoClick?: () => void;
}> = ({ record, isAdminUnlocked, onViewFullImage, onAddPhotoClick }) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [record.vehicleImagePath]);

  if (record.vehicleImagePath && !imgFailed) {
    return (
      <button
        type="button"
        onClick={() => onViewFullImage(record)}
        className="w-full h-44 rounded-xl overflow-hidden border border-[#C2CCC4] dark:border-[#3A483F] relative group cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-[#0B4C2A]"
      >
        <img
          src={record.vehicleImagePath}
          alt={`Vehicle photo for ${record.licensePlate}`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/80 via-black/40 to-transparent flex items-end justify-between px-3.5 py-2.5">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
            <Camera className="w-4 h-4 text-[#F5C344]" />
            Registered Vehicle Photo
          </span>
          <span className="inline-flex items-center gap-1 text-xs text-white/90">
            <ZoomIn className="w-3.5 h-3.5" />
            Click to enlarge
          </span>
        </div>
      </button>
    );
  }

  return (
    <div className="w-full rounded-xl bg-[#EEF2EC] dark:bg-[#152019] border border-[#C2CCC4] dark:border-[#3A483F] px-3.5 py-2.5 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2 text-xs text-[#424E45] dark:text-[#B8C4BB] min-w-0">
        <ImageOff className="w-4 h-4 shrink-0" />
        <span className="truncate">No vehicle photo attached yet</span>
      </div>
      {isAdminUnlocked && onAddPhotoClick && (
        <button
          type="button"
          onClick={onAddPhotoClick}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#0B4C2A] dark:text-[#7ADBA0] hover:bg-[#D2F0DB]/60 dark:hover:bg-[#0D4E2B]/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Camera className="w-3.5 h-3.5" />
          Add Photo
        </button>
      )}
    </div>
  );
};

interface VerificationResultCardProps {
  result: Extract<VerificationResult, { type: 'verified' }>;
  isAdminUnlocked: boolean;
  onRenewClick: (record: VehicleRecord) => void;
  onViewPassClick: (record: VehicleRecord) => void;
  onViewImageClick: (record: VehicleRecord) => void;
  onEditClick: (record: VehicleRecord) => void;
  onOpenAdminClick: () => void;
  onClear: () => void;
}

export const VerificationResultCard: React.FC<VerificationResultCardProps> = ({
  result,
  isAdminUnlocked,
  onRenewClick,
  onViewPassClick,
  onViewImageClick,
  onEditClick,
  onOpenAdminClick,
  onClear,
}) => {
  const { record, status, daysRemaining, nameMismatchWarning, parsedQr } = result;

  const bannerConfig =
    status === 'VALID'
      ? {
          bg: 'bg-[#168A47]',
          border: 'border-[#168A47]',
          headline: 'APPROVED FOR ENTRY',
          subline: `${daysRemaining} days remaining · Valid pass`,
          Icon: CheckCircle2,
        }
      : status === 'EXPIRING_SOON'
        ? {
            bg: 'bg-[#D99400]',
            border: 'border-[#D99400]',
            headline: 'APPROVED · EXPIRING SOON',
            subline:
              daysRemaining === 0
                ? 'Expires today — remind driver to renew'
                : `Expires in ${daysRemaining} days`,
            Icon: AlertTriangle,
          }
        : {
            bg: 'bg-[#D32F2F]',
            border: 'border-[#D32F2F]',
            headline: 'EXPIRED — ENTRY DENIED',
            subline: `Expired ${Math.abs(daysRemaining)} days ago on ${formatDisplayDate(record.expirationDateIso)}`,
            Icon: XCircle,
          };

  const BannerIcon = bannerConfig.Icon;

  return (
    <div
      className={`rounded-2xl bg-white dark:bg-[#152019] border-2 ${bannerConfig.border} overflow-hidden`}
    >
      <div className={`${bannerConfig.bg} text-white px-4 py-3.5 flex items-center gap-3`}>
        <BannerIcon className="w-7 h-7 shrink-0" />
        <div className="min-w-0">
          <div className="text-base font-bold tracking-tight">{bannerConfig.headline}</div>
          <div className="text-xs text-white/90 tabular-nums">{bannerConfig.subline}</div>
        </div>
      </div>

      <div className="p-4 space-y-4">
        {status === 'EXPIRED' && (
          <ExpiredRedAlertBanner
            daysOverdue={Math.abs(daysRemaining)}
            onRenewClick={isAdminUnlocked ? () => onRenewClick(record) : undefined}
          />
        )}

        {nameMismatchWarning && parsedQr.driverName && (
          <div className="rounded-xl bg-[#FFF2CC] dark:bg-[#3E2A00] text-[#7A4F00] dark:text-[#FFD670] px-3.5 py-2.5 text-xs flex items-start gap-2 border border-[#7A4F00]/20">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              QR sticker driver name ({parsedQr.driverName}) differs from database record (
              {record.driverName}).
            </span>
          </div>
        )}

        <VehiclePhotoBanner
          record={record}
          isAdminUnlocked={isAdminUnlocked}
          onViewFullImage={onViewImageClick}
          onAddPhotoClick={() => onEditClick(record)}
        />

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xl font-bold font-display tracking-tight text-[#151D17] dark:text-[#E2EAE4] font-mono-tabular">
              {record.licensePlate}
            </div>
            <div className="text-xs text-[#424E45] dark:text-[#B8C4BB] mt-0.5">
              {record.vehicleType} · {record.stationLocation}
            </div>
          </div>
          <StatusLabel status={status} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-[#C2CCC4]/60 dark:border-[#3A483F]/60">
          <DetailItem icon={<User className="w-4 h-4" />} label="Driver Name" value={record.driverName} />
          <DetailItem
            icon={<IdCard className="w-4 h-4" />}
            label="Driver License No."
            value={record.driverLicenseNumber}
            mono
          />
          <DetailItem icon={<Phone className="w-4 h-4" />} label="Phone" value={record.phoneNumber} mono />
          <DetailItem icon={<MapPin className="w-4 h-4" />} label="Station" value={record.stationLocation} />
          <DetailItem
            icon={<Hash className="w-4 h-4" />}
            label="Registered"
            value={formatDisplayDate(record.registrationDateIso)}
            mono
          />
          <DetailItem
            icon={<Hash className="w-4 h-4" />}
            label="Expiration Date"
            value={formatDisplayDate(record.expirationDateIso)}
            mono
            highlightDanger={status === 'EXPIRED'}
          />
          <div className="sm:col-span-2">
            <DetailItem
              icon={<QrCode className="w-4 h-4" />}
              label="Internal Registration Code"
              value={record.internalRegCode}
              mono
            />
          </div>
        </div>

        <div className="pt-3 border-t border-[#C2CCC4]/60 dark:border-[#3A483F]/60 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onViewPassClick(record)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B4C2A] hover:bg-[#083B20] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <QrCode className="w-4 h-4" />
            Digital Pass
          </button>

          {isAdminUnlocked ? (
            <>
              {status !== 'VALID' && (
                <button
                  type="button"
                  onClick={() => onRenewClick(record)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#168A47] hover:bg-[#117039] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  Renew +1 Yr
                </button>
              )}
              <button
                type="button"
                onClick={() => onEditClick(record)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#C2CCC4] dark:border-[#3A483F] text-xs font-semibold hover:bg-[#EEF2EC] dark:hover:bg-[#1E2B23] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Edit3 className="w-4 h-4" />
                Edit
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onOpenAdminClick}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#C2CCC4] dark:border-[#3A483F] text-xs font-semibold hover:bg-[#EEF2EC] dark:hover:bg-[#1E2B23] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Admin CRUD
            </button>
          )}

          <button
            type="button"
            onClick={onClear}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-[#424E45] dark:text-[#B8C4BB] hover:bg-[#EEF2EC] dark:hover:bg-[#1E2B23] transition-colors whitespace-nowrap shrink-0 cursor-pointer ml-auto"
          >
            <ScanLine className="w-4 h-4" />
            Clear
          </button>
        </div>
      </div>
    </div>
  );
};

export const NotFoundResultCard: React.FC<{
  result: Extract<VerificationResult, { type: 'not_found' }>;
  isAdminUnlocked: boolean;
  onRegisterPrefilled: (prefill: RegistrationPrefill) => void;
  onOpenAdminClick: () => void;
  onClear: () => void;
}> = ({ result, isAdminUnlocked, onRegisterPrefilled, onOpenAdminClick, onClear }) => {
  const handleRegister = () => {
    const today = todayIso();
    onRegisterPrefilled({
      existingRecordId: null,
      driverName: result.parsedQr.driverName ?? '',
      licensePlate: result.parsedQr.licensePlate ?? '',
      driverLicenseNumber: '',
      phoneNumber: '',
      stationLocation: '',
      vehicleType: 'Motorbike',
      registrationDateIso: today,
      expirationDateIso: addOneYearIso(today),
      internalRegCode:
        result.parsedQr.internalRegCode?.trim() || generateInternalRegCode('UMAT', today),
      vehicleImagePath: null,
    });
  };

  return (
    <div className="rounded-2xl bg-white dark:bg-[#152019] border-2 border-[#D32F2F] overflow-hidden">
      <div className="bg-[#D32F2F] text-white px-4 py-3.5 flex items-center gap-3">
        <ShieldAlert className="w-7 h-7 shrink-0" />
        <div>
          <div className="text-base font-bold tracking-tight">UNREGISTERED VEHICLE</div>
          <div className="text-xs text-white/90">No matching pass found in local vehicle registry</div>
        </div>
      </div>

      <div className="p-4 space-y-3">
        <div>
          <div className="text-xs font-medium text-[#424E45] dark:text-[#B8C4BB] mb-1">
            Scanned / Queried Input
          </div>
          <div className="rounded-lg bg-[#EEF2EC] dark:bg-[#1E2B23] px-3 py-2 text-xs font-mono-tabular break-all">
            {result.query}
          </div>
        </div>

        {result.parsedQr.isStructuredSticker && (
          <div className="space-y-2 pt-1">
            <div className="text-xs font-semibold text-[#0B4C2A] dark:text-[#7ADBA0]">
              Decoded Sticker Details
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {result.parsedQr.licensePlate && (
                <DetailItem
                  icon={<Car className="w-4 h-4" />}
                  label="Plate Number"
                  value={result.parsedQr.licensePlate}
                  mono
                />
              )}
              {result.parsedQr.driverName && (
                <DetailItem
                  icon={<User className="w-4 h-4" />}
                  label="Driver Name"
                  value={result.parsedQr.driverName}
                />
              )}
              {result.parsedQr.internalRegCode && (
                <DetailItem
                  icon={<QrCode className="w-4 h-4" />}
                  label="Internal Code"
                  value={result.parsedQr.internalRegCode}
                  mono
                />
              )}
            </div>
          </div>
        )}

        <div className="flex items-center gap-2 pt-2">
          <button
            type="button"
            onClick={isAdminUnlocked ? handleRegister : onOpenAdminClick}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#0B4C2A] hover:bg-[#083B20] text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
          >
            {isAdminUnlocked ? 'Register Vehicle' : 'Admin to Register'}
          </button>
          <button
            type="button"
            onClick={onClear}
            className="px-4 py-2.5 rounded-lg border border-[#C2CCC4] dark:border-[#3A483F] text-xs font-semibold hover:bg-[#EEF2EC] dark:hover:bg-[#1E2B23] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      </div>
    </div>
  );
};

const DetailItem: React.FC<{
  icon: React.ReactNode;
  label: string;
  value: string;
  mono?: boolean;
  highlightDanger?: boolean;
}> = ({ icon, label, value, mono = false, highlightDanger = false }) => (
  <div className="flex items-start gap-2 min-w-0">
    <div className="text-[#0B4C2A] dark:text-[#7ADBA0] mt-0.5 shrink-0">{icon}</div>
    <div className="min-w-0">
      <div className="text-[11px] text-[#424E45] dark:text-[#B8C4BB]">{label}</div>
      <div
        className={`text-sm font-semibold truncate ${mono ? 'font-mono-tabular' : ''} ${
          highlightDanger
            ? 'text-[#D32F2F] dark:text-[#FFB4AB]'
            : 'text-[#151D17] dark:text-[#E2EAE4]'
        }`}
      >
        {value}
      </div>
    </div>
  </div>
);
