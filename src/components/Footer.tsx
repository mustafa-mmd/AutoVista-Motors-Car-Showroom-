import { Link } from '../lib/router.tsx';
import { MapPin, Phone, Mail, Clock } from 'lucide-react';

export function Footer() {
  return (
    <footer className="border-t border-white/[0.08] bg-[#08080B] text-zinc-400">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          <div className="space-y-4">
            <Link
              href="/"
              className="font-display text-xl font-bold tracking-tight text-white inline-block"
            >
              AutoVista <span className="text-[#E11D2E]">Motors</span>
            </Link>
            <p className="text-sm leading-relaxed text-zinc-400 max-w-xs">
              Curated certified luxury SUVs, sedans, hatchbacks, and electric vehicles with
              transparent financing and a 7-day return promise.
            </p>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-white mb-4">Showroom</h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/cars" className="hover:text-white transition-colors">
                  Browse Inventory
                </Link>
              </li>
              <li>
                <Link href="/cars?bodyType=SUV" className="hover:text-white transition-colors">
                  Luxury SUVs
                </Link>
              </li>
              <li>
                <Link href="/cars?bodyType=Electric" className="hover:text-white transition-colors">
                  Electric Vehicles
                </Link>
              </li>
              <li>
                <Link href="/test-drive" className="hover:text-white transition-colors">
                  Book a Test Drive
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-white mb-4">Services</h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/finance" className="hover:text-white transition-colors">
                  EMI Calculator
                </Link>
              </li>
              <li>
                <Link href="/finance#documents" className="hover:text-white transition-colors">
                  Required Documents
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-white transition-colors">
                  About & Contact
                </Link>
              </li>
              <li>
                <Link href="/contact#faq" className="hover:text-white transition-colors">
                  Support & FAQs
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-white mb-4">Visit Us</h3>
            <ul className="space-y-3 text-sm">
              <li className="flex items-start gap-2.5">
                <MapPin className="h-4 w-4 text-[#E11D2E] mt-0.5 shrink-0" aria-hidden="true" />
                <span>8420 Sunset Blvd, West Hollywood, CA 90069</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 text-[#E11D2E] shrink-0" aria-hidden="true" />
                <a href="tel:+13105550194" className="hover:text-white transition-colors tabular-nums">
                  +1 (310) 555-0194
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 text-[#E11D2E] shrink-0" aria-hidden="true" />
                <a
                  href="mailto:concierge@autovistamotors.com"
                  className="hover:text-white transition-colors"
                >
                  concierge@autovistamotors.com
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <Clock className="h-4 w-4 text-[#E11D2E] shrink-0" aria-hidden="true" />
                <span>Mon–Sat 9–8 · Sun 11–6</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-white/[0.06] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-zinc-500">
          <p>© {new Date().getFullYear()} AutoVista Motors. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-4">
            <span>Certified inspection · 7-day return guarantee</span>
            <Link href="/admin" className="text-zinc-400 hover:text-white transition-colors">
              Owner Inbox
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
