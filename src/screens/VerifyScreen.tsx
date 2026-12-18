import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  History,
  QrCode,
  Search,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { CameraQrScanner } from '../components/CameraQrScanner';
import {
  NotFoundResultCard,
  VerificationResultCard,
} from '../components/StatusComponents';
import type {
  RecentScanEntry,
  RegistrationPrefill,
  RegistryStats,
  VehicleRecord,
  VerificationResult,
} from '../types/gatepass';

interface VerifyScreenProps {
  stats: RegistryStats;
  isAdminUnlocked: boolean;
  verificationResult: VerificationResult | null;
  recentScans: RecentScanEntry[];
  onVerifyQuery: (rawCode: string, fromLiveCamera: boolean) => void;
  onClearResult: () => void;
  onPhotoError: (msg: string) => void;
  onRenewRecord: (record: VehicleRecord) => void;
  onViewPass: (record: VehicleRecord) => void;
  onViewImage: (record: VehicleRecord) => void;
  onEditRecord: (record: VehicleRecord) => void;
  onRegisterPrefilled: (prefill: RegistrationPrefill) => void;
  onOpenAdmin: () => void;
  onFilterExpiredClick: () => void;
}

export const VerifyScreen: React.FC<VerifyScreenProps> = ({
  stats,
  isAdminUnlocked,
  verificationResult,
  recentScans,
  onVerifyQuery,
  onClearResult,
  onPhotoError,
  onRenewRecord,
  onViewPass,
  onViewImage,
  onEditRecord,
  onRegisterPrefilled,
  onOpenAdmin,
  onFilterExpiredClick,
}) => {
  const [manualQuery, setManualQuery] = useState('');

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualQuery.trim()) return;
    onVerifyQuery(manualQuery.trim(), false);
  };

  return (
    <div className="space-y-6">
      {/* Compact Stats Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl bg-[#EEF2EC] dark:bg-[#152019] border border-[#C2CCC4]/80 dark:border-[#3A483F] px-3.5 py-2.5 flex items-center gap-2.5">
          <Database className="w-4 h-4 text-[#0B4C2A] dark:text-[#7ADBA0] shrink-0" />
          <div className="min-w-0">
            <div className="text-lg font-bold tabular-nums leading-tight text-[#151D17] dark:text-[#E2EAE4]">
              {stats.total}
            </div>
            <div className="text-xs text-[#424E45] dark:text-[#B8C4BB]">Total Registered</div>
          </div>
        </div>

        <div className="rounded-xl bg-[#DFF5E6] dark:bg-[#0F3B22] border border-[#0A5C2D]/20 dark:border-[#8BE8AD]/20 px-3.5 py-2.5 flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-[#0A5C2D] dark:text-[#8BE8AD] shrink-0" />
          <div className="min-w-0">
            <div className="text-lg font-bold tabular-nums leading-tight text-[#0A5C2D] dark:text-[#8BE8AD]">
              {stats.valid}
            </div>
            <div className="text-xs text-[#0A5C2D]/85 dark:text-[#8BE8AD]/85">Valid</div>
          </div>
        </div>

        <div className="rounded-xl bg-[#FFF2CC] dark:bg-[#3E2A00] border border-[#7A4F00]/20 dark:border-[#FFD670]/20 px-3.5 py-2.5 flex items-center gap-2.5">
          <AlertTriangle className="w-4 h-4 text-[#7A4F00] dark:text-[#FFD670] shrink-0" />
          <div className="min-w-0">
            <div className="text-lg font-bold tabular-nums leading-tight text-[#7A4F00] dark:text-[#FFD670]">
              {stats.expiringSoon}
            </div>
            <div className="text-xs text-[#7A4F00]/85 dark:text-[#FFD670]/85">Expiring Soon</div>
          </div>
        </div>

        <button
          type="button"
          onClick={stats.expired > 0 ? onFilterExpiredClick : undefined}
          disabled={stats.expired === 0}
          className={`rounded-xl bg-[#FFE2E2] dark:bg-[#4D1010] border border-[#9B1111]/20 dark:border-[#FFB4AB]/20 px-3.5 py-2.5 flex items-center gap-2.5 text-left transition-colors ${
            stats.expired > 0 ? 'hover:bg-[#FFD2D2] dark:hover:bg-[#5E1616] cursor-pointer' : 'opacity-90 cursor-default'
          }`}
        >
          <XCircle className="w-4 h-4 text-[#9B1111] dark:text-[#FFB4AB] shrink-0" />
          <div className="min-w-0">
            <div className="text-lg font-bold tabular-nums leading-tight text-[#9B1111] dark:text-[#FFB4AB]">
              {stats.expired}
            </div>
            <div className="text-xs text-[#9B1111]/85 dark:text-[#FFB4AB]/85">Expired</div>
          </div>
        </button>
      </div>

      {/* Main 2-column Gatehouse Verification Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Live Scanner & Manual Lookup */}
        <div className="lg:col-span-6 space-y-4">
          <CameraQrScanner
            onQrDecoded={(raw, fromCam) => {
              if (!fromCam) setManualQuery(raw);
              onVerifyQuery(raw, fromCam);
            }}
            onPhotoScanError={onPhotoError}
          />

          <form
            onSubmit={handleManualSubmit}
            className="rounded-2xl bg-white dark:bg-[#152019] border border-[#C2CCC4] dark:border-[#3A483F] p-4 space-y-3"
          >
            <label
              htmlFor="manual-qr-input"
              className="block text-sm font-semibold text-[#151D17] dark:text-[#E2EAE4]"
            >
              Manual QR / Plate / License Lookup
            </label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1 min-w-0">
                <QrCode className="w-4 h-4 text-[#424E45] dark:text-[#B8C4BB] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="manual-qr-input"
                  type="text"
                  value={manualQuery}
                  onChange={(e) => setManualQuery(e.target.value)}
                  placeholder="e.g. GR 9206-19 or QR text"
                  className="w-full h-11 pl-9 pr-9 rounded-xl border border-[#C2CCC4] dark:border-[#3A483F] bg-[#F6F8F5] dark:bg-[#0D1410] text-sm text-[#151D17] dark:text-[#E2EAE4] placeholder:text-[#727F75] focus:outline-none focus:border-[#0B4C2A] dark:focus:border-[#7ADBA0]"
                />
                {manualQuery && (
                  <button
                    type="button"
                    onClick={() => setManualQuery('')}
                    aria-label="Clear input"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-[#424E45] dark:text-[#B8C4BB] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <button
                type="submit"
                disabled={!manualQuery.trim()}
                className="h-11 px-4 rounded-xl bg-[#0B4C2A] hover:bg-[#083B20] disabled:opacity-45 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
              >
                <Search className="w-4 h-4" />
                Verify
              </button>
            </div>
          </form>
        </div>

        {/* Right Column: Verification Outcome & Recent Checks */}
        <div className="lg:col-span-6 space-y-4">
          {verificationResult?.type === 'verified' && (
            <VerificationResultCard
              result={verificationResult}
              isAdminUnlocked={isAdminUnlocked}
              onRenewClick={onRenewRecord}
              onViewPassClick={onViewPass}
              onViewImageClick={onViewImage}
              onEditClick={onEditRecord}
              onOpenAdminClick={onOpenAdmin}
              onClear={onClearResult}
            />
          )}

          {verificationResult?.type === 'not_found' && (
            <NotFoundResultCard
              result={verificationResult}
              isAdminUnlocked={isAdminUnlocked}
              onRegisterPrefilled={onRegisterPrefilled}
              onOpenAdminClick={onOpenAdmin}
              onClear={onClearResult}
            />
          )}

          {!verificationResult && (
            <div className="rounded-2xl bg-[#EEF2EC] dark:bg-[#152019] border border-[#C2CCC4] dark:border-[#3A483F] p-8 text-center flex flex-col items-center justify-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-[#D2F0DB] dark:bg-[#0D4E2B] text-[#0B4C2A] dark:text-[#7ADBA0] flex items-center justify-center">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h2 className="text-base font-bold font-display text-[#151D17] dark:text-[#E2EAE4]">
                Ready for Verification
              </h2>
              <p className="text-sm text-[#424E45] dark:text-[#B8C4BB] max-w-md leading-relaxed">
                Point your camera at a vehicle QR sticker, upload a sticker photo, or enter a plate,
                QR payload, or driver license number to verify against the registry.
              </p>
            </div>
          )}

          {recentScans.length > 0 && (
            <div className="rounded-2xl bg-white dark:bg-[#152019] border border-[#C2CCC4] dark:border-[#3A483F] p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#424E45] dark:text-[#B8C4BB]">
                <History className="w-4 h-4" />
                <span>Recent Checks</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {recentScans.map((entry) => {
                  const Icon =
                    entry.status === 'VALID'
                      ? CheckCircle2
                      : entry.status === 'EXPIRING_SOON'
                        ? AlertTriangle
                        : XCircle;
                  const iconColor =
                    entry.status === 'VALID'
                      ? 'text-[#0A5C2D] dark:text-[#8BE8AD]'
                      : entry.status === 'EXPIRING_SOON'
                        ? 'text-[#7A4F00] dark:text-[#FFD670]'
                        : 'text-[#9B1111] dark:text-[#FFB4AB]';

                  return (
                    <button
                      key={entry.rawQuery}
                      type="button"
                      onClick={() => {
                        setManualQuery(entry.rawQuery);
                        onVerifyQuery(entry.rawQuery, false);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#C2CCC4] dark:border-[#3A483F] bg-[#F6F8F5] dark:bg-[#0D1410] hover:bg-[#EEF2EC] dark:hover:bg-[#1E2B23] text-xs font-medium text-[#151D17] dark:text-[#E2EAE4] max-w-full cursor-pointer transition-colors"
                    >
                      <Icon className={`w-3.5 h-3.5 shrink-0 ${iconColor}`} />
                      <span className="truncate">{entry.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
