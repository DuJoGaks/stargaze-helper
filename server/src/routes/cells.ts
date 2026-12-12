import { Router } from 'express';
import { z } from 'zod';
import { wrap } from '../lib/http.js';
import { activeDataset, cellSummary, getCell, getCellAt } from '../services/cells.js';
import { env } from '../lib/env.js';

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
  res.json(cellSummary(await getCell(id)));
}));

cellsRouter.get('/config', wrap(async (_req, res) => {
  const ds = await activeDataset();
  res.json({
    lightTiles: ds ? { url: `${ds.tilePath}/{z}/{x}/{y}.png`, product: ds.product, year: ds.year, maxNativeZoom: 11 } : null,
    vworldKey: env.vworldKey || null,
  });
}));
