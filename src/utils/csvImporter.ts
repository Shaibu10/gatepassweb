import type { CsvParseResult, ImportedDriverRow, VehicleRecord } from '../types/gatepass';
import { addOneYearIso, generateInternalRegCode, parseFlexibleDateToIso, todayIso } from './dateUtils';

export const SAMPLE_CSV_CONTENT =
  'driver_name,license_plate,driver_license_number,phone_number,station_location,vehicle_type,registration_date,expiration_date,internal_reg_code\n' +
  'Shaibu Sulemana,GR 9206-19,DL-GH-884210,+233244001122,UMaT Essikado Campus,Motorbike,2026-11-15,2027-11-15,UMAT-SRID-2026\n' +
  'Abena Mensah,WR 4512-23,DL-GH-551904,+233208112233,Main Security Gate,Sedan,2026-03-10,,UMAT-MAIN-2026\n';

type CsvField =
  | 'DRIVER_NAME'
  | 'LICENSE_PLATE'
  | 'DRIVER_LICENSE'
  | 'PHONE'
  | 'STATION'
  | 'VEHICLE_TYPE'
  | 'REG_DATE'
  | 'EXP_DATE'
  | 'INTERNAL_CODE'
  | 'IMAGE_PATH';

const DEFAULT_POSITIONAL_MAP: Record<CsvField, number> = {
  DRIVER_NAME: 0,
  LICENSE_PLATE: 1,
  DRIVER_LICENSE: 2,
  PHONE: 3,
  STATION: 4,
  VEHICLE_TYPE: 5,
  REG_DATE: 6,
  EXP_DATE: 7,
  INTERNAL_CODE: 8,
  IMAGE_PATH: 9,
};

function parseCsvRow(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      if (inQuotes && i + 1 < line.length && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (c === ',' && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += c;
    }
  }
  result.push(current);
  return result;
}

function detectHeaderMap(columns: string[]): Partial<Record<CsvField, number>> | null {
  const map: Partial<Record<CsvField, number>> = {};
  columns.forEach((rawCol, index) => {
    const key = rawCol.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
    switch (key) {
      case 'drivername':
      case 'driver':
      case 'name':
      case 'fullname':
        map.DRIVER_NAME = index;
        break;
      case 'licenseplate':
      case 'plate':
      case 'platenumber':
      case 'vehicleplate':
      case 'vehicleregistration':
      case 'regnumber':
      case 'registrationnumber':
        map.LICENSE_PLATE = index;
        break;
      case 'driverlicensenumber':
      case 'driverlicense':
      case 'licensenumber':
      case 'dlnumber':
      case 'license':
        map.DRIVER_LICENSE = index;
        break;
      case 'phonenumber':
      case 'phone':
      case 'mobile':
      case 'contact':
      case 'tel':
        map.PHONE = index;
        break;
      case 'stationlocation':
      case 'station':
      case 'location':
      case 'campus':
      case 'gate':
        map.STATION = index;
        break;
      case 'vehicletype':
      case 'type':
      case 'vehicle':
      case 'category':
        map.VEHICLE_TYPE = index;
        break;
      case 'registrationdate':
      case 'regdate':
      case 'issueddate':
      case 'dateofregistration':
        map.REG_DATE = index;
        break;
      case 'expirationdate':
      case 'expdate':
      case 'expirydate':
      case 'validuntil':
        map.EXP_DATE = index;
        break;
      case 'internalregcode':
      case 'internalregistrationcode':
      case 'internalcode':
      case 'regcode':
      case 'code':
      case 'passcode':
        map.INTERNAL_CODE = index;
        break;
      case 'vehicleimagepath':
      case 'imagepath':
      case 'vehicleimage':
      case 'photo':
      case 'photopath':
        map.IMAGE_PATH = index;
        break;
    }
  });

  if (map.DRIVER_NAME !== undefined || map.LICENSE_PLATE !== undefined) {
    return map;
  }
  return null;
}

export function parseCsvText(csvText: string): CsvParseResult {
  const nonEmptyLines = csvText
    .split(/\r?\n/)
    .map((line) => line.replace(/\r$/, ''))
    .filter((line) => line.trim().length > 0);

  if (nonEmptyLines.length === 0) {
    return { validRows: [], errors: ['The CSV file is empty.'], totalDataRows: 0 };
  }

  const firstRow = parseCsvRow(nonEmptyLines[0]);
  const headerMap = detectHeaderMap(firstRow);
  const startIndex = headerMap ? 1 : 0;
  const resolvedMap: Partial<Record<CsvField, number>> = headerMap ?? DEFAULT_POSITIONAL_MAP;

  const validRows: ImportedDriverRow[] = [];
  const errors: string[] = [];
  let dataRowCount = 0;

  for (let i = startIndex; i < nonEmptyLines.length; i++) {
    const lineNumber = i + 1;
    const cells = parseCsvRow(nonEmptyLines[i]);
    if (cells.every((c) => !c.trim())) continue;
    dataRowCount++;

    const cell = (field: CsvField): string => {
      const idx = resolvedMap[field];
      return idx !== undefined ? (cells[idx] ?? '').trim() : '';
    };

    const driverName = cell('DRIVER_NAME');
    const licensePlate = cell('LICENSE_PLATE');
    const driverLicense = cell('DRIVER_LICENSE');
    const phone = cell('PHONE');
    const station = cell('STATION');
    const vehicleType = cell('VEHICLE_TYPE') || 'Sedan';
    const rawRegDate = cell('REG_DATE');
    const rawExpDate = cell('EXP_DATE');
    const rawInternalCode = cell('INTERNAL_CODE');

    if (!driverName || !licensePlate) {
      errors.push(`Row ${lineNumber}: Missing driver name or vehicle license plate.`);
      continue;
    }

    let regIso: string;
    if (!rawRegDate) {
      regIso = todayIso();
    } else {
      const parsedReg = parseFlexibleDateToIso(rawRegDate);
      if (!parsedReg) {
        errors.push(`Row ${lineNumber}: Unrecognized registration date '${rawRegDate}'.`);
        continue;
      }
      regIso = parsedReg;
    }

    let expIso: string;
    if (!rawExpDate) {
      expIso = addOneYearIso(regIso);
    } else {
      const parsedExp = parseFlexibleDateToIso(rawExpDate);
      if (!parsedExp) {
        errors.push(`Row ${lineNumber}: Unrecognized expiration date '${rawExpDate}'.`);
        continue;
      }
      expIso = parsedExp;
    }

    const finalStation = station || 'Main Gate Station';
    const finalCode = rawInternalCode || generateInternalRegCode(finalStation, regIso);
    const rawImagePath = cell('IMAGE_PATH') || null;

    validRows.push({
      driverName,
      licensePlate,
      driverLicenseNumber: driverLicense || 'N/A',
      phoneNumber: phone || 'N/A',
      stationLocation: finalStation,
      vehicleType,
      registrationDateIso: regIso,
      expirationDateIso: expIso,
      internalRegCode: finalCode,
      vehicleImagePath: rawImagePath,
    });
  }

  return {
    validRows,
    errors,
    totalDataRows: dataRowCount,
  };
}

function escapeCsvCell(value: string): string {
  if (/[,"\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function exportRecordsToCsv(records: VehicleRecord[]): string {
  const header =
    'driver_name,license_plate,driver_license_number,phone_number,station_location,vehicle_type,registration_date,expiration_date,internal_reg_code,vehicle_image_path';
  const lines = records.map((record) =>
    [
      record.driverName,
      record.licensePlate,
      record.driverLicenseNumber,
      record.phoneNumber,
      record.stationLocation,
      record.vehicleType,
      record.registrationDateIso,
      record.expirationDateIso,
      record.internalRegCode,
      record.vehicleImagePath ?? '',
    ]
      .map(escapeCsvCell)
      .join(','),
  );
  return [header, ...lines].join('\n') + '\n';
}

export function triggerTextDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  triggerBlobDownload(filename, blob);
}

export function triggerBlobDownload(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
