import Link from 'next/link';
import Logo from './Logo';
import Icon, { type IconName } from './Icon';
import { BASED_LINE } from '@/lib/business';
import { businessSection } from '@/lib/businessDetails';
import { SampleBadge } from './ui/kit';

const COLUMNS = [
  { title: 'Order', links: [['/quote', 'Get a quote'], ['/request', 'Describe your idea'], ['/shop', 'Shop'], ['/drones', 'Drones'], ['/robotics', 'Robotics'], ['/playground?mode=build', 'Build it yourself'], ['/track', 'Track order']] },
  { title: 'Learn', links: [['/materials', 'Materials'], ['/playground', 'Playground'], ['/how-it-works', 'How it works'], ['/about', 'About'], ['/credits', 'Credits'], ['/privacy', 'Privacy'], ['/contact', 'Contact']] },
] as const;

// only statements the code backs: owner reviews each order and sends the payment link; checkout is India only
const TRUST: { icon: IconName; text: string }[] = [
  { icon: 'userCheck', text: 'Every order is reviewed before it is printed' },
  { icon: 'link', text: 'Pay after we confirm: nothing is charged at checkout' },
  { icon: 'truck', text: 'India only, for now' },
  { icon: 'lock', text: 'Files are used only to quote and print your order' },
];

export default function Footer() {
  const currentYear = new Date().getFullYear();
  const { rows, sample } = businessSection();

  return (
    <footer className="bg-gray-950 text-gray-300">
      <div className="border-b border-gray-800">
        <ul className="max-w-7xl mx-auto grid gap-4 px-6 py-6 sm:grid-cols-2 lg:grid-cols-4">
          {TRUST.map((t) => (
            <li key={t.text} className="flex items-start gap-3 text-sm text-gray-300"><Icon name={t.icon} className="mt-0.5 h-5 w-5 shrink-0 text-indigo-400" />{t.text}</li>
          ))}
        </ul>
      </div>
      <div className="max-w-7xl mx-auto px-6 py-12 flex flex-col md:flex-row md:justify-between gap-8">
        <div>
          <Link href="/" aria-label="PrintPro3D home" className="inline-block text-white">
            <Logo size={32} />
          </Link>
          <p className="mt-2 text-sm text-gray-400">Custom 3D prints and designs, from one piece to wholesale.</p>
          <p className="mt-1 text-sm text-gray-400">{BASED_LINE}</p>
        </div>
        <div className="flex gap-12 text-sm">
          {COLUMNS.map((c) => (
            <nav key={c.title} aria-label={c.title}>
              <p className="font-semibold text-white">{c.title}</p>
              <ul className="mt-3 space-y-2">
                {c.links.map(([href, label]) => (
                  <li key={href}><Link href={href} className="text-gray-400 hover:text-white transition-colors">{label}</Link></li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>
      <div className="max-w-7xl mx-auto px-6 pb-8">
        {rows.length > 0 && (
          <section aria-label="Business details" className="pt-6 border-t border-gray-800">
            <p className="flex flex-wrap items-center gap-3 text-sm font-semibold text-white">Business details{sample && <SampleBadge />}</p>
            <dl className="mt-3 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
              {rows.map((r) => (
                <div key={r.label}>
                  <dt className="text-xs uppercase tracking-wider text-gray-500">{r.label}</dt>
                  <dd className="text-gray-300">{r.href ? <a href={r.href} className="hover:text-white">{r.value}</a> : r.value}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
        <p className={`pt-6 text-sm text-gray-400 ${rows.length ? 'mt-6' : 'border-t border-gray-800'}`}>© {currentYear} PrintPro3D · <Link href="/admin" className="hover:text-white transition-colors">Owner admin</Link></p>
      </div>
    </footer>
  );
}
