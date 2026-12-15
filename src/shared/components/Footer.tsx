import React from 'react';
import {
  Clock,
  ExternalLink,
  Instagram,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Scissors,
} from 'lucide-react';
import type { BusinessConfig } from '../../domain/entities/types';
import { buildWhatsAppUrl } from '../utils/format';

interface Props {
  business: BusinessConfig;
}

const DEFAULT_LOGO_URL = `${import.meta.env.BASE_URL}barber-logo.svg`;

export function Footer({ business }: Props) {
  return (
    <footer className="w-full border-t border-zinc-200 dark:border-zinc-800/90 bg-zinc-100 dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid md:grid-cols-3 gap-8">
        {/* Brand column */}
        <div className="space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-zinc-900 border border-amber-500/40 overflow-hidden flex items-center justify-center shrink-0">
              <img
                src={business.logoUrl?.trim() || DEFAULT_LOGO_URL}
                alt={business.name}
                className="w-full h-full object-cover"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = DEFAULT_LOGO_URL;
                }}
              />
            </div>
            <span className="text-lg font-extrabold text-zinc-900 dark:text-white tracking-tight">
              {business.name}
            </span>
          </div>
          {business.tagline && (
            <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
              {business.tagline}
            </p>
          )}
          {business.footerNote && (
            <p className="text-xs text-zinc-500 dark:text-zinc-500">{business.footerNote}</p>
          )}
        </div>

        {/* Location & Schedule */}
        <div className="space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-900 dark:text-amber-400">
            Ubicación y Horarios
          </h3>
          <div className="space-y-2 text-sm">
            {business.city && (
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {business.city}
                  </div>
                  {business.address && (
                    <div className="text-xs text-zinc-600 dark:text-zinc-400">
                      {business.address}
                    </div>
                  )}
                </div>
              </div>
            )}
            {business.scheduleText && (
              <div className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400">
                <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>{business.scheduleText}</span>
              </div>
            )}
            {business.mapsUrl && (
              <a
                href={business.mapsUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-400 hover:underline pt-1"
              >
                Abrir ubicación en Google Maps
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>

        {/* Contact & Socials */}
        <div className="space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-900 dark:text-amber-400">
            Contacto y Redes
          </h3>
          <div className="space-y-2 text-xs">
            {business.phone && (
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>{business.phone}</span>
              </div>
            )}
            {business.whatsapp && (
              <a
                href={buildWhatsAppUrl(
                  business.whatsapp,
                  `Hola ${business.name}, quiero información sobre una cita.`
                )}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 font-semibold hover:underline"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>WhatsApp: +{business.whatsapp}</span>
              </a>
            )}
            {business.email && (
              <a
                href={`mailto:${business.email}`}
                className="flex items-center gap-2 hover:underline"
              >
                <Mail className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>{business.email}</span>
              </a>
            )}
            <div className="flex flex-wrap gap-2 pt-2">
              {business.instagram && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-200/80 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-[11px] font-semibold">
                  <Instagram className="w-3 h-3 text-amber-500" />
                  {business.instagram}
                </span>
              )}
              {business.facebook && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-200/80 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-[11px] font-semibold">
                  FB: {business.facebook}
                </span>
              )}
              {business.tiktok && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-200/80 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-[11px] font-semibold">
                  TikTok: {business.tiktok}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-zinc-200 dark:border-zinc-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500">
          <span>
            © {new Date().getFullYear()} {business.name}. Todos los derechos reservados.
          </span>
          <span>Agendamiento inteligente en tiempo real</span>
        </div>
      </div>
    </footer>
  );
}
