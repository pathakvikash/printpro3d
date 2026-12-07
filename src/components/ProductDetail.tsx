'use client';

import { productById } from '@/lib/shopProducts';
import { templateById } from '@/lib/templateDefs';
import { kitById } from '@/lib/kits';
import { KitDetail } from './KitShop';
import ItemDetail from './ShopItem';
import { TemplateDetail } from './TemplateShop';
import Recommendations from './Recommendations';

export default function ProductDetail({ id, embedded }: { id: string; embedded?: boolean }) {
  const p = productById(id);
  const t = templateById(id);
  const k = kitById(id);
  if (k) return <KitDetail kit={k} embedded={embedded} />;
  if (!p && !t) return null;
  return (
    <div className="space-y-6">
      {p ? <ItemDetail p={p} embedded={embedded} /> : t ? <TemplateDetail t={t} embedded={embedded} /> : null}
      <Recommendations id={id} />
    </div>
  );
}
