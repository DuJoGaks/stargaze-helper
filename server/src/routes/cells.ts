import { Router } from 'express';
import { z } from 'zod';
import { wrap } from '../lib/http.js';
import { activeDataset, cellSummary, getCell, getCellAt } from '../services/cells.js';
import { env } from '../lib/env.js';
import { getGridWeather } from '../clients/kma.js';
import { kstIso } from '../lib/time.js';
import { nightWindow } from '../services/astro.js';
import { evaluateNight, validateDate } from '../services/night.js';
import { breakdown } from '../services/recommend.js';
import { recentReportCounts } from '../services/reports-summary.js';
import { timeline } from '../services/timeline.js';

export const latLon = z.object({
  lat: z.coerce.number().min(32).max(39.5),
  lon: z.coerce.number().min(123.5).max(132.5),
});

export const cellsRouter = Router();

cellsRouter.get('/cells/at', wrap(async (req, res) => {
  const { lat, lon } = latLon.parse(req.query);
  res.json(cellSummary(await getCellAt(lat, lon)));
}));

cellsRouter.get('/cells/:id', wrap(async (req, res) => {
  const id = z.coerce.number().int().positive().parse(req.params.id);
  const { date } = z.object({ date: z.string().optional() }).parse(req.query);
  const cell = await getCell(id);
  if (!date) return void res.json(cellSummary(cell));
  const d = validateDate(date);
  const weather = await getGridWeather(cell.nx, cell.ny);
  const e = evaluateNight(cell, nightWindow(d, cell.lat, cell.lon), d, weather);
  const counts = (await recentReportCounts([cell.id])).get(cell.id);
  res.json({
    ...cellSummary(cell),
    date: d,
    score: e.score,
    clearSkyScore: e.clearSkyScore,
    bestWindow: e.bestWindow && { from: kstIso(e.bestWindow.from), to: kstIso(e.bestWindow.to) },
    breakdown: breakdown(e, cell.lightGrade),
    weatherStale: weather?.stale ?? false,
    weatherUnavailable: weather === null,
    recentReports: counts,
  });
}));

cellsRouter.get('/cells/:id/timeline', wrap(async (req, res) => {
  const id = z.coerce.number().int().positive().parse(req.params.id);
  const { date } = z.object({ date: z.string().optional() }).parse(req.query);
  res.json(await timeline(await getCell(id), validateDate(date)));
}));

cellsRouter.get('/config', wrap(async (_req, res) => {
  const ds = await activeDataset();
  res.json({
    lightTiles: ds ? { url: `${ds.tilePath}/{z}/{x}/{y}.png`, product: ds.product, year: ds.year, maxNativeZoom: 11 } : null,
    vworldKey: env.vworldKey || null,
  });
}));
