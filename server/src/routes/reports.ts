import { Router, type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { env } from '../lib/env.js';
import { ApiError, wrap } from '../lib/http.js';
import { REPORT_TYPES } from '../services/reports-summary.js';
import {
  adminList, adminSetStatus, createReport, deleteReport, flagReport, listReports, reportBadges, safeEqual, updateReport,
} from '../services/reports.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 12 },
  fileFilter: (_req, file, cb) => cb(null, ['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)),
});

const id = z.coerce.number().int().positive();
const type = z.enum(REPORT_TYPES as [string, ...string[]]).transform((v) => v as (typeof REPORT_TYPES)[number]);
const body = z.string().trim().min(5, '5자 이상 적어 주세요').max(1000);
const password = z.string().min(4, '비밀번호는 4자 이상').max(64);

export const reportsRouter = Router();

reportsRouter.get('/cells/:id/reports', wrap(async (req, res) => {
  const q = z.object({ page: z.coerce.number().int().min(1).default(1), size: z.coerce.number().int().min(1).max(50).default(10) }).parse(req.query);
  res.json(await listReports(id.parse(req.params.id), q.page, q.size));
}));

reportsRouter.post('/reports', (req, res, next) => {
  upload.single('photo')(req, res, (err) => {
    if (err instanceof multer.MulterError) return next(new ApiError(400, 'BAD_PHOTO', err.code === 'LIMIT_FILE_SIZE' ? '사진은 5MB 이하만 올릴 수 있습니다' : '사진 업로드 오류'));
    next(err);
  });
}, wrap(async (req, res) => {
  const f = z.object({
    cellId: id, type, body,
    nickname: z.string().trim().min(1, '닉네임을 입력해 주세요').max(20),
    password,
    lat: z.coerce.number().min(30).max(40).optional(),
    lon: z.coerce.number().min(120).max(135).optional(),
  }).parse(req.body);
  const result = await createReport({
    cellId: f.cellId, type: f.type, body: f.body, nickname: f.nickname, password: f.password,
    position: f.lat !== undefined && f.lon !== undefined ? { lat: f.lat, lon: f.lon } : undefined,
    photo: req.file?.buffer,
  }, req.ip ?? '');
  res.status(201).json(result);
}));

reportsRouter.patch('/reports/:id', wrap(async (req, res) => {
  const b = z.object({ password, type: type.optional(), body: body.optional() }).parse(req.body);
  await updateReport(id.parse(req.params.id), b.password, { type: b.type, body: b.body });
  res.json({ ok: true });
}));

reportsRouter.delete('/reports/:id', wrap(async (req, res) => {
  const b = z.object({ password }).parse(req.body);
  await deleteReport(id.parse(req.params.id), b.password);
  res.json({ ok: true });
}));

reportsRouter.post('/reports/:id/flags', wrap(async (req, res) => {
  const b = z.object({ reason: z.string().trim().max(200).optional() }).parse(req.body ?? {});
  await flagReport(id.parse(req.params.id), req.ip ?? '', b.reason);
  res.status(201).json({ ok: true });
}));

reportsRouter.get('/report-badges', wrap(async (req, res) => {
  const { bbox } = z.object({ bbox: z.string() }).parse(req.query);
  const [minLat, minLon, maxLat, maxLon] = z.array(z.coerce.number()).length(4).parse(bbox.split(','));
  res.json(await reportBadges(minLat, minLon, maxLat, maxLon));
}));

function requireAdmin(req: Request, _res: Response, next: NextFunction) {
  const token = (req.headers.authorization ?? '').replace(/^Bearer\s+/i, '');
  if (!token || !safeEqual(token, env.adminToken())) return next(new ApiError(401, 'UNAUTHORIZED', '관리자 토큰이 필요합니다'));
  next();
}

reportsRouter.get('/admin/reports', requireAdmin, wrap(async (req, res) => {
  const { status } = z.object({ status: z.enum(['HIDDEN', 'VISIBLE', 'DELETED']).default('HIDDEN') }).parse(req.query);
  res.json(await adminList(status));
}));

reportsRouter.patch('/admin/reports/:id', requireAdmin, wrap(async (req, res) => {
  const { status } = z.object({ status: z.enum(['VISIBLE', 'DELETED']) }).parse(req.body);
  await adminSetStatus(id.parse(req.params.id), status);
  res.json({ ok: true });
}));
