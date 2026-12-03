import { Router } from 'express';
import { verifyAuth } from '../../middleware/auth.js';
import { requireTenant } from '../../middleware/tenant.js';
import multer from 'multer';
import { AnalysisController } from './analysis/controller.js';

const ALLOWED_GEO_EXTENSIONS = /\.(kmz|kml|zip|geojson|json)$/i;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 }, // 25MB max
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_GEO_EXTENSIONS.test(file.originalname || '')) {
      return cb(null, true);
    }
    return cb(new Error('Formato de arquivo não permitido. Envie KMZ, KML, ZIP ou GeoJSON.'));
  },
});
const router = Router();

router.post(
  '/analysis/kmz',
  verifyAuth,
  requireTenant,
  upload.single('file'),
  AnalysisController.uploadKMZ
);

router.get(
  '/analysis/status/:analysisId',
  verifyAuth,
  requireTenant,
  AnalysisController.checkStatus
);

router.get(
  '/analysis/report/:analysisId/pdf',
  verifyAuth,
  requireTenant,
  AnalysisController.downloadPDF
);

export default router;
