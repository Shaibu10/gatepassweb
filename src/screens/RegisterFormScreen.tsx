import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Camera,
  Check,
  RefreshCw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { PassStickerCard } from '../components/PassStickerCard';
import { VehicleTypeIcon } from '../components/StatusComponents';
import {
  VEHICLE_TYPE_PRESETS,
  type InstitutionSettings,
  type RegistrationPrefill,
  type VehicleRecord,
} from '../types/gatepass';
import {
  addOneYearIso,
  formatDisplayDate,
  formatReadableDate,
  generateInternalRegCode,
} from '../utils/dateUtils';
import { compressImageFileToDataUrl } from '../utils/imageUtils';
import { compactPlate, normalizeLicenseNumber, normalizePlate } from '../utils/qrStickerParser';

interface RegisterFormScreenProps {
  prefill: RegistrationPrefill;
  institutionSettings: InstitutionSettings;
  onNavigateBack: () => void;
  onSave: (payload: {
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
  }) => Promise<void>;
}

export const RegisterFormScreen: React.FC<RegisterFormScreenProps> = ({
  prefill,
  institutionSettings,
  onNavigateBack,
  onSave,
}) => {
  const isEdit = prefill.existingRecordId !== null;
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [driverName, setDriverName] = useState(prefill.driverName);
  const [licensePlate, setLicensePlate] = useState(prefill.licensePlate);
  const [driverLicenseNumber, setDriverLicenseNumber] = useState(prefill.driverLicenseNumber);
  const [phoneNumber, setPhoneNumber] = useState(prefill.phoneNumber);
  const [stationLocation, setStationLocation] = useState(prefill.stationLocation);
  const [vehicleType, setVehicleType] = useState(prefill.vehicleType || 'Motorbike');
  const [registrationDateIso, setRegistrationDateIso] = useState(prefill.registrationDateIso);
  const [internalRegCode, setInternalRegCode] = useState(prefill.internalRegCode);
  const [vehicleImagePath, setVehicleImagePath] = useState<string | null>(prefill.vehicleImagePath);

  const [isProcessingPhoto, setIsProcessingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [showValidationError, setShowValidationError] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const computedExpirationIso = useMemo(() => {
    if (isEdit && registrationDateIso === prefill.registrationDateIso) {
      return prefill.expirationDateIso;
    }
    return addOneYearIso(registrationDateIso);
  }, [isEdit, registrationDateIso, prefill.registrationDateIso, prefill.expirationDateIso]);

  const previewRecord: VehicleRecord = useMemo(
    () => ({
      id: prefill.existingRecordId ?? 0,
      driverName: driverName.trim() || 'Driver Name',
      licensePlate: normalizePlate(licensePlate) || 'GR 0000-00',
      licensePlateNormalized: compactPlate(licensePlate),
      registrationDateIso,
      expirationDateIso: computedExpirationIso,
      driverLicenseNumber: driverLicenseNumber.trim().toUpperCase(),
      driverLicenseNormalized: normalizeLicenseNumber(driverLicenseNumber),
      phoneNumber: phoneNumber.trim(),
      stationLocation: stationLocation.trim() || 'Main Gate',
      internalRegCode: internalRegCode.trim().toUpperCase() || 'GATE-0000-2026',
      vehicleType: vehicleType.trim() || 'Motorbike',
      vehicleImagePath,
      createdAtMillis: Date.now(),
      updatedAtMillis: Date.now(),
    }),
    [
      prefill.existingRecordId,
      driverName,
      licensePlate,
      registrationDateIso,
      computedExpirationIso,
      driverLicenseNumber,
      phoneNumber,
      stationLocation,
      internalRegCode,
      vehicleType,
      vehicleImagePath,
    ],
  );

  const handlePhotoSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setIsProcessingPhoto(true);
    setPhotoError(null);
    try {
      const compressed = await compressImageFileToDataUrl(file, {
        maxDimensionPx: 1280,
        mimeType: 'image/jpeg',
        quality: 0.85,
      });
      setVehicleImagePath(compressed);
    } catch {
      setPhotoError('Unable to process the selected vehicle photo.');
    } finally {
      setIsProcessingPhoto(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !driverName.trim() ||
      !licensePlate.trim() ||
      !driverLicenseNumber.trim() ||
      !phoneNumber.trim() ||
      !stationLocation.trim() ||
      !vehicleType.trim() ||
      !internalRegCode.trim()
    ) {
      setShowValidationError(true);
      return;
    }

    setIsSaving(true);
    try {
      await onSave({
        existingId: prefill.existingRecordId,
        driverName: driverName.trim(),
        licensePlate: licensePlate.trim(),
        registrationDateIso,
        expirationDateIso: computedExpirationIso,
        driverLicenseNumber: driverLicenseNumber.trim(),
        phoneNumber: phoneNumber.trim(),
        stationLocation: stationLocation.trim(),
        internalRegCode: internalRegCode.trim(),
        vehicleType: vehicleType.trim(),
        vehicleImagePath,
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      {/* Header Bar */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onNavigateBack}
            className="w-10 h-10 rounded-xl border border-[#C2CCC4] dark:border-[#3A483F] bg-white dark:bg-[#152019] hover:bg-[#EEF2EC] flex items-center justify-center cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h2 className="text-xl font-bold font-display text-[#151D17] dark:text-[#E2EAE4]">
              {isEdit ? 'Edit Vehicle Pass' : 'Register Driver & Vehicle'}
            </h2>
            <p className="text-xs text-[#424E45] dark:text-[#B8C4BB]">
              All fields marked with * are required to issue a verifiable QR pass
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Form Column */}
        <div className="lg:col-span-7 space-y-5">
          {/* Vehicle Photo Card */}
          <div className="rounded-2xl bg-white dark:bg-[#152019] border border-[#C2CCC4] dark:border-[#3A483F] p-4 space-y-3">
            <div className="text-sm font-bold text-[#0B4C2A] dark:text-[#7ADBA0]">Vehicle Photo</div>

            <div className="h-48 rounded-xl overflow-hidden bg-[#EEF2EC] dark:bg-[#1E2B23] flex items-center justify-center relative">
              {isProcessingPhoto ? (
                <div className="text-xs font-medium text-[#424E45] dark:text-[#B8C4BB]">
                  Compressing vehicle photo...
                </div>
              ) : vehicleImagePath ? (
                <img
                  src={vehicleImagePath}
                  alt="Selected vehicle"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="text-center px-4 space-y-1.5">
                  <div className="w-11 h-11 rounded-xl bg-white/80 dark:bg-[#152019] mx-auto flex items-center justify-center text-[#0B4C2A] dark:text-[#7ADBA0]">
                    <VehicleTypeIcon vehicleType={vehicleType} className="w-6 h-6" />
                  </div>
                  <div className="text-xs font-semibold text-[#151D17] dark:text-[#E2EAE4]">
                    Attach a clear photo of the vehicle
                  </div>
                  <div className="text-[11px] text-[#424E45] dark:text-[#B8C4BB]">
                    Stored so gate guards can visually verify every registered vehicle
                  </div>
                </div>
              )}
            </div>

            {photoError && <p className="text-xs text-[#D32F2F]">{photoError}</p>}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoSelected}
              className="hidden"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isProcessingPhoto}
                onClick={() => fileInputRef.current?.click()}
                className="h-9 px-3.5 rounded-lg border border-[#C2CCC4] dark:border-[#3A483F] hover:bg-[#EEF2EC] dark:hover:bg-[#1E2B23] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                {vehicleImagePath ? 'Change Photo' : 'Upload Vehicle Photo'}
              </button>
              <label className="h-9 px-3.5 rounded-lg border border-[#C2CCC4] dark:border-[#3A483F] hover:bg-[#EEF2EC] dark:hover:bg-[#1E2B23] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                <Camera className="w-3.5 h-3.5" />
                Capture Photo
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handlePhotoSelected}
                  className="hidden"
                />
              </label>
              {vehicleImagePath && (
                <button
                  type="button"
                  onClick={() => setVehicleImagePath(null)}
                  className="h-9 px-3 rounded-lg text-xs font-semibold text-[#D32F2F] hover:bg-[#FFE2E2]/50 inline-flex items-center gap-1 cursor-pointer ml-auto"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove
                </button>
              )}
            </div>
          </div>

          {/* Driver & Vehicle Fields */}
          <div className="rounded-2xl bg-white dark:bg-[#152019] border border-[#C2CCC4] dark:border-[#3A483F] p-4 space-y-4">
            <div className="text-sm font-bold text-[#0B4C2A] dark:text-[#7ADBA0]">
              Driver &amp; Vehicle Details
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#424E45] dark:text-[#B8C4BB] mb-1">
                  Driver Full Name *
                </label>
                <input
                  type="text"
                  value={driverName}
                  onChange={(e) => setDriverName(e.target.value)}
                  placeholder="e.g. Shaibu Sulemana"
                  className={`w-full h-10 px-3 rounded-xl border bg-[#F6F8F5] dark:bg-[#0D1410] text-sm ${
                    showValidationError && !driverName.trim()
                      ? 'border-[#D32F2F]'
                      : 'border-[#C2CCC4] dark:border-[#3A483F]'
                  }`}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#424E45] dark:text-[#B8C4BB] mb-1">
                  Driver License Number *
                </label>
                <input
                  type="text"
                  value={driverLicenseNumber}
                  onChange={(e) => setDriverLicenseNumber(e.target.value)}
                  placeholder="e.g. DL-GH-884210"
                  className={`w-full h-10 px-3 rounded-xl border bg-[#F6F8F5] dark:bg-[#0D1410] text-sm font-mono-tabular ${
                    showValidationError && !driverLicenseNumber.trim()
                      ? 'border-[#D32F2F]'
                      : 'border-[#C2CCC4] dark:border-[#3A483F]'
                  }`}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#424E45] dark:text-[#B8C4BB] mb-1">
                  Phone Number *
                </label>
                <input
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="e.g. +233 24 400 1122"
                  className={`w-full h-10 px-3 rounded-xl border bg-[#F6F8F5] dark:bg-[#0D1410] text-sm font-mono-tabular ${
                    showValidationError && !phoneNumber.trim()
                      ? 'border-[#D32F2F]'
                      : 'border-[#C2CCC4] dark:border-[#3A483F]'
                  }`}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#424E45] dark:text-[#B8C4BB] mb-1">
                  Vehicle License Plate *
                </label>
                <input
                  type="text"
                  value={licensePlate}
                  onChange={(e) => setLicensePlate(e.target.value)}
                  placeholder="e.g. GR 9206-19"
                  className={`w-full h-10 px-3 rounded-xl border bg-[#F6F8F5] dark:bg-[#0D1410] text-sm font-mono-tabular uppercase ${
                    showValidationError && !licensePlate.trim()
                      ? 'border-[#D32F2F]'
                      : 'border-[#C2CCC4] dark:border-[#3A483F]'
                  }`}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#424E45] dark:text-[#B8C4BB] mb-1">
                  Station Location *
                </label>
                <input
                  type="text"
                  value={stationLocation}
                  onChange={(e) => setStationLocation(e.target.value)}
                  placeholder="e.g. UMaT Essikado Campus"
                  className={`w-full h-10 px-3 rounded-xl border bg-[#F6F8F5] dark:bg-[#0D1410] text-sm ${
                    showValidationError && !stationLocation.trim()
                      ? 'border-[#D32F2F]'
                      : 'border-[#C2CCC4] dark:border-[#3A483F]'
                  }`}
                />
              </div>
            </div>

            {/* Vehicle Type Presets + Custom */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#424E45] dark:text-[#B8C4BB]">
                Vehicle Type *
              </label>
              <div className="flex flex-wrap gap-1.5">
                {VEHICLE_TYPE_PRESETS.map((preset) => {
                  const selected = vehicleType.trim().toLowerCase() === preset.toLowerCase();
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setVehicleType(preset)}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                        selected
                          ? 'bg-[#D2F0DB] dark:bg-[#0D4E2B] border-[#0B4C2A] text-[#042111] dark:text-[#D2F0DB]'
                          : 'border-[#C2CCC4] dark:border-[#3A483F] hover:bg-[#EEF2EC] dark:hover:bg-[#1E2B23]'
                      }`}
                    >
                      {selected && <Check className="w-3 h-3" />}
                      {preset}
                    </button>
                  );
                })}
              </div>
              <input
                type="text"
                value={vehicleType}
                onChange={(e) => setVehicleType(e.target.value)}
                placeholder="Custom / Selected Vehicle Type"
                className={`w-full h-10 px-3 rounded-xl border bg-[#F6F8F5] dark:bg-[#0D1410] text-sm ${
                  showValidationError && !vehicleType.trim()
                    ? 'border-[#D32F2F]'
                    : 'border-[#C2CCC4] dark:border-[#3A483F]'
                }`}
              />
            </div>

            {/* Registration & 1-Year Validity */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-[#C2CCC4]/50 dark:border-[#3A483F]/60">
              <div>
                <label className="block text-xs font-semibold text-[#424E45] dark:text-[#B8C4BB] mb-1">
                  Registration Date *
                </label>
                <div className="relative">
                  <Calendar className="w-4 h-4 text-[#424E45] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="date"
                    value={registrationDateIso}
                    onChange={(e) => e.target.value && setRegistrationDateIso(e.target.value)}
                    className="w-full h-10 pl-9 pr-3 rounded-xl border border-[#C2CCC4] dark:border-[#3A483F] bg-[#F6F8F5] dark:bg-[#0D1410] text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="rounded-xl bg-[#D2F0DB] dark:bg-[#0D4E2B] border border-[#0B4C2A]/25 px-3.5 py-2 flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-medium text-[#042111]/80 dark:text-[#D2F0DB]/80">
                    Expiration (1 Year)
                  </div>
                  <div className="text-sm font-bold text-[#042111] dark:text-[#D2F0DB]">
                    {formatReadableDate(computedExpirationIso)}
                  </div>
                </div>
                <span className="text-xs font-mono-tabular font-semibold text-[#0B4C2A] dark:text-[#8BE8AD]">
                  {formatDisplayDate(computedExpirationIso)}
                </span>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#424E45] dark:text-[#B8C4BB] mb-1">
                  Internal Registration Code *
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={internalRegCode}
                    onChange={(e) => setInternalRegCode(e.target.value)}
                    placeholder="e.g. UMAT-SRID-2026"
                    className={`flex-1 h-10 px-3 rounded-xl border bg-[#F6F8F5] dark:bg-[#0D1410] text-sm font-mono-tabular uppercase ${
                      showValidationError && !internalRegCode.trim()
                        ? 'border-[#D32F2F]'
                        : 'border-[#C2CCC4] dark:border-[#3A483F]'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setInternalRegCode(
                        generateInternalRegCode(stationLocation, registrationDateIso),
                      )
                    }
                    title="Auto-generate code"
                    className="h-10 px-3 rounded-xl border border-[#C2CCC4] dark:border-[#3A483F] hover:bg-[#EEF2EC] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Generate
                  </button>
                </div>
              </div>
            </div>

            {showValidationError && (
              <p className="text-xs font-medium text-[#D32F2F] dark:text-[#FFB4AB]">
                Please fill in all required driver, plate, vehicle type, station, and registration
                code fields.
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onNavigateBack}
                className="h-10 px-4 rounded-xl border border-[#C2CCC4] dark:border-[#3A483F] hover:bg-[#EEF2EC] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="h-10 px-5 rounded-xl bg-[#0B4C2A] hover:bg-[#083B20] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                {isSaving ? 'Saving...' : isEdit ? 'Update Pass' : 'Register Driver'}
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Live Sticker Preview */}
        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#152019] border border-[#C2CCC4] dark:border-[#3A483F] p-5 space-y-4 lg:sticky lg:top-20">
          <div>
            <h3 className="text-sm font-bold text-[#151D17] dark:text-[#E2EAE4]">
              Live Vehicle Sticker Preview
            </h3>
            <p className="text-xs text-[#424E45] dark:text-[#B8C4BB] mt-0.5">
              QR encodes plate, driver name, and internal code for offline verification
            </p>
          </div>
          <PassStickerCard record={previewRecord} institutionSettings={institutionSettings} />
        </div>
      </form>
    </div>
  );
};
