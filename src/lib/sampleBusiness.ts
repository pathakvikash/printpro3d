// Obviously fake business details, shown ONLY outside production while the owner has not set the real values, so the layout can be
// reviewed with content in it. Every section that uses them carries a visible "Sample details, not real" badge. In production
// (VERCEL_ENV or NODE_ENV 'production', which includes `next build` + `next start` and Vercel previews) they are never used and the
// sections stay hidden until the real env vars are set (context/OPERATIONS.md, OWNER-CHECKLIST.md).
import { SERVICE } from './business.ts';

export const SAMPLE_BADGE = 'Sample details, not real';

export const SAMPLE_BUSINESS = {
  name: 'PrintPro3D (sample)',
  city: '',
  gstin: '00AAAAA0000A0Z0',
  phone: '+91 00000 00000',
  whatsapp: '',
  address: `Sample Street, ${SERVICE.baseCity}, ${SERVICE.state} 800001`,
  delivery: '5-7 working days (sample)',
  returns: 'Sample policy text',
  payments: 'UPI, cards (sample)',
};

export const SAMPLE_PRINT = { layerHeight: '0.2 mm (assumed)', tolerance: '±0.2 mm typical (sample)', photoLabel: 'Sample photo' };

type Env = { VERCEL_ENV?: string; NODE_ENV?: string };
/** Samples may show only when neither VERCEL_ENV nor NODE_ENV says production. */
export const samplesAllowed = (env: Env = { VERCEL_ENV: process.env.VERCEL_ENV, NODE_ENV: process.env.NODE_ENV }) =>
  env.VERCEL_ENV !== 'production' && env.NODE_ENV !== 'production';
