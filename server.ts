import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import {
  deleteRecordById,
  getAllRecords,
  getSettings,
  getUploadsDir,
  importCsvRows,
  isValidUploadFilename,
  purgeExpiredRecords,
  renewRecordOneYear,
  restoreFromBackup,
  saveRecord,
  saveSettings,
  verifyQrOrQuery,
} from './server/store.ts';
import { todayIso } from './src/utils/dateUtils.ts';
import type {
  BackupRecordEntry,
  ImportedDriverRow,
  RestoreMode,
  StickerPhysicalSizeKey,
} from './src/types/gatepass.ts';

const PORT = Number(process.env.PORT) || 3000;
const ADMIN_ACCESS_CODE = process.env.ADMIN_ACCESS_CODE || 'Developer shai';
const activeAdminTokens = new Set<string>();

function verifyAccessCodeConstantTime(candidate: string): boolean {
  const a = Buffer.from(candidate.trim(), 'utf8');
  const b = Buffer.from(ADMIN_ACCESS_CODE, 'utf8');
  if (a.length !== b.length) {
    // Still perform constant-time comparison on padded copy to avoid early-return timing
    crypto.timingSafeEqual(b, b);
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

function getAdminToken(req: Request): string | null {
  const auth = req.header('authorization');
  if (auth && auth.startsWith('Bearer ')) {
    return auth.slice('Bearer '.length).trim();
  }
  const headerToken = req.header('x-admin-token');
  return headerToken ? headerToken.trim() : null;
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const token = getAdminToken(req);
  if (!token || !activeAdminTokens.has(token)) {
    res.status(401).json({ error: 'Admin access required' });
    return;
  }
  next();
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '30mb' }));

  // Healthcheck
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Serve uploaded vehicle photos & custom crests safely
  app.get('/api/uploads/:filename', (req, res) => {
    const { filename } = req.params;
    if (!isValidUploadFilename(filename)) {
      res.status(400).json({ error: 'Invalid filename' });
      return;
    }
    const filePath = path.join(getUploadsDir(), filename);
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ error: 'File not found' });
      return;
    }
    res.sendFile(filePath);
  });

  // Bootstrap state
  app.get('/api/bootstrap', (req, res) => {
    const token = getAdminToken(req);
    const adminUnlocked = Boolean(token && activeAdminTokens.has(token));
    res.json({
      records: getAllRecords(),
      settings: getSettings(),
      adminUnlocked,
    });
  });

  app.get('/api/records', (_req, res) => {
    res.json({ records: getAllRecords() });
  });

  app.post('/api/verify', (req, res) => {
    const query = typeof req.body?.query === 'string' ? req.body.query : '';
    if (!query.trim()) {
      res.status(400).json({ error: 'Query is required' });
      return;
    }
    const result = verifyQrOrQuery(query);
    res.json(result);
  });

  // Admin auth
  app.post('/api/admin/unlock', (req, res) => {
    const accessCode = typeof req.body?.accessCode === 'string' ? req.body.accessCode : '';
    if (!verifyAccessCodeConstantTime(accessCode)) {
      res.status(401).json({
        unlocked: false,
        error: 'Incorrect access code. Enter valid admin code.',
      });
      return;
    }
    const token = crypto.randomBytes(24).toString('hex');
    activeAdminTokens.add(token);
    res.json({ unlocked: true, token });
  });

  app.post('/api/admin/lock', (req, res) => {
    const token = getAdminToken(req);
    if (token) {
      activeAdminTokens.delete(token);
    }
    res.json({ unlocked: false });
  });

  // Settings
  app.put('/api/settings', (req, res) => {
    const institutionName =
      typeof req.body?.institutionName === 'string' ? req.body.institutionName : '';
    const campusSubtitle =
      typeof req.body?.campusSubtitle === 'string' ? req.body.campusSubtitle : '';
    const customLogoPath =
      typeof req.body?.customLogoPath === 'string' ? req.body.customLogoPath : null;
    const stickerSize = req.body?.stickerSize as StickerPhysicalSizeKey;
    const validSizes: StickerPhysicalSizeKey[] = [
      'MOTORBIKE_COMPACT',
      'CAR_WINDSHIELD',
      'LARGE_FLEET',
    ];
    if (!validSizes.includes(stickerSize)) {
      res.status(400).json({ error: 'Invalid sticker size' });
      return;
    }
    const saved = saveSettings({
      institutionName,
      campusSubtitle,
      customLogoDataOrPath: customLogoPath,
      stickerSize,
    });
    res.json({ settings: saved });
  });

  // Admin CRUD routes
  app.post('/api/records', requireAdmin, (req, res) => {
    const body = req.body ?? {};
    const driverName = typeof body.driverName === 'string' ? body.driverName.trim() : '';
    const licensePlate = typeof body.licensePlate === 'string' ? body.licensePlate.trim() : '';
    const driverLicenseNumber =
      typeof body.driverLicenseNumber === 'string' ? body.driverLicenseNumber.trim() : '';
    const phoneNumber = typeof body.phoneNumber === 'string' ? body.phoneNumber.trim() : '';
    const stationLocation =
      typeof body.stationLocation === 'string' ? body.stationLocation.trim() : '';
    const internalRegCode =
      typeof body.internalRegCode === 'string' ? body.internalRegCode.trim() : '';
    const vehicleType = typeof body.vehicleType === 'string' ? body.vehicleType.trim() : '';
    const registrationDateIso =
      typeof body.registrationDateIso === 'string' ? body.registrationDateIso : todayIso();
    const expirationDateIso =
      typeof body.expirationDateIso === 'string' ? body.expirationDateIso : undefined;

    if (
      !driverName ||
      !licensePlate ||
      !driverLicenseNumber ||
      !phoneNumber ||
      !stationLocation ||
      !internalRegCode ||
      !vehicleType
    ) {
      res.status(400).json({ error: 'All required driver and vehicle fields must be provided' });
      return;
    }

    const saved = saveRecord({
      existingId: typeof body.existingId === 'number' ? body.existingId : null,
      driverName,
      licensePlate,
      registrationDateIso,
      expirationDateIso,
      driverLicenseNumber,
      phoneNumber,
      stationLocation,
      internalRegCode,
      vehicleType,
      vehicleImagePath: typeof body.vehicleImagePath === 'string' ? body.vehicleImagePath : null,
    });
    res.json({ record: saved, records: getAllRecords() });
  });

  app.post('/api/records/:id/renew', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'Invalid record ID' });
      return;
    }
    const updated = renewRecordOneYear(id);
    if (!updated) {
      res.status(404).json({ error: 'Record not found' });
      return;
    }
    res.json({ record: updated, records: getAllRecords() });
  });

  app.delete('/api/records/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'Invalid record ID' });
      return;
    }
    const deleted = deleteRecordById(id);
    if (!deleted) {
      res.status(404).json({ error: 'Record not found' });
      return;
    }
    res.json({ deleted, records: getAllRecords() });
  });

  app.post('/api/records/purge-expired', requireAdmin, (_req, res) => {
    const deletedCount = purgeExpiredRecords(todayIso());
    res.json({ deletedCount, records: getAllRecords() });
  });

  app.post('/api/records/import-csv', requireAdmin, (req, res) => {
    const rows = Array.isArray(req.body?.validRows) ? (req.body.validRows as ImportedDriverRow[]) : [];
    const parseErrors = Array.isArray(req.body?.errors) ? (req.body.errors as string[]) : [];
    const totalDataRows =
      typeof req.body?.totalDataRows === 'number' ? req.body.totalDataRows : rows.length;

    const outcome = importCsvRows(rows, parseErrors, totalDataRows);
    res.json({ outcome, records: getAllRecords() });
  });

  app.post('/api/records/restore-backup', requireAdmin, (req, res) => {
    const mode = req.body?.mode === 'REPLACE_ALL' ? ('REPLACE_ALL' as RestoreMode) : 'MERGE';
    const entries = Array.isArray(req.body?.entries)
      ? (req.body.entries as BackupRecordEntry[])
      : [];
    const photoDataUrlsByName =
      req.body?.photoDataUrlsByName && typeof req.body.photoDataUrlsByName === 'object'
        ? (req.body.photoDataUrlsByName as Record<string, string>)
        : {};

    const outcome = restoreFromBackup({
      mode,
      entries,
      photoDataUrlsByName,
    });
    res.json({ outcome, records: getAllRecords() });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`GatePass Verify server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
