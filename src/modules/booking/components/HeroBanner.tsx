import React from 'react';
import {
  ArrowDown,
  Calendar,
  MapPin,
  Search,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { BusinessConfig } from '../../../domain/entities/types';
import { DEFAULT_HERO_IMAGE } from '../../../domain/rules/availability';
import { formatTime12h } from '../../../shared/utils/format';

interface Props {
  business: BusinessConfig;
  activeBarbersCount: number;
  onStartBooking: () => void;
  onOpenLookup: () => void;
}

export function HeroBanner({
  business,
  activeBarbersCount,
  onStartBooking,
  onOpenLookup,
}: Props) {
  const depositEnabled =
    Boolean(business.depositEnabled) && Number(business.depositPercentage) > 0;
  const heroBg = business.heroImageUrl || DEFAULT_HERO_IMAGE;

  return (
    <section className="relative w-full min-h-[68svh] sm:min-h-[82vh] flex items-end overflow-hidden bg-zinc-950 text-white">
      {/* Full-bleed background image */}
      <img
        src={heroBg}
        alt={business.name}
        onError={(e) => {
          e.currentTarget.style.display = 'none';
        }}
        className="absolute inset-0 w-full h-full object-cover object-center scale-[1.01]"
      />

      {/* Editorial cinematic dark overlays */}
      <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/65 to-zinc-950/30" />
      <div className="absolute inset-0 bg-gradient-to-r from-zinc-950/85 via-zinc-950/35 to-transparent" />

      <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 pb-14 pt-24">
        <div className="max-w-2xl space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/35 text-emerald-300 text-xs font-semibold backdrop-blur-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Abierto hoy · {formatTime12h(business.openTime)} – {formatTime12h(business.closeTime)}
            </span>
            {depositEnabled && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/35 text-amber-300 text-xs font-semibold backdrop-blur-sm">
                <ShieldCheck className="w-3.5 h-3.5" />
                Pre-confirmación con {business.depositPercentage}% de abono
              </span>
            )}
          </div>

          <div className="space-y-2">
            <h1 className="text-4xl sm:text-6xl font-black tracking-tight leading-[1.05] text-white">
              {business.name}
            </h1>
            <p className="text-amber-400 font-semibold text-base sm:text-xl">
              {business.tagline}
            </p>
            {business.description && (
              <p className="text-zinc-300 text-sm sm:text-base max-w-xl leading-relaxed pt-1">
                {business.description}
              </p>
            )}
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onStartBooking}
              className="w-full sm:w-auto justify-center px-6 py-3.5 min-h-[48px] rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-extrabold text-sm inline-flex items-center gap-2 shadow-lg shadow-amber-500/25 transition cursor-pointer"
            >
              <Calendar className="w-4 h-4" />
              Agendar mi cita ahora
              <ArrowDown className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onOpenLookup}
              className="w-full sm:w-auto justify-center px-5 py-3.5 min-h-[48px] rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold text-sm inline-flex items-center gap-2 backdrop-blur-sm transition cursor-pointer"
            >
              <Search className="w-4 h-4" />
              Consultar mi cita
            </button>
          </div>

          <div className="pt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs sm:text-sm text-zinc-300">
            {business.address && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-amber-400" />
                {business.address}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <Users className="w-4 h-4 text-amber-400" />
              {activeBarbersCount} barberos activos
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
