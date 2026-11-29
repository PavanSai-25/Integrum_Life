import { Check, Expand, Factory, FlaskRound, MapPin } from 'lucide-react';
import {
  PILOT_PLANT_EQUIPMENT,
  PILOT_PLANT_PHOTOS,
  RD_LAB_PHOTOS,
} from '../data/corporateData';
import type { LightboxPhoto } from '../types/corporate';

interface FacilitiesSectionProps {
  onOpenGallery: (photos: LightboxPhoto[], startIndex: number) => void;
}

const RD_GALLERY_PHOTOS: LightboxPhoto[] = RD_LAB_PHOTOS.map((photo) => ({
  src: photo.src,
  caption: photo.caption,
  facilityName: 'Facility 01: Research & Development Laboratory — Pragatinagar, Hyderabad (3,500 sq. ft.)',
}));

const PILOT_GALLERY_PHOTOS: LightboxPhoto[] = PILOT_PLANT_PHOTOS.map((photo) => ({
  src: photo.src,
  caption: photo.caption,
  facilityName: 'Facility 02: Pilot Plant — Khajipally (4,000 sq. ft.)',
}));

export function FacilitiesSection({ onOpenGallery }: FacilitiesSectionProps) {
  return (
    <section id="facilities" className="bg-[#F4F5FA] py-20 lg:py-24 scroll-mt-16">
      <div className="mx-auto max-w-7xl space-y-16 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold tracking-[0.14em] text-[#168C89] uppercase">
            Infrastructure
          </p>
          <h2 className="mt-2 font-[Manrope] text-3xl font-bold tracking-tight text-[#1D1B56] sm:text-4xl">
            Our Facilities
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-slate-600">
            Dedicated synthetic R&amp;D and modular pilot-scale facilities in Telangana, India.
          </p>
        </div>

        {/* FACILITY 01: HIGHLIGHTED RESEARCH AND DEVELOPMENT LABORATORY */}
        <div
          id="rd-lab"
          className="overflow-hidden rounded-2xl border border-[#7570B0]/35 bg-white shadow-[0_14px_38px_rgba(29,27,86,0.08)] scroll-mt-20"
        >
          {/* Deep Navy & Violet Showcase Banner */}
          <div className="bg-gradient-to-br from-[#1D1B56] via-[#1D1B56] to-[#34307A] p-6 text-white sm:p-9">
            <div className="flex flex-col justify-between gap-5 border-b border-white/15 pb-6 md:flex-row md:items-center">
              <div className="flex items-start gap-3.5">
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-[#88B1CD]">
                  <FlaskRound className="h-5.5 w-5.5" />
                </span>
                <div>
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.14em] text-[#88B1CD] uppercase">
                    <MapPin className="h-3.5 w-3.5 text-[#88B1CD]" />
                    <span>Facility 01 · 3,500 sq. ft. · Pragatinagar, Hyderabad</span>
                  </div>
                  <h3 className="mt-0.5 font-[Manrope] text-2xl font-bold text-white sm:text-[28px]">
                    Research and Development Laboratory
                  </h3>
                </div>
              </div>
              <p className="max-w-md text-sm leading-relaxed text-slate-200">
                Equipped for multi-step route scouting, fume-hood synthesis, rotary evaporation,
                and analytical preparation supporting CRDMO and impurity synthesis programs.
              </p>
            </div>

            {/* Verified R&D Lab Highlights */}
            <div className="mt-6 grid grid-cols-2 gap-3.5 lg:grid-cols-4">
              <div className="rounded-xl border border-white/15 bg-white/8 px-4 py-3 backdrop-blur-xs">
                <p className="text-[11px] font-bold tracking-wider text-[#88B1CD] uppercase">
                  Laboratory Area
                </p>
                <p className="mt-0.5 font-[Manrope] text-base font-bold text-white">
                  3,500 Sq. Ft.
                </p>
              </div>
              <div className="rounded-xl border border-white/15 bg-white/8 px-4 py-3 backdrop-blur-xs">
                <p className="text-[11px] font-bold tracking-wider text-[#88B1CD] uppercase">
                  Core Focus
                </p>
                <p className="mt-0.5 font-[Manrope] text-base font-bold text-white">
                  Route Scouting &amp; R&amp;D
                </p>
              </div>
              <div className="rounded-xl border border-white/15 bg-white/8 px-4 py-3 backdrop-blur-xs">
                <p className="text-[11px] font-bold tracking-wider text-[#88B1CD] uppercase">
                  Workflows
                </p>
                <p className="mt-0.5 font-[Manrope] text-base font-bold text-white">
                  Synthesis &amp; Distillation
                </p>
              </div>
              <div className="rounded-xl border border-white/15 bg-white/8 px-4 py-3 backdrop-blur-xs">
                <p className="text-[11px] font-bold tracking-wider text-[#88B1CD] uppercase">
                  Location
                </p>
                <p className="mt-0.5 font-[Manrope] text-base font-bold text-white">
                  Pragatinagar, HYD
                </p>
              </div>
            </div>
          </div>

          {/* Gradient Accent Strip */}
          <div className="h-1.5 w-full bg-gradient-to-r from-[#7570B0] via-[#88B1CD] to-[#168C89]" />

          <div className="p-6 sm:p-9">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {RD_GALLERY_PHOTOS.map((photo, index) => (
                <button
                  key={photo.src}
                  type="button"
                  onClick={() => onOpenGallery(RD_GALLERY_PHOTOS, index)}
                  className="group relative overflow-hidden rounded-xl border border-slate-200 bg-[#F4F5FA] text-left transition-all duration-200 hover:border-[#7570B0]/50 hover:shadow-md cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7570B0]"
                >
                  <img
                    src={photo.src}
                    alt={photo.caption}
                    loading="lazy"
                    className="aspect-[3/2] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <span className="absolute right-2.5 top-2.5 rounded-full bg-[#1D1B56]/80 p-1.5 text-white opacity-0 transition-opacity group-hover:opacity-100">
                    <Expand className="h-3.5 w-3.5" />
                  </span>
                  <div className="border-t border-slate-100 bg-white px-3.5 py-2.5">
                    <p className="text-xs font-medium text-[#1D1B56]">{photo.caption}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* FACILITY 02: HIGHLIGHTED PILOT PLANT */}
        <div
          id="pilot-plant"
          className="overflow-hidden rounded-2xl border border-[#168C89]/35 bg-white shadow-[0_14px_38px_rgba(29,27,86,0.08)] scroll-mt-20"
        >
          {/* Deep Navy & Teal Showcase Banner */}
          <div className="bg-gradient-to-br from-[#1D1B56] via-[#1D1B56] to-[#134E5E] p-6 text-white sm:p-9">
            <div className="flex flex-col justify-between gap-5 border-b border-white/15 pb-6 md:flex-row md:items-center">
              <div className="flex items-start gap-3.5">
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-teal-200">
                  <Factory className="h-5.5 w-5.5" />
                </span>
                <div>
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.14em] text-[#88B1CD] uppercase">
                    <MapPin className="h-3.5 w-3.5 text-teal-300" />
                    <span>Facility 02 · 4,000 sq. ft. · Khajipally</span>
                  </div>
                  <h3 className="mt-0.5 font-[Manrope] text-2xl font-bold text-white sm:text-[28px]">
                    Pilot Plant
                  </h3>
                </div>
              </div>
              <p className="max-w-md text-sm leading-relaxed text-slate-200">
                Purpose-built 4,000 sq. ft. pilot plant featuring modular all-glass reactor
                assemblies, vacuum systems, scrubbing infrastructure, and filtration units.
              </p>
            </div>

            {/* Verified Capacity Highlights from PDF */}
            <div className="mt-6 grid grid-cols-2 gap-3.5 lg:grid-cols-4">
              <div className="rounded-xl border border-white/15 bg-white/8 px-4 py-3 backdrop-blur-xs">
                <p className="text-[11px] font-bold tracking-wider text-teal-200 uppercase">
                  Plant Area
                </p>
                <p className="mt-0.5 font-[Manrope] text-base font-bold text-white">4,000 Sq. Ft.</p>
              </div>
              <div className="rounded-xl border border-white/15 bg-white/8 px-4 py-3 backdrop-blur-xs">
                <p className="text-[11px] font-bold tracking-wider text-teal-200 uppercase">
                  Glass Reactors
                </p>
                <p className="mt-0.5 font-[Manrope] text-base font-bold text-white">
                  50 L – 200 L Vessels
                </p>
              </div>
              <div className="rounded-xl border border-white/15 bg-white/8 px-4 py-3 backdrop-blur-xs">
                <p className="text-[11px] font-bold tracking-wider text-teal-200 uppercase">
                  Effluent Capacity
                </p>
                <p className="mt-0.5 font-[Manrope] text-base font-bold text-white">
                  10 Kilolitre Tank
                </p>
              </div>
              <div className="rounded-xl border border-white/15 bg-white/8 px-4 py-3 backdrop-blur-xs">
                <p className="text-[11px] font-bold tracking-wider text-teal-200 uppercase">
                  Location
                </p>
                <p className="mt-0.5 font-[Manrope] text-base font-bold text-white">
                  Khajipally, TS
                </p>
              </div>
            </div>
          </div>

          {/* Gradient Accent Strip */}
          <div className="h-1.5 w-full bg-gradient-to-r from-[#168C89] via-[#88B1CD] to-[#7570B0]" />

          <div className="p-6 sm:p-9">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              {/* Pilot Plant Photos */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-8">
                {PILOT_GALLERY_PHOTOS.map((photo, index) => (
                  <button
                    key={photo.src}
                    type="button"
                    onClick={() => onOpenGallery(PILOT_GALLERY_PHOTOS, index)}
                    className={`group relative overflow-hidden rounded-xl border border-slate-200 bg-[#F4F5FA] text-left transition-all duration-200 hover:border-[#168C89]/50 hover:shadow-md cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#168C89] ${
                      index === 0 ? 'sm:col-span-2' : ''
                    }`}
                  >
                    <img
                      src={photo.src}
                      alt={photo.caption}
                      loading="lazy"
                      className={`w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] ${
                        index === 0 ? 'aspect-[16/9]' : 'aspect-[4/3]'
                      }`}
                    />
                    <span className="absolute right-2.5 top-2.5 rounded-full bg-[#1D1B56]/80 p-1.5 text-white opacity-0 transition-opacity group-hover:opacity-100">
                      <Expand className="h-3.5 w-3.5" />
                    </span>
                    <div className="border-t border-slate-100 bg-white px-3.5 py-2.5">
                      <p className="text-xs font-medium text-[#1D1B56]">{photo.caption}</p>
                    </div>
                  </button>
                ))}
              </div>

              {/* Verified Equipment List */}
              <div className="rounded-xl border border-[#168C89]/25 bg-gradient-to-b from-[#F4F5FA] to-white p-6 shadow-xs lg:col-span-4">
                <p className="text-xs font-bold tracking-[0.14em] text-[#7570B0] uppercase">
                  Custom Equipment
                </p>
                <h4 className="mt-1 font-[Manrope] text-lg font-bold text-[#1D1B56]">
                  Installed Pilot Plant Systems
                </h4>
                <ul className="mt-5 space-y-3">
                  {PILOT_PLANT_EQUIPMENT.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2.5 text-sm font-medium text-[#1D1B56]"
                    >
                      <span className="mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-[#168C89] text-white">
                        <Check className="h-2.5 w-2.5" strokeWidth={3} />
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
