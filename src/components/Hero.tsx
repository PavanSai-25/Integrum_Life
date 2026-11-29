import {
  Component,
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowRight, ChevronDown } from 'lucide-react';

gsap.registerPlugin(ScrollTrigger);

const LazyMolecularSphereCanvas = lazy(() =>
  import('./MolecularSphereCanvas').then((m) => ({
    default: m.MolecularSphereCanvas,
  })),
);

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
}

export function Hero({ onEnquireNow }: HeroProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const heroRef = useRef<HTMLElement>(null);
  const scrollProgressRef = useRef(0);
  const pointerOffsetRef = useRef({ x: 0, y: 0 });
  const [isCompact, setIsCompact] = useState(false);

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
      className="relative flex min-h-screen h-[100svh] w-full items-center overflow-hidden bg-[#1D1B56]"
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

      {/* Deep Blue-Indigo-Violet Atmospheric Overlays preserving lab depth */}
      <div aria-hidden="true" className="absolute inset-0 bg-[#151342]/32" />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-[#1D1B56]/92 via-[#1D1B56]/68 to-[#2F2B78]/48"
      />

      {/* Subtle Ambient Sphere Halo & Restrained Bottom-Left Light Streak */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_94%_52%,rgba(136,177,205,0.34),rgba(117,112,176,0.24)_32%,transparent_64%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-[42rem] -rotate-12 bg-gradient-to-r from-transparent via-[#88B1CD]/22 to-transparent blur-xl"
      />

      {/* Massive Half-Visible Interactive 3D Molecular Sphere Emerging from Right Edge */}
      <div
        className="
          pointer-events-auto absolute z-10
          right-[-215px] top-[62%] h-[410px] w-[410px] -translate-y-1/2 opacity-45
          sm:right-[-190px] sm:top-[58%] sm:h-[480px] sm:w-[480px] sm:opacity-60
          md:right-auto md:left-full md:top-[52%] md:h-[780px] md:w-[780px] md:-translate-x-[36%] md:opacity-95
          lg:h-[980px] lg:w-[980px] lg:-translate-x-[45%] lg:opacity-100
          xl:h-[1120px] xl:w-[1120px] xl:-translate-x-[46%]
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

      {/* Left Side Hero Headline & CTA Content */}
      <div className="pointer-events-none relative z-20 mx-auto w-full max-w-7xl px-4 pt-16 sm:px-6 lg:px-8">
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="pointer-events-auto max-w-xl md:max-w-[30rem] lg:max-w-[47rem]"
        >
          <p className="inline-block rounded-full border border-[#88B1CD]/45 bg-[#1D1B56]/55 px-3.5 py-1.5 font-[Manrope] text-[11px] font-bold tracking-[0.16em] text-[#88B1CD] uppercase backdrop-blur-xs sm:text-xs">
            INNOVATION | TECHNOLOGY | NATURE
          </p>

          <h1 className="mt-5 font-[Manrope] text-3xl font-bold leading-[1.14] tracking-tight text-white drop-shadow-[0_2px_14px_rgba(29,27,86,0.55)] sm:text-5xl lg:text-[54px]">
            Chemistry-Driven Solutions.
            <br />
            From Research to Scale-Up.
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-100 drop-shadow-[0_1px_8px_rgba(29,27,86,0.55)] sm:text-lg">
            Integrum Life Sciences partners with pharmaceutical, biotechnology and chemical
            innovators to accelerate research, development and manufacturing through specialised
            chemistry expertise.
          </p>

          <div className="mt-8 flex flex-col gap-3.5 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={() => scrollTo('#expertise')}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#7570B0] px-6 py-3.5 font-[Manrope] text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#5D5899] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <span>Explore Our Capabilities</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onEnquireNow}
              className="inline-flex items-center justify-center rounded-lg border border-white/55 bg-[#1D1B56]/40 px-6 py-3.5 font-[Manrope] text-sm font-semibold text-white backdrop-blur-xs transition-colors hover:bg-white hover:text-[#1D1B56] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              Enquire Now
            </button>
          </div>
        </motion.div>
      </div>

      {/* Subtle Bottom Scroll Indicator */}
      <button
        type="button"
        onClick={() => scrollTo('#overview')}
        aria-label="Scroll to company overview"
        className="absolute bottom-6 left-1/2 z-20 -translate-x-1/2 inline-flex flex-col items-center gap-1 text-xs font-medium tracking-wider text-slate-100/95 transition-colors hover:text-white cursor-pointer"
      >
        <span className="text-[11px] uppercase tracking-[0.14em]">Scroll</span>
        <ChevronDown className="h-4 w-4 animate-bounce" />
      </button>
    </section>
  );
}
