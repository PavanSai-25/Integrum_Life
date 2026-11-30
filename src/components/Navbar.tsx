import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, Menu, X } from 'lucide-react';
import { NAV_ITEMS } from '../data/corporateData';
import type { DropdownNavItem } from '../types/corporate';
import { IntegrumLogo, SocialLinksBar } from './BrandLogo';

interface NavbarProps {
  forceLightSurface?: boolean;
  onNavigate: (href: string) => void;
  onEnquireNow: () => void;
  onSelectService: (serviceId: string) => void;
}

export function Navbar({
  forceLightSurface = false,
  onNavigate,
  onEnquireNow,
  onSelectService,
}: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileExpanded, setMobileExpanded] = useState<string | null>(null);
  const isLightBar = scrolled || mobileOpen || forceLightSurface;

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 36);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenDropdown(null);
      }
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const navigateTo = (href: string) => {
    setOpenDropdown(null);
    setMobileOpen(false);
    if (href === '#contact') {
      onEnquireNow();
      return;
    }
    onNavigate(href);
  };

  const handleChildClick = (child: DropdownNavItem) => {
    setOpenDropdown(null);
    setMobileOpen(false);
    if (child.serviceId) {
      onSelectService(child.serviceId);
      return;
    }
    if (child.href) {
      navigateTo(child.href);
    }
  };

  return (
    <header
      className={`fixed left-0 right-0 top-0 z-50 w-full transition-all duration-300 ${
        isLightBar
          ? 'border-b border-slate-200 bg-white/96 shadow-[0_4px_20px_rgba(29,27,86,0.06)] backdrop-blur-md'
          : 'border-b border-white/15 bg-[#1D1B56]/30 backdrop-blur-[2px]'
      }`}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <a
          href="#hero"
          onClick={(e) => {
            e.preventDefault();
            navigateTo('#hero');
          }}
          aria-label="Integrum Life Sciences Home"
          className="shrink-0 rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7570B0]"
        >
          <IntegrumLogo variant={isLightBar ? 'light' : 'hero'} />
        </a>

        {/* Desktop Navigation with Dropdowns */}
        <nav className="hidden items-center gap-4 lg:flex xl:gap-6" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => {
            const hasChildren = Boolean(item.children?.length);
            const isOpen = openDropdown === item.id;

            return (
              <div
                key={item.id}
                className="relative"
                onMouseEnter={() => hasChildren && setOpenDropdown(item.id)}
                onMouseLeave={() => hasChildren && setOpenDropdown(null)}
              >
                <a
                  href={item.href}
                  onClick={(e) => {
                    e.preventDefault();
                    navigateTo(item.href);
                  }}
                  aria-expanded={hasChildren ? isOpen : undefined}
                  aria-haspopup={hasChildren ? 'menu' : undefined}
                  className={`inline-flex items-center gap-1 py-2 font-[Inter] text-[13px] font-medium whitespace-nowrap transition-colors xl:text-[13.5px] ${
                    isLightBar
                      ? 'text-[#1D1B56] hover:text-[#7570B0]'
                      : 'text-white/95 hover:text-[#88B1CD]'
                  }`}
                >
                  <span>{item.label}</span>
                  {hasChildren && (
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : 'opacity-75'
                      }`}
                    />
                  )}
                </a>

                <AnimatePresence>
                  {hasChildren && isOpen && item.children && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 4 }}
                      transition={{ duration: 0.15, ease: 'easeOut' }}
                      role="menu"
                      className="absolute left-0 top-full z-50 w-60 overflow-hidden rounded-xl border border-slate-200 border-b-[3px] border-b-[#7570B0] bg-white py-1.5 shadow-[0_14px_32px_rgba(29,27,86,0.14)]"
                    >
                      {item.children.map((child, idx) => (
                        <button
                          key={child.label}
                          type="button"
                          role="menuitem"
                          onClick={() => handleChildClick(child)}
                          className={`block w-full px-4 py-2.5 text-left text-[13px] font-medium text-[#1D1B56] transition-colors hover:bg-[#F4F5FA] hover:text-[#7570B0] cursor-pointer ${
                            idx < item.children!.length - 1 ? 'border-b border-slate-100/80' : ''
                          }`}
                        >
                          {child.label}
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </nav>

        {/* Right Controls: Social Icons + Enquire Now */}
        <div className="hidden shrink-0 items-center gap-3 lg:flex">
          <SocialLinksBar tone={isLightBar ? 'light' : 'hero'} />
          <button
            type="button"
            onClick={onEnquireNow}
            className={`rounded-lg px-4.5 py-2.5 font-[Manrope] text-xs font-bold tracking-wide transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#88B1CD] ${
              isLightBar
                ? 'bg-[#7570B0] text-white hover:bg-[#5D5899]'
                : 'bg-white text-[#1D1B56] hover:bg-[#F4F5FA]'
            }`}
          >
            Enquire Now
          </button>
        </div>

        {/* Mobile Menu Trigger */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
          className={`inline-flex items-center justify-center rounded-md p-2 transition-colors lg:hidden cursor-pointer ${
            isLightBar
              ? 'text-[#1D1B56] hover:bg-[#F4F5FA]'
              : 'text-white hover:bg-white/15'
          }`}
        >
          {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {/* Mobile Drawer with Accordion Dropdowns */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: 'easeInOut' }}
            className="overflow-hidden border-t border-slate-200 bg-white lg:hidden"
          >
            <div className="mx-auto max-w-7xl space-y-1 px-4 py-4">
              {NAV_ITEMS.map((item) => {
                const hasChildren = Boolean(item.children?.length);
                const expanded = mobileExpanded === item.id;

                return (
                  <div key={item.id} className="border-b border-slate-100 last:border-none pb-1">
                    <div className="flex items-center justify-between">
                      <a
                        href={item.href}
                        onClick={(e) => {
                          e.preventDefault();
                          navigateTo(item.href);
                        }}
                        className="flex-1 rounded-md px-3 py-2.5 text-sm font-medium text-[#1D1B56] hover:bg-[#F4F5FA] hover:text-[#7570B0]"
                      >
                        {item.label}
                      </a>
                      {hasChildren && (
                        <button
                          type="button"
                          onClick={() => setMobileExpanded(expanded ? null : item.id)}
                          aria-label={`Toggle ${item.label} submenu`}
                          aria-expanded={expanded}
                          className="p-2 text-slate-500 hover:text-[#7570B0] cursor-pointer"
                        >
                          <ChevronDown
                            className={`h-4 w-4 transition-transform duration-200 ${
                              expanded ? 'rotate-180 text-[#7570B0]' : ''
                            }`}
                          />
                        </button>
                      )}
                    </div>

                    {hasChildren && expanded && item.children && (
                      <div className="ml-4 mb-2 space-y-1 border-l-2 border-[#7570B0]/40 pl-3">
                        {item.children.map((child) => (
                          <button
                            key={child.label}
                            type="button"
                            onClick={() => handleChildClick(child)}
                            className="block w-full py-1.5 text-left text-xs font-medium text-slate-600 hover:text-[#7570B0] cursor-pointer"
                          >
                            {child.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}

              <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-3">
                <SocialLinksBar tone="light" />
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onEnquireNow();
                  }}
                  className="rounded-lg bg-[#7570B0] px-5 py-2.5 font-[Manrope] text-xs font-bold text-white hover:bg-[#5D5899] cursor-pointer"
                >
                  Enquire Now
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
