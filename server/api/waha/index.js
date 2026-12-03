import { Router } from 'express';
import { verifyAuth, verifyAdmin } from '../../middleware/auth.js';
import { requireTenant } from '../../middleware/tenant.js';
import credentialsRouter from './credentials.js';
import webhookRouter from './webhook.js';
import sendRouter from './send.js';

const router = Router();

router.use('/credentials', verifyAuth, requireTenant, verifyAdmin, credentialsRouter);
router.use('/send', verifyAuth, requireTenant, sendRouter);
router.use('/webhook', webhookRouter);

router.get('/health', async (req, res) => {
  const defaultUrl = process.env.WAHA_DEFAULT_URL || '';
  res.json({
    status: 'ok',
    provider: 'waha',
    configured: Boolean(defaultUrl),
  });
});

export default router;
