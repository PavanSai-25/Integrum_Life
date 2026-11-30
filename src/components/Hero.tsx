import {
  Component,
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  FlaskConical,
  Layers,
  Microscope,
} from 'lucide-react';
import { BRAND_INFO } from '../data/corporateData';

gsap.registerPlugin(ScrollTrigger);

const LazyMolecularSphereCanvas = lazy(() =>
  import('./MolecularSphereCanvas').then((m) => ({
    default: m.MolecularSphereCanvas,
  })),
);

interface HeroExpertiseItem {
  number: string;
  id: 'crdmo' | 'fine-chemicals' | 'impurities';
  label: string;
  description: string;
  serviceId: string;
  ctaLabel: string;
}

const HERO_EXPERTISE_OPTIONS: readonly HeroExpertiseItem[] = [
  {
    number: '01',
    id: 'crdmo',
    label: 'CRDMO',
    description: 'Custom research, development and manufacturing solutions.',
    serviceId: 'crdmo',
    ctaLabel: 'Explore CRDMO',
  },
  {
    number: '02',
    id: 'fine-chemicals',
    label: 'Fine Chemicals',
    description: 'Specialised fine chemical synthesis.',
    serviceId: 'fine-chemicals',
    ctaLabel: 'Explore Fine Chemicals',
  },
  {
    number: '03',
    id: 'impurities',
    label: 'Impurities',
    description: 'Custom impurity synthesis.',
    serviceId: 'impurities',
    ctaLabel: 'Explore Impurities',
  },
] as const;

function ExpertiseIcon({ id }: { id: HeroExpertiseItem['id'] }) {
  const iconClass = 'h-3.5 w-3.5 shrink-0';
  switch (id) {
    case 'crdmo':
      return <FlaskConical className={iconClass} strokeWidth={1.8} aria-hidden="true" />;
    case 'fine-chemicals':
      return <Layers className={iconClass} strokeWidth={1.8} aria-hidden="true" />;
    case 'impurities':
      return <Microscope className={iconClass} strokeWidth={1.8} aria-hidden="true" />;
  }
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class WebGLErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.error('MolecularSphere WebGL error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          aria-hidden="true"
          className="h-full w-full rounded-full border border-[#88B1CD]/30 bg-radial from-[#88B1CD]/20 via-[#7570B0]/15 to-transparent"
        />
      );
    }
    return this.props.children;
  }
}

interface HeroProps {
  onEnquireNow: () => void;
  onSelectService: (serviceId: string) => void;
  onExploreCapabilities?: () => void;
}

export function Hero({ onEnquireNow, onSelectService, onExploreCapabilities }: HeroProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const heroRef = useRef<HTMLElement>(null);
  const leftContentRef = useRef<HTMLDivElement>(null);
  const scrollProgressRef = useRef(0);
  const pointerOffsetRef = useRef({ x: 0, y: 0 });
  const [isCompact, setIsCompact] = useState(false);
  const [activeExpertiseId, setActiveExpertiseId] = useState<HeroExpertiseItem['id']>('crdmo');

  const activeExpertise =
    HERO_EXPERTISE_OPTIONS.find((item) => item.id === activeExpertiseId) ??
    HERO_EXPERTISE_OPTIONS[0];

  useEffect(() => {
    const updateSize = () => {
      setIsCompact(window.innerWidth < 768);
    };
    updateSize();
    window.addEventListener('resize', updateSize, { passive: true });
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  useEffect(() => {
    const el = heroRef.current;
    if (!el) return;

    const trigger = ScrollTrigger.create({
      trigger: el,
      start: 'top top',
      end: 'bottom top',
      scrub: true,
      onUpdate: (self) => {
        scrollProgressRef.current = self.progress;
      },
    });

    return () => {
      trigger.kill();
    };
  }, []);

  // GSAP sequential first-load entrance for left hero content respecting prefers-reduced-motion
  useEffect(() => {
    if (prefersReducedMotion || !leftContentRef.current) return;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'power3.out', clearProps: 'transform,opacity' } });
      tl.from('[data-hero-eyebrow]', { autoAlpha: 0, y: 12, duration: 0.3 }, 0.0)
        .from('[data-hero-headline-primary]', { autoAlpha: 0, y: 18, duration: 0.6 }, 0.2)
        .from('[data-hero-headline-accent]', { autoAlpha: 0, y: 16, duration: 0.6 }, 0.5)
        .from('[data-hero-description]', { autoAlpha: 0, y: 12, duration: 0.5 }, 0.9)
        .from('[data-hero-ctas]', { autoAlpha: 0, y: 12, duration: 0.4 }, 1.2)
        .from('[data-hero-expertise]', { autoAlpha: 0, y: 12, duration: 0.4 }, 1.4);
    }, leftContentRef);

    return () => {
      ctx.revert();
    };
  }, [prefersReducedMotion]);

  const scrollTo = (selector: string) => {
    const target = document.querySelector(selector);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <section
      id="hero"
      ref={heroRef}
      onPointerMove={(e) => {
        if (prefersReducedMotion) return;
        const rect = e.currentTarget.getBoundingClientRect();
        const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
        pointerOffsetRef.current.x = nx;
        pointerOffsetRef.current.y = ny;
      }}
      className="relative flex min-h-[100svh] w-full items-center overflow-hidden bg-[#1D1B56] pt-24 pb-16 md:h-[100svh] md:py-0"
    >
      {/* Existing Authentic Integrum R&D Laboratory Backdrop */}
      <motion.img
        src="/media/rd-lab-4.webp"
        alt="Integrum Life Sciences chemists working inside the Pragatinagar R&D synthesis fume hoods"
        initial={prefersReducedMotion ? false : { scale: 1.0 }}
        animate={prefersReducedMotion ? undefined : { scale: 1.045 }}
        transition={{ duration: 20, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' }}
        className="absolute inset-0 h-full w-full object-cover object-[65%_center] sm:object-center will-change-transform"
      />

      {/* Deep Blue-Indigo-Violet Atmospheric Overlays calming background to highlight the 3D sphere */}
      <div aria-hidden="true" className="absolute inset-0 bg-[#13113B]/50" />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-[#1D1B56]/95 via-[#1D1B56]/80 to-[#241F66]/72"
      />

      {/* Subtle Ambient Sphere Halo & Restrained Bottom-Left Light Streak */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_96%_50%,rgba(166,142,250,0.34),rgba(117,112,176,0.2)_32%,transparent_64%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-[42rem] -rotate-12 bg-gradient-to-r from-transparent via-[#88B1CD]/22 to-transparent blur-xl"
      />

      {/* Massive Half-Visible Interactive 3D Hollow Glass Molecular Sphere Centered at Right Viewport Edge */}
      <div
        className="
          pointer-events-auto absolute left-full top-1/2 z-10
          h-[clamp(440px,68vw,1240px)] w-[clamp(440px,68vw,1240px)]
          -translate-x-1/2 -translate-y-1/2
          opacity-55 sm:opacity-75 md:opacity-95 lg:opacity-100
        "
      >
        <WebGLErrorBoundary>
          <Suspense
            fallback={
              <div
                aria-hidden="true"
                className="h-full w-full rounded-full border border-[#88B1CD]/25 bg-radial from-[#88B1CD]/15 via-[#7570B0]/12 to-transparent"
              />
            }
          >
            <LazyMolecularSphereCanvas
              compact={isCompact}
              reducedMotion={prefersReducedMotion}
              scrollProgressRef={scrollProgressRef}
              pointerOffsetRef={pointerOffsetRef}
            />
          </Suspense>
        </WebGLErrorBoundary>
      </div>

      {/* Left Side Hero Content Area */}
      <div className="pointer-events-none relative z-20 mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6 md:pt-12 lg:px-8">
        <div
          ref={leftContentRef}
          className="pointer-events-auto max-w-full sm:max-w-[36rem] md:max-w-[30rem] lg:max-w-[38rem]"
        >
          {/* 1. Refined Eyebrow Capsule */}
          <div
            data-hero-eyebrow
            className="inline-flex items-center gap-2.5 rounded-full border border-[#C4B8FF]/30 bg-[#1D1B56]/60 px-3.5 py-1.5 backdrop-blur-xs transition-colors duration-300 hover:border-[#D8CCFF]/55"
          >
            <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
              {!prefersReducedMotion && (
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#B7A8FF] opacity-65" />
              )}
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#C8BCFF] shadow-[0_0_8px_rgba(196,184,255,0.9)]" />
            </span>
            <span className="font-[Manrope] text-[10px] font-semibold tracking-[0.2em] text-[#D8CFFF] uppercase sm:text-[11px]">
              Chemistry-Driven CRDMO Solutions
            </span>
          </div>

          {/* 2. Three-Line Hierarchical Headline */}
          <h1 className="mt-4 font-[Manrope] tracking-tight drop-shadow-[0_2px_14px_rgba(18,16,58,0.6)]">
            <span
              data-hero-headline-primary
              className="block text-[32px] font-extrabold leading-[1.09] text-white sm:text-[42px] lg:text-[48px]"
            >
              Chemistry-Driven
              <br />
              Solutions.
            </span>
            <span
              data-hero-headline-accent
              className="mt-1.5 block text-[24px] font-medium italic leading-[1.18] text-[#C8BEFF] sm:text-[31px] lg:text-[35px]"
            >
              From Research to Scale-Up.
            </span>
          </h1>

          {/* 3. Refined Description */}
          <p
            data-hero-description
            className="mt-4 max-w-[550px] text-[14.5px] font-normal leading-[1.62] text-[#ECE9FA]/90 drop-shadow-[0_1px_8px_rgba(18,16,58,0.55)] sm:text-[16px]"
          >
            Integrum Life Sciences partners with pharmaceutical, biotechnology and chemical
            innovators to accelerate research, development and manufacturing through specialised
            chemistry expertise.
          </p>

          {/* 4. Redesigned Primary & Secondary CTA Buttons */}
          <div data-hero-ctas className="mt-5 flex flex-col gap-3 sm:mt-6 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={() => (onExploreCapabilities ? onExploreCapabilities() : scrollTo('#expertise'))}
              className="group inline-flex items-center justify-center gap-2 rounded-lg bg-[#7570B0] px-5.5 py-3 font-[Manrope] text-sm font-semibold text-white shadow-[0_6px_22px_-4px_rgba(167,139,250,0.45)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#8680C6] hover:shadow-[0_10px_28px_-4px_rgba(167,139,250,0.65)] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D8CCFF]"
            >
              <span>Explore Our Capabilities</span>
              <ArrowUpRight
                className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                aria-hidden="true"
              />
            </button>

            <button
              type="button"
              onClick={onEnquireNow}
              className="group inline-flex items-center justify-center gap-2 rounded-lg border border-[#C4B8FF]/45 bg-transparent px-5.5 py-3 font-[Manrope] text-sm font-semibold text-white backdrop-blur-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#D8CCFF] hover:bg-[#7570B0]/22 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D8CCFF]"
            >
              <span>Discuss Your Project</span>
              <ArrowUpRight
                className="h-4 w-4 opacity-70 transition-all duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100"
                aria-hidden="true"
              />
            </button>
          </div>

          {/* 5. Compact Interactive Expertise Selector + Verified Credibility Strip */}
          <div data-hero-expertise className="mt-5 max-w-[565px] sm:mt-6">
            <p className="mb-2 font-[Manrope] text-[10px] font-bold tracking-[0.2em] text-[#C4B8FF]/85 uppercase">
              Explore Our Expertise
            </p>

            <div
              role="tablist"
              aria-label="Core chemistry expertise areas"
              className="grid grid-cols-3 gap-2"
            >
              {HERO_EXPERTISE_OPTIONS.map((item) => {
                const isSelected = item.id === activeExpertise.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    aria-controls={`hero-expertise-panel-${item.id}`}
                    id={`hero-expertise-tab-${item.id}`}
                    onClick={() => setActiveExpertiseId(item.id)}
                    className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-left backdrop-blur-xs transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D8CCFF] sm:gap-2 sm:px-3 ${
                      isSelected
                        ? 'border-[#C8BCFF]/70 bg-[#7570B0]/35 text-white shadow-[0_0_18px_-6px_rgba(196,184,255,0.5)]'
                        : 'border-[#C4B8FF]/20 bg-[#18154B]/50 text-[#D8D4F2]/85 hover:border-[#C4B8FF]/45 hover:bg-[#231F68]/60 hover:text-white'
                    }`}
                  >
                    <span
                      className={`shrink-0 transition-colors ${
                        isSelected ? 'text-[#D8CCFF]' : 'text-[#9F98D9]'
                      }`}
                    >
                      <ExpertiseIcon id={item.id} />
                    </span>
                    <div className="min-w-0">
                      <span className="block font-[Manrope] text-[9px] font-bold tracking-[0.12em] text-[#B7ABFA] tabular-nums">
                        {item.number}
                      </span>
                      <span className="block truncate font-[Manrope] text-[11px] font-semibold tracking-tight sm:text-xs">
                        {item.label}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-2 rounded-lg border border-[#C4B8FF]/20 bg-[#161346]/70 px-3.5 py-2.5 backdrop-blur-sm">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeExpertise.id}
                  id={`hero-expertise-panel-${activeExpertise.id}`}
                  role="tabpanel"
                  aria-labelledby={`hero-expertise-tab-${activeExpertise.id}`}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4 }}
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                  className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
                >
                  <p className="text-xs leading-relaxed text-[#E9E6FA]/90 sm:text-[13px]">
                    {activeExpertise.description}
                  </p>
                  <button
                    type="button"
                    onClick={() => onSelectService(activeExpertise.serviceId)}
                    className="group inline-flex shrink-0 items-center gap-1 self-start font-[Manrope] text-xs font-semibold text-[#D8CFFF] transition-colors hover:text-white cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D8CCFF] sm:self-auto"
                  >
                    <span>{activeExpertise.ctaLabel}</span>
                    <ArrowRight
                      className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </button>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Subtle Verified Credibility Strip (omits unverified counts/capacities) */}
            <div className="mt-3.5 hidden flex-wrap items-center gap-x-4 gap-y-1 border-t border-[#C4B8FF]/15 pt-2.5 text-[11px] font-medium text-[#D8D4F2]/80 sm:flex">
              <span>Est. {BRAND_INFO.incorporated}</span>
              <span aria-hidden="true" className="text-[#8E86C9]">
                ·
              </span>
              <span>{BRAND_INFO.locationShort}</span>
              <span aria-hidden="true" className="text-[#8E86C9]">
                ·
              </span>
              <span>Pragatinagar R&amp;D &amp; Khajipally Pilot Plant</span>
            </div>
          </div>
        </div>
      </div>

      {/* Subtle Bottom Scroll Indicator */}
      <button
        type="button"
        onClick={() => scrollTo('#about')}
        aria-label="Scroll to About Us section"
        className="absolute bottom-5 left-1/2 z-20 -translate-x-1/2 inline-flex flex-col items-center gap-1 text-xs font-medium tracking-wider text-slate-100/95 transition-colors hover:text-white cursor-pointer"
      >
        <span className="text-[11px] uppercase tracking-[0.14em]">Scroll</span>
        <ChevronDown className="h-4 w-4 animate-bounce" />
      </button>
    </section>
  );
}
