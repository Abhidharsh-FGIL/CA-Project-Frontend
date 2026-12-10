import { ReactNode, useState, useRef, useEffect } from 'react';
import { Link, useLocation, useNavigate, Navigate } from 'react-router-dom';
import {
  CalendarCheck,
  ClipboardList,
  Flame,
  Home,
  Info,
  LineChart,
  LogOut,
  Menu,
  Moon,
  Receipt,
  Gift,
  MessageSquareHeart,
  History as HistoryIcon,
  Headset,
  Sparkles,
  Sun,
  User,
  X,
} from 'lucide-react';
import { LogoMark, LogoTile, Wordmark } from '@/components/brand/Brand';
import { SHOW_STUDY_PLAN } from '@/config/features';
import { useSupport } from '@/content/support';
import { useT } from '@/content/useText';
import type { ContentKey } from '@/content/registry';
import { useUserPortal } from '@/contexts/UserPortalContext';
import { useNtpcPrefs } from '@/lib/ntpc-level';
import { useTheme } from '@/contexts/ThemeContext';
import { cn } from '@/lib/utils';
import { GROUP_STAGE } from '@/hooks/use-progress-trend';
import { useSavedView } from '@/hooks/use-saved-view';
import { AiCoachButton, AiCoachDialog } from '@/components/user/NextBestPractice';
import { useSaleLive } from '@/hooks/use-sale-live';

interface UserShellProps {
  children: ReactNode;
  /** A page's own button for the header bar, first among the actions on the right (the dashboard's AI Coach). */
  headerAction?: ReactNode;
}

interface NavItem {
  to: string;
  /** The editable text for the label (see `content/dashboard.ts`). */
  label: ContentKey;
  /** Used by the phone bar, where a fifth of the width cannot hold two words. */
  short?: ContentKey;
  icon: typeof Home;
}

const NAV: NavItem[] = [
  { to: '/user/dashboard', label: 'nav.item.dashboard', icon: Home },
  { to: '/user/exams', label: 'nav.item.exams', icon: ClipboardList },
  { to: '/user/performance', label: 'nav.item.performance', icon: LineChart },
  ...(SHOW_STUDY_PLAN
    ? ([{ to: '/user/study-plan', label: 'nav.item.studyplan', short: 'nav.item.studyplan.short', icon: CalendarCheck }] satisfies NavItem[])
    : []),
  { to: '/user/history', label: 'nav.item.history', icon: HistoryIcon },
  // Plans and billing. It is also in the profile menu; this puts it on the bar itself, one click away.
  { to: '/user/subscription', label: 'nav.item.plans', short: 'nav.item.plans.short', icon: Sparkles },
  // Progress is hidden. /user/progress still resolves and the page is untouched;
  // it is only off the bar.
  //
  // Mock Tests and Practice are hidden: both are now reached through Exams → group →
  // stage, where the mock/practice tabs sit under the exam they belong to. A flat
  // top-level entry showed every group's papers at once, which the dashboard and
  // performance screens no longer do.
  //
  // Bookmarks, Notes and Notifications are hidden too. Bookmarks and Notes have no
  // backend to save against (§4 of TNPSC_DASHBOARD_API.md), and the notification
  // surface goes with them. Every route still resolves, so restoring one is a line here.
];

/**
 * The ones that fit a phone; the rest live behind the drawer.
 *
 * A fifth of the width each, so five at most — the order of `NAV` decides which make it, and
 * Subscription, last, is the one that gives way if Study Plan is switched back on.
 */
const MOBILE_NAV = NAV.filter(n =>
  [
    '/user/dashboard',
    '/user/exams',
    '/user/study-plan',
    '/user/performance',
    '/user/history',
    '/user/subscription',
  ].includes(n.to),
).slice(0, 5);

/**
 * The orange surface of the header bar and the summary panels on the dashboard and performance
 * pages: the primary orange, darkened a shade from the buttons' (#ff6c24) so white text on it stays
 * readable, and darker again in dark mode so it does not glare. One definition, used everywhere.
 */
export const ORANGE_SURFACE = 'bg-[#dd4914] dark:bg-[#c93f0f]';

/**
 * The summary panels on the dashboard and performance pages: white cards with a deep, soft shadow and an
 * orange rule across the top, so they stand off the page without shouting.
 */
export const PANEL_SURFACE =
  'bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 border-t-4 border-t-brand-500 shadow-[0_10px_30px_-12px_rgba(15,23,42,0.25)] dark:shadow-black/40';

const PLAN_LABEL: Record<string, string> = {
  free: 'Free Plan',
  essential: 'Essential',
  standard: 'Standard',
  ultimate: 'Ultimate',
  premium: 'Premium',
};

/**
 * Whether the subscription plan is shown in the chrome — the tier under the
 * user's name, the upsell card in the drawer, and the Upgrade button.
 *
 * Turned off deliberately rather than deleted: the pages behind it still work
 * and are still reachable from the profile menu, so restoring the promotion is
 * a one-line change rather than a rebuild.
 */
const SHOW_PLAN_UI = false;

/**
 * The AI Coach button and its popup, for every page that does not bring its own. The exam is the one the aspirant last
 * chose on the dashboard (or registered for); the dashboard passes its own button, which follows its live filter.
 */
function HeaderAiCoach() {
  const { user } = useUserPortal();
  const { group } = useSavedView(user);
  const [open, setOpen] = useState(false);
  const stage = GROUP_STAGE[group];
  return (
    <>
      <AiCoachButton exam={group} stage={stage} onClick={() => setOpen(true)} />
      <AiCoachDialog exam={group} stage={stage} name={user?.name?.split(' ')[0]} open={open} onOpenChange={setOpen} />
    </>
  );
}

export function UserShell({ children, headerAction }: UserShellProps) {
  const support = useSupport();
  const t = useT();
  const { user, isAuthenticated, logout } = useUserPortal();
  useNtpcPrefs(user?.user_id); // keeps NTPC titles in the aspirant's chosen language
  const { theme, toggleMode } = useTheme();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const isDark = theme.mode === 'dark';

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  // Close the drawer whenever navigation happens.
  useEffect(() => setDrawerOpen(false), [pathname]);

  if (!isAuthenticated) return <Navigate to="/user/login" replace />;
  if (!user) return null;

  const planLabel = PLAN_LABEL[user.subscription_tier] ?? 'Free Plan';
  const isFree = SHOW_PLAN_UI && user.subscription_tier === 'free';
  const isActive = (to: string) => pathname === to || pathname.startsWith(to + '/');

  const brand = (
    <Link to="/user/dashboard" className="flex items-center gap-2.5 group">
      {/* On a light surface the mark stands alone; the tile is for dark mode, where its navy cap would vanish. */}
      <span className="flex-shrink-0 rounded-xl p-0.5 transition-transform group-hover:scale-105 dark:bg-white dark:p-1">
        <LogoMark className="h-9 w-auto dark:h-7" />
      </span>
      <div className="min-w-0">
        <p className="text-sm leading-tight whitespace-nowrap truncate">
          <Wordmark />
        </p>
        <p className="hidden xs:block text-[9px] font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-[0.14em] whitespace-nowrap truncate">
          {t('nav.brand.tagline')}
        </p>
      </div>
    </Link>
  );

  /** The same lockup as `brand`, inverted for the orange header. */
  const brandOnHeader = (
    <Link to="/user/dashboard" className="flex items-center gap-2.5 group">
      <LogoTile className="h-9 w-9 transition-transform group-hover:scale-105" />
      <div className="min-w-0 hidden sm:block">
        <p className="text-sm leading-tight whitespace-nowrap">
          <Wordmark onDark />
        </p>
        <p className="text-[9px] font-semibold text-white/85 uppercase tracking-[0.14em] whitespace-nowrap">
          {t('nav.brand.tagline')}
        </p>
      </div>
    </Link>
  );

  // "Sale is live" on the Plans link, on every page, while any plan's offer is on.
  const saleLive = useSaleLive();
  const saleOnLink = (to: string) => saleLive && to === '/user/subscription';
  const saleLabel = t('account.subscription.card.sale_tag');

  const navList = (
    <nav className="flex-1 px-3 space-y-0.5 overflow-y-auto scrollbar-thin">
      {NAV.map(({ to, label, icon: Icon }) => {
        const active = isActive(to);
        return (
          <Link
            key={to}
            to={to}
            className={cn(
              'relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors',
              active
                ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-brand-300'
                : 'text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800/60 hover:text-gray-900 dark:hover:text-gray-100',
            )}
          >
            {active && (
              <span className="absolute left-0 top-1/2 -translate-y-1/2 h-6 w-1 rounded-r-full bg-brand-600 dark:bg-blue-400" />
            )}
            <Icon className="w-[18px] h-[18px] flex-shrink-0" />
            <span className="truncate">{t(label)}</span>
            {saleOnLink(to) && (
              <span className="sale-chip ml-auto inline-flex flex-shrink-0 items-center gap-0.5 rounded-full bg-gradient-to-r from-red-500 to-orange-500 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-white">
                <Flame className="h-2.5 w-2.5" aria-hidden />
                {saleLabel}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );

  const planCard = isFree && (
    <div className="m-3 rounded-2xl bg-gradient-to-br from-blue-50 to-purple-50 dark:from-blue-950/60 dark:to-purple-950/50 border border-blue-100 dark:border-blue-900 p-4">
      <p className="text-sm font-bold text-gray-900 dark:text-gray-100">{t('nav.plan.free.title')}</p>
      <p className="text-[11px] text-gray-600 dark:text-gray-400 mt-0.5 leading-snug">
        {t('nav.plan.free.note')}
      </p>
      <Link
        to="/user/subscription"
        className="mt-3 flex items-center justify-center gap-1.5 w-full rounded-xl bg-gradient-to-r from-brand-600 to-brand-400 text-white text-xs font-semibold py-2 hover:from-brand-700 hover:to-brand-500 transition-all"
      >
        <Sparkles className="w-3.5 h-3.5" /> {t('nav.plan.upgradeNow')}
      </Link>
    </div>
  );

  /**
   * Horizontal navigation for the header bar.
   *
   * The approved design puts navigation in the header rather than a left rail, so
   * the report gets the full page width — which the wide subject and question
   * tables need. The drawer below still carries the same list on small screens.
   */
  const topNav = (
    <nav className="hidden lg:flex items-center gap-0.5 rounded-full bg-white/15 p-1 ring-1 ring-white/25 backdrop-blur-sm">
      {NAV.map(({ to, label, icon: Icon }) => {
        const active = isActive(to);
        return (
          <Link
            key={to}
            to={to}
            className={cn(
              'relative inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[13px] font-semibold transition-all whitespace-nowrap',
              active
                ? 'bg-white text-[#d8460f] shadow-md shadow-orange-900/20'
                : 'text-white hover:bg-white/20',
            )}
          >
            <Icon className="w-4 h-4 flex-shrink-0" />
            {t(label)}
            {/* In the link, after its name. White with black text on the orange bar; on the white active pill it turns the sale's red. */}
            {saleOnLink(to) && (
              <span
                title={saleLabel}
                className={cn(
                  'sale-chip inline-flex items-center gap-0.5 rounded-full px-1.5 py-[2px] text-[9px] font-extrabold uppercase leading-none tracking-wider',
                  active ? 'bg-gradient-to-r from-red-500 to-orange-500 text-white' : 'bg-white text-gray-900 shadow-sm',
                )}
              >
                <Flame className={cn('h-2.5 w-2.5', !active && 'text-red-500')} aria-hidden />
                <span className="xl:hidden">Sale</span>
                <span className="hidden xl:inline">{saleLabel}</span>
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div data-print-unlock className="h-[100dvh] flex flex-col overflow-hidden bg-white dark:bg-gray-950">
      {/* ── Drawer (mobile) ───────────────────────────────────────────────── */}
      {drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="absolute inset-0 bg-black/40" onClick={() => setDrawerOpen(false)} />
          <div className="relative w-[264px] bg-white dark:bg-gray-900 flex flex-col animate-slideInLeft">
            <div className="h-16 flex items-center justify-between px-4">
              {brand}
              <button onClick={() => setDrawerOpen(false)} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800">
                <X className="w-4 h-4" />
              </button>
            </div>
            {navList}
            {planCard}
          </div>
        </div>
      )}

      {/* ── Main column ───────────────────────────────────────────────────── */}
      <div data-print-unlock className="flex-1 min-w-0 flex flex-col h-full">
        {/* A warm orange gradient with a soft light from the top-left, a lifted edge below, and the navigation in a
            glass capsule — orange and lively rather than a flat dark block. */}
        <header data-no-print className="relative z-30 h-16 flex-shrink-0 bg-gradient-to-r from-[#f57a22] via-[#ec5d1a] to-[#d8460f] dark:from-[#b8420f] dark:via-[#a93a0c] dark:to-[#8f2f0a] shadow-[0_10px_28px_-12px_rgba(216,70,15,0.7)]">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(255,255,255,0.30),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(255,200,120,0.18),transparent_50%)]" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-white/30" />
          <div className="relative h-full px-3 sm:px-5 flex items-center gap-3">
            <button
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden p-2 -ml-1 rounded-full text-white bg-white/15 hover:bg-white/25"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex-shrink-0 min-w-0">{brandOnHeader}</div>

            <div className="ml-4 hidden lg:block">{topNav}</div>

            <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
              {headerAction ?? <HeaderAiCoach />}
              {isFree && (
                <Link
                  to="/user/subscription"
                  className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-white text-brand-700 text-xs font-semibold px-3.5 py-2 hover:bg-white/90 transition-all"
                >
                  <Sparkles className="w-3.5 h-3.5" /> {t('nav.plan.upgrade')}
                </Link>
              )}

              {/* Beside the theme toggle, off the main bar: a reward, not a place to study. Icon only until there is room. */}
              <Link
                to="/user/referral"
                title={t('nav.referral.label')}
                aria-label="Refer & Earn"
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full text-[13px] font-semibold ring-1 transition-all whitespace-nowrap p-2 xl:px-3.5 xl:py-1.5',
                  isActive('/user/referral')
                    ? 'bg-white text-[#d8460f] ring-white shadow-md shadow-orange-900/20'
                    : 'bg-white/15 text-white ring-white/25 hover:bg-white/25',
                )}
              >
                <Gift className="w-[18px] h-[18px] flex-shrink-0 xl:w-4 xl:h-4" />
                <span className="hidden xl:inline">{t('nav.referral.label')}</span>
              </Link>

              <button
                onClick={toggleMode}
                className="p-2 rounded-full text-white bg-white/15 ring-1 ring-white/25 hover:bg-white/25 transition-colors"
                aria-label="Toggle theme"
                title={isDark ? t('nav.theme.toLight') : t('nav.theme.toDark')}
              >
                {isDark ? <Moon className="w-[18px] h-[18px]" /> : <Sun className="w-[18px] h-[18px]" />}
              </button>

              {/* Profile */}
              <div className="relative" ref={menuRef}>
                <button
                  onClick={() => setMenuOpen(o => !o)}
                  className="flex items-center gap-2 pl-1 pr-1 sm:pr-3 py-1 rounded-full bg-white/15 ring-1 ring-white/25 hover:bg-white/25 transition-colors"
                >
                  <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center text-[#d8460f] text-sm font-extrabold shadow-sm">
                    {user.name[0].toUpperCase()}
                  </div>
                  <div className="hidden sm:block text-left leading-tight">
                    <p className="text-xs font-semibold text-white max-w-[110px] truncate">{user.name}</p>
                    {SHOW_PLAN_UI && <p className="text-[10px] text-white/85">{planLabel}</p>}
                  </div>
                </button>
                {menuOpen && (
                  <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border border-gray-100 dark:border-gray-800 overflow-hidden animate-scaleIn origin-top-right">
                    <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-800">
                      <p className="text-sm font-semibold">{user.name}</p>
                      <p className="text-xs text-gray-500 truncate">{user.email}</p>
                    </div>
                    {([
                      { to: '/user/profile', labelKey: 'nav.menu.profile', icon: User },
                      { to: '/user/subscription', labelKey: 'nav.menu.plans', icon: Sparkles },
                      { to: '/user/referral', labelKey: 'nav.menu.referral', icon: Gift },
      { to: '/user/billing', labelKey: 'nav.menu.billing', icon: Receipt },
                      { to: '/user/feedback', labelKey: 'nav.menu.feedback', icon: MessageSquareHeart },
                      { to: '/user/about', labelKey: 'nav.menu.about', icon: Info },
                    ] satisfies Array<{ to: string; labelKey: ContentKey; icon: typeof User }>).map(({ to, labelKey, icon: Icon }) => (
                      <Link
                        key={to}
                        to={to}
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2 px-4 py-2.5 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800/60"
                      >
                        <Icon className="w-4 h-4 text-gray-400" /> {t(labelKey)}
                      </Link>
                    ))}
                    {/* Support: where to reach a person, in the menu where Settings used to be. */}
                    <div className="border-t border-gray-100 dark:border-gray-800 px-4 py-2.5">
                      <p className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                        <Headset className="w-4 h-4 text-gray-400" /> {t('nav.menu.support')}
                      </p>
                      <a
                        href={`mailto:${support.email}`}
                        className="mt-1 block pl-6 text-xs text-blue-600 dark:text-blue-400 hover:underline break-all"
                      >
                        {support.email}
                      </a>
                      <a
                        href={`tel:${support.phoneLink}`}
                        className="mt-0.5 block pl-6 text-xs text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        {support.phone}
                      </a>
                    </div>
                    <button
                      onClick={() => {
                        logout();
                        setMenuOpen(false);
                        // Leave the portal before `logout` clears the user, or the guards would send us to /user/login.
                        navigate('/', { replace: true });
                      }}
                      className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 border-t border-gray-100 dark:border-gray-800"
                    >
                      <LogOut className="w-4 h-4" /> {t('nav.menu.logout')}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
          {/* On a phone the Plans link is down in the bottom bar, so the sale also shows here: a tag on the header's
              bottom edge at the top right, on every page (dashboard, exams, plans…), taking no room from the buttons. */}
          {saleLive && (
            <Link
              to="/user/subscription"
              className="sale-chip lg:hidden absolute right-3 top-full -mt-[14px] z-10 inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-[12px] font-extrabold uppercase leading-none tracking-wider text-[#ec5d1a] ring-1 ring-orange-200 shadow-md shadow-orange-900/25"
            >
              <Flame className="h-4 w-4" aria-hidden />
              {t('nav.sale.mobile')}
            </Link>
          )}
        </header>

        {/* The only scrolling element — html/body are locked in index.css. */}
        <div data-print-unlock className="flex-1 min-h-0 overflow-y-auto scrollbar-thin">
          <main className="min-w-0 px-3 sm:px-5 py-5 pb-24 lg:pb-6">{children}</main>

          <footer data-no-print className="hidden lg:flex items-center justify-between px-5 py-4 text-[11px] text-gray-400 dark:text-gray-600 border-t border-gray-100 dark:border-gray-800">
          <span>{t('nav.footer.copyright')}</span>
          <span className="flex items-center divide-x divide-gray-200 dark:divide-gray-800">
            <Link to="/terms" target="_blank" rel="noopener noreferrer" className="px-3 hover:text-gray-600 dark:hover:text-gray-400">{t('nav.footer.terms')}</Link>
            <Link to="/privacy" target="_blank" rel="noopener noreferrer" className="px-3 hover:text-gray-600 dark:hover:text-gray-400">{t('nav.footer.privacy')}</Link>
            <Link to="/refund" target="_blank" rel="noopener noreferrer" className="px-3 hover:text-gray-600 dark:hover:text-gray-400">{t('nav.footer.refund')}</Link>
            <a href={`mailto:${support.email}`} className="px-3 hover:text-gray-600 dark:hover:text-gray-400">{support.email}</a>
            <a href={`tel:${support.phoneLink}`} className="pl-3 hover:text-gray-600 dark:hover:text-gray-400">{support.phone}</a>
            </span>
          </footer>
        </div>
      </div>

      {/* ── Bottom bar (mobile) ───────────────────────────────────────────── */}
      <nav data-no-print className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-gray-900/95 backdrop-blur border-t border-gray-100 dark:border-gray-800 flex items-stretch px-1 py-1.5">
        {MOBILE_NAV.map(({ to, label, short, icon: Icon }) => {
          const active = isActive(to);
          return (
            <Link
              key={to}
              to={to}
              className={cn(
                'relative flex-1 flex flex-col items-center gap-0.5 py-1 rounded-lg transition-colors',
                active ? 'text-blue-600 dark:text-blue-400' : 'text-gray-400 dark:text-gray-500',
              )}
            >
              {/* On sale: a small pulsing dot on the icon's corner and the label in red — a tag here covered the icon. */}
              <span className="relative">
                <Icon className={cn('w-[18px] h-[18px] transition-transform', active && 'scale-110', saleOnLink(to) && 'text-red-500')} />
                {saleOnLink(to) && (
                  <span className="pointer-events-none absolute -right-1.5 -top-1 flex h-2.5 w-2.5" aria-label={saleLabel}>
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75 motion-reduce:animate-none" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ring-white dark:ring-gray-900" />
                  </span>
                )}
              </span>
              <span className={cn('text-[10px] leading-tight', active ? 'font-bold' : 'font-medium', saleOnLink(to) && 'font-bold text-red-500')}>
                {t(short ?? label)}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
