import { motion, useReducedMotion } from 'framer-motion';
import {
  Atom,
  Beaker,
  Clock,
  Compass,
  FlaskConical,
  GitBranch,
  Microscope,
  Scale,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  CORE_CHEMISTRY_CAPABILITIES,
  CORE_TECHNICAL_CAPABILITIES,
} from '../data/corporateData';

const TECHNICAL_PILLARS = [
  {
    title: 'CRDMO',
    subtitle: 'Research, development, manufacturing',
    accent: 'border-[#7570B0]/40 bg-[#7570B0]/15 text-[#88B1CD]',
  },
  {
    title: 'Fine Chemicals Synthesis',
    subtitle: 'High-value fine and specialty chemicals',
    accent: 'border-[#88B1CD]/40 bg-[#88B1CD]/15 text-[#88B1CD]',
  },
  {
    title: 'Impurity Synthesis',
    subtitle: 'New and customisable impurities',
    accent: 'border-[#168C89]/40 bg-[#168C89]/15 text-teal-200',
  },
];

function TechnicalCapabilityIcon({ code }: { code: string }) {
  const props = { className: 'h-4.5 w-4.5', strokeWidth: 1.9 };
  switch (code) {
    case '01':
      return <GitBranch {...props} />;
    case '02':
      return <Scale {...props} />;
    case '03':
      return <Sparkles {...props} />;
    case '04':
      return <FlaskConical {...props} />;
    case '05':
      return <Microscope {...props} />;
    case '06':
      return <Compass {...props} />;
    case '07':
      return <Zap {...props} />;
    case '08':
      return <ShieldCheck {...props} />;
    default:
      return <Clock {...props} />;
  }
}

export function TechnicalExpertise() {
  const prefersReducedMotion = useReducedMotion();

  return (
    <section id="expertise" className="bg-[#F4F5FA] py-20 lg:py-24 scroll-mt-16">
      <div className="mx-auto max-w-7xl space-y-16 px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold tracking-[0.14em] text-[#168C89] uppercase">
            Scientific Depth
          </p>
          <h2 className="mt-2 font-[Manrope] text-3xl font-bold tracking-tight text-[#1D1B56] sm:text-4xl">
            Technical &amp; Chemistry Expertise
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-slate-600">
            Our technical foundation rests on extensive execution across CRDMO programs,
            fine chemicals synthesis, and customised impurity chemistry.
          </p>
        </div>

        {/* SECTION A: CORE TECHNICAL CAPABILITIES (Distinctive Showcase) */}
        <motion.div
          id="technical-capabilities"
          initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.5 }}
          className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_8px_32px_rgba(29,27,86,0.05)] scroll-mt-20"
        >
          {/* Deep Navy 3-Pillar Architecture Header */}
          <div className="bg-gradient-to-br from-[#1D1B56] via-[#1D1B56] to-[#34307A] p-6 text-white sm:p-9">
            <div className="flex flex-col justify-between gap-4 border-b border-white/15 pb-6 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3.5">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-[#88B1CD]">
                  <Beaker className="h-5.5 w-5.5" />
                </span>
                <div>
                  <p className="text-[11px] font-bold tracking-[0.16em] text-[#88B1CD] uppercase">
                    Section A · Execution Foundation
                  </p>
                  <h3 className="font-[Manrope] text-2xl font-bold text-white sm:text-[26px]">
                    Core Technical Capabilities
                  </h3>
                </div>
              </div>
              <span className="inline-flex w-fit items-center rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-semibold text-slate-100">
                9 Verified Execution Capabilities
              </span>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
              {TECHNICAL_PILLARS.map((pillar) => (
                <div
                  key={pillar.title}
                  className="rounded-xl border border-white/15 bg-white/6 px-5 py-4 backdrop-blur-xs"
                >
                  <p className="font-[Manrope] text-base font-bold text-white">{pillar.title}</p>
                  <p className="mt-1 text-xs text-slate-200">{pillar.subtitle}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Gradient Accent Divider */}
          <div className="h-1.5 w-full bg-gradient-to-r from-[#7570B0] via-[#88B1CD] to-[#168C89]" />

          {/* Nine Elevated Capability Cards */}
          <div className="p-6 sm:p-9">
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {CORE_TECHNICAL_CAPABILITIES.map((cap, idx) => (
                <motion.article
                  key={cap.code}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{
                    duration: 0.35,
                    delay: prefersReducedMotion ? 0 : idx * 0.03,
                  }}
                  className="group relative overflow-hidden rounded-xl border border-slate-200 bg-[#F4F5FA]/45 p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#7570B0]/60 hover:bg-white hover:shadow-[0_12px_28px_rgba(29,27,86,0.08)]"
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute right-4 top-3 font-[Manrope] text-3xl font-extrabold tracking-tight text-[#7570B0]/12 transition-colors group-hover:text-[#7570B0]/25"
                  >
                    {cap.code}
                  </span>

                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#7570B0]/12 text-[#7570B0] transition-colors group-hover:bg-[#7570B0] group-hover:text-white">
                      <TechnicalCapabilityIcon code={cap.code} />
                    </span>
                    <span className="text-[11px] font-bold tracking-[0.14em] text-[#168C89] uppercase">
                      Capability {cap.code}
                    </span>
                  </div>

                  <h4 className="mt-4 pr-6 font-[Manrope] text-[15px] font-bold leading-snug text-[#1D1B56]">
                    {cap.title}
                  </h4>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{cap.detail}</p>
                </motion.article>
              ))}
            </div>
          </div>
        </motion.div>

        {/* SECTION B: CORE CHEMISTRY CAPABILITIES (12 items) */}
        <motion.div
          id="chemistry-capabilities"
          initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.5 }}
          className="rounded-2xl border border-slate-200 bg-white p-6 scroll-mt-20 sm:p-9"
        >
          <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-6 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#168C89]/12 text-[#168C89]">
                <Atom className="h-5 w-5" />
              </span>
              <div>
                <p className="text-[11px] font-bold tracking-[0.14em] text-[#168C89] uppercase">
                  Section B
                </p>
                <h3 className="font-[Manrope] text-2xl font-bold text-[#1D1B56]">
                  Core Chemistry Capabilities
                </h3>
              </div>
            </div>
            <span className="text-xs font-semibold text-slate-500">
              Beyond Traditional Expertise · 12 Reaction Areas
            </span>
          </div>

          <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {CORE_CHEMISTRY_CAPABILITIES.map((chem) => (
              <div
                key={chem.code}
                className="flex items-start gap-3.5 rounded-xl border border-slate-200/80 bg-[#F4F5FA]/65 p-5 transition-colors hover:border-[#168C89]/45 hover:bg-white"
              >
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1D1B56] font-[Manrope] text-xs font-bold text-white">
                  {chem.code}
                </span>
                <div>
                  <h4 className="font-[Manrope] text-sm font-bold text-[#1D1B56]">
                    {chem.title}
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">{chem.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
