import { lazy, Suspense, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import { AboutUs } from './components/AboutUs';
import { ContactSection } from './components/ContactSection';
import { FacilitiesSection } from './components/FacilitiesSection';
import { Footer } from './components/Footer';
import { Hero } from './components/Hero';
import { LeadershipSection } from './components/LeadershipSection';
import { Navbar } from './components/Navbar';
import { OverviewSection } from './components/OverviewSection';
import { ServicesGrid } from './components/ServicesGrid';
import { TechnicalExpertise } from './components/TechnicalExpertise';
import { CONTACT_SERVICE_OPTIONS } from './data/corporateData';
import type { LightboxPhoto, ModalRoute } from './types/corporate';

const ActionModals = lazy(() =>
  import('./components/ActionModals').then((m) => ({ default: m.ActionModals })),
);

type ActivePageView =
  | 'home'
  | 'overview'
  | 'services'
  | 'expertise'
  | 'leadership'
  | 'facilities';

const SECTION_VIEW_LABELS: Record<Exclude<ActivePageView, 'home'>, string> = {
  overview: 'Company Overview',
  services: 'Services & Manufacturing Scope',
  expertise: 'Core Expertise & Capabilities',
  leadership: 'Leadership Team',
  facilities: 'R&D & Pilot Plant Facilities',
};

function resolveViewForHref(href: string): ActivePageView {
  switch (href) {
    case '#overview':
      return 'overview';
    case '#services':
      return 'services';
    case '#expertise':
    case '#technical-capabilities':
    case '#chemistry-capabilities':
      return 'expertise';
    case '#leadership':
      return 'leadership';
    case '#facilities':
    case '#rd-lab':
    case '#pilot-plant':
      return 'facilities';
    case '#hero':
    case '#about':
    case '#vision-mission':
    case '#why-integrum':
    case '#contact':
    default:
      return 'home';
  }
}

export function App() {
  const [activeView, setActiveView] = useState<ActivePageView>('home');
  const [modalRoute, setModalRoute] = useState<ModalRoute>(null);
  const [contactService, setContactService] = useState<string>(CONTACT_SERVICE_OPTIONS[0]);

  const scrollToEnquiryForm = () => {
    setActiveView('home');
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        document.querySelector('#contact')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        window.setTimeout(() => {
          const nameInput = document.getElementById('fullName');
          if (nameInput instanceof HTMLInputElement) {
            nameInput.focus({ preventScroll: true });
          }
        }, 450);
      });
    });
  };

  const navigateToHref = (href: string) => {
    if (href === '#contact') {
      scrollToEnquiryForm();
      return;
    }

    const nextView = resolveViewForHref(href);
    setActiveView(nextView);

    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        if (href === '#hero' || (nextView !== 'home' && href === `#${nextView}`)) {
          window.scrollTo({ top: 0, behavior: 'smooth' });
          return;
        }
        const target = document.querySelector(href);
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      });
    });
  };

  const handleSelectService = (serviceId: string) => {
    setModalRoute({ type: 'service', serviceId });
  };

  const handleOpenGallery = (photos: LightboxPhoto[], index: number) => {
    setModalRoute({ type: 'lightbox', photos, index });
  };

  const handleChangeLightboxIndex = (index: number) => {
    setModalRoute((prev) =>
      prev && prev.type === 'lightbox' ? { ...prev, index } : prev,
    );
  };

  const handleEnquireService = (serviceOption: string) => {
    setContactService(serviceOption);
    setModalRoute(null);
    scrollToEnquiryForm();
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen overflow-x-clip bg-white text-[#1D1B56]">
        <Navbar
          forceLightSurface={activeView !== 'home'}
          onNavigate={navigateToHref}
          onEnquireNow={scrollToEnquiryForm}
          onSelectService={handleSelectService}
        />

        <main>
          {activeView === 'home' ? (
            <>
              <Hero
                onEnquireNow={scrollToEnquiryForm}
                onSelectService={handleSelectService}
                onExploreCapabilities={() => navigateToHref('#expertise')}
              />
              <AboutUs />
              <ContactSection
                selectedService={contactService}
                onSelectServiceChange={setContactService}
              />
            </>
          ) : (
            <div className="pt-16">
              <div className="border-b border-slate-200 bg-[#F4F5FA]">
                <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
                  <button
                    type="button"
                    onClick={() => navigateToHref('#hero')}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 font-[Manrope] text-xs font-semibold text-[#1D1B56] transition-colors hover:border-[#7570B0] hover:text-[#7570B0] cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Back to Home</span>
                  </button>
                  <p className="font-[Manrope] text-xs font-semibold tracking-[0.12em] text-[#7570B0] uppercase">
                    {SECTION_VIEW_LABELS[activeView]}
                  </p>
                </div>
              </div>

              {activeView === 'overview' && (
                <OverviewSection onExploreServices={() => navigateToHref('#services')} />
              )}
              {activeView === 'services' && (
                <ServicesGrid
                  onSelectService={handleSelectService}
                  onEnquireService={handleEnquireService}
                />
              )}
              {activeView === 'expertise' && <TechnicalExpertise />}
              {activeView === 'leadership' && <LeadershipSection />}
              {activeView === 'facilities' && (
                <FacilitiesSection onOpenGallery={handleOpenGallery} />
              )}
            </div>
          )}
        </main>

        <Footer onSelectService={handleSelectService} onNavigate={navigateToHref} />

        <Suspense fallback={null}>
          <ActionModals
            route={modalRoute}
            onClose={() => setModalRoute(null)}
            onChangeLightboxIndex={handleChangeLightboxIndex}
            onEnquireService={handleEnquireService}
          />
        </Suspense>
      </div>
    </MotionConfig>
  );
}

export default App;
