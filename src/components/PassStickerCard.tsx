import React, { useEffect, useState } from 'react';
import {
  STICKER_SIZES,
  resolveInstitutionTitle,
  resolveSubtitleLines,
  type InstitutionSettings,
  type VehicleRecord,
} from '../types/gatepass';
import { evaluatePassStatus, formatDisplayDate } from '../utils/dateUtils';
import { generateQrDataUrl } from '../utils/imageUtils';
import { formatStickerQrText } from '../utils/qrStickerParser';
import { InstitutionCrestSvg } from './InstitutionCrestSvg';

interface PassStickerCardProps {
  record: VehicleRecord;
  institutionSettings: InstitutionSettings;
  physicalPrintMode?: boolean;
  className?: string;
}

export const PassStickerCard: React.FC<PassStickerCardProps> = ({
  record,
  institutionSettings,
  physicalPrintMode = false,
  className = '',
}) => {
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [logoFailed, setLogoFailed] = useState(false);

  const spec = STICKER_SIZES[institutionSettings.stickerSize];
  const status = evaluatePassStatus(record.expirationDateIso);
  const qrPayload = formatStickerQrText(
    record.licensePlate,
    record.driverName,
    record.internalRegCode,
  );
  const institutionTitle = resolveInstitutionTitle(institutionSettings, record.stationLocation);
  const subtitleLines = resolveSubtitleLines(institutionSettings);

  useEffect(() => {
    let active = true;
    generateQrDataUrl(qrPayload, 380).then((url) => {
      if (active) setQrUrl(url);
    });
    return () => {
      active = false;
    };
  }, [qrPayload]);

  useEffect(() => {
    setLogoFailed(false);
  }, [institutionSettings.customLogoPath]);

  const cardStyle: React.CSSProperties = physicalPrintMode
    ? {
        width: `${spec.widthMm}mm`,
        height: `${spec.heightMm}mm`,
        borderColor: '#F2D335',
        borderWidth: '2.5px',
      }
    : {
        aspectRatio: `${spec.widthMm} / ${spec.heightMm}`,
        borderColor: '#F2D335',
        borderWidth: '3px',
      };

  return (
    <div
      style={cardStyle}
      className={`mx-auto w-full max-w-[320px] bg-white rounded-xl border-solid shadow-sm overflow-hidden flex flex-col select-none text-[#151D17] ${className}`}
    >
      {/* 1. Top Header: Left Crest + Right Bold Stacked Institution Name */}
      <div className="flex items-center px-2.5 pt-2 pb-1 gap-2 flex-[0.43] min-h-0">
        <div className="w-[37%] h-full flex items-center justify-center p-0.5">
          {institutionSettings.customLogoPath && !logoFailed ? (
            <img
              src={institutionSettings.customLogoPath}
              alt={`Institution crest for ${institutionTitle}`}
              referrerPolicy="no-referrer"
              onError={() => setLogoFailed(true)}
              className="max-w-full max-h-full object-contain rounded"
            />
          ) : (
            <InstitutionCrestSvg className="w-full h-full max-h-full" />
          )}
        </div>
        <div className="w-[63%] h-full flex flex-col items-center justify-center text-center min-w-0">
          <div className="text-[#155A2A] font-extrabold text-[20px] leading-[1.08] tracking-tight truncate max-w-full">
            {institutionTitle}
          </div>
          {subtitleLines.length > 0 && (
            <div className="text-[#155A2A] font-extrabold text-[11px] leading-[1.15] mt-0.5 max-w-full overflow-hidden">
              {subtitleLines.slice(0, 4).map((line, i) => (
                <div key={i} className="truncate">
                  {line}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 2. Middle Core: Left Square QR Code + Right Solid Forest-Green Plate Bar */}
      <div className="flex items-center px-2.5 py-1 gap-2 flex-[0.30] min-h-0">
        <div className="w-[37%] h-full flex items-center justify-center">
          {qrUrl ? (
            <img
              src={qrUrl}
              alt={`Vehicle verification QR code for ${record.licensePlate}`}
              className="max-w-full max-h-full object-contain"
            />
          ) : (
            <div className="w-12 h-12 bg-slate-100 rounded animate-pulse" />
          )}
        </div>
        <div className="w-[63%] h-[68%] bg-[#155A2A] flex items-center justify-center px-2">
          <span className="text-white font-bold text-[16px] tracking-wide truncate font-mono-tabular">
            {record.licensePlate}
          </span>
        </div>
      </div>

      {/* 3. Bottom Yellow Band: Vehicle Pass Label + Outlined Exp Date Boxes */}
      <div className="bg-[#F3DB46] px-2.5 pt-1 pb-1.5 flex flex-col justify-between flex-[0.27] min-h-0">
        <div className="flex-1 flex items-center justify-center">
          <span
            style={{ fontFamily: 'Georgia, Cambria, "Times New Roman", serif' }}
            className="text-[#3E3B16] font-bold text-[16px] leading-none truncate"
          >
            {record.vehicleType} Pass
          </span>
        </div>
        <div className="flex items-stretch gap-1 h-[42%] mt-1">
          <div className="border border-[#3A361C]/75 px-1.5 flex items-center justify-center shrink-0">
            <span className="text-[#151D17] font-bold text-[10px] whitespace-nowrap">Exp Date</span>
          </div>
          <div
            className={`flex-1 flex items-center justify-center px-1.5 border ${
              status === 'EXPIRED'
                ? 'bg-[#BA1A1A] border-[#BA1A1A] text-white'
                : 'border-[#3A361C]/75 text-[#151D17]'
            }`}
          >
            <span className="font-bold text-[10.5px] tabular-nums whitespace-nowrap">
              {formatDisplayDate(record.expirationDateIso)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
