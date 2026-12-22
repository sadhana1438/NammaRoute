import { useEffect, useLayoutEffect, useState, lazy, Suspense } from "react"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { Link, NavLink, Outlet, useLocation } from "react-router"
import { useI18n, type TranslationKey } from "../i18n"
import { useAppStore } from "../store"
import { Icon, stagger, type IconName } from "../ui"
const Assistant = lazy(() => import("../Assistant"))
const nav: ViewProps1[] = [
  { path: "/", key: "home", icon: "home" },
  { path: "/plan", key: "plan", icon: "route" },
  { path: "/journey", key: "journey", icon: "journey" },
  { path: "/planner", key: "planner", icon: "chart" },
]
function Navigation({ mobile = false }: { mobile?: boolean }) {
  const { t } = useI18n(),
    reduced = useReducedMotion()
  return (
    <nav
      className={mobile ? "bottom-tabs" : "desktop-nav"}
      aria-label={t("openMenu")}
    >
      {nav.map((n) => (
        <NavLink key={n.path} to={n.path} end={n.path === "/"}>
          {({ isActive }) => (
            <>
              {isActive && (
                <motion.span
                  className="nav-active"
                  layoutId={mobile ? "mobile-nav-pill" : "desktop-nav-pill"}
                  transition={
                    reduced
                      ? { duration: 0.12 }
                      : { type: "spring", stiffness: 380, damping: 32 }
                  }
                />
              )}
              {mobile && <Icon name={n.icon} size={20} />}
              <span>{t(n.key)}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  )
}
export default function Layout() {
  const { t, language } = useI18n(),
    pathname = useLocation().pathname,
    s = useAppStore(),
    [menu, setMenu] = useState(false),
    reduced = useReducedMotion()
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = s.theme
  }, [s.theme])
  useEffect(() => {
    setMenu(false)
    window.scrollTo({ top: 0, behavior: "instant" })
    document.documentElement.lang = language
  }, [pathname, language])
  useEffect(() => {
    document.documentElement.lang = language
    document.title = `NammaRoute · ${t("tagline")}`
  }, [language, t])
  useEffect(() => {
    if (!s.toast) return
    const timer = setTimeout(s.dismissToast, 3500)
    return () => clearTimeout(timer)
  }, [s.toast, s.dismissToast])
  useEffect(() => {
    if (!s.mapHighlight) return
    const timer = setTimeout(() => s.setMapHighlight(false), 4000)
    return () => clearTimeout(timer)
  }, [s.mapHighlight, s.setMapHighlight])
  return (
    <div
      className={`app ${language === "ta" ? "tamil" : ""} ${
        pathname === "/plan" && s.selectedRoute ? "has-mobile-summary" : ""
      } ${pathname === "/planner" ? "is-planner" : ""}`}
    >
      <motion.header
        className="floating-topbar"
        initial={false}
        animate={{ x: "-50%", y: reduced ? 0 : [0, -4, 0] }}
        transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
      >
        <Link className="brand" to="/" aria-label="NammaRoute">
          <span className="brand-icon">
            <Icon name="route" size={24} />
            <i />
          </span>
          <strong>
            Namma<span>Route</span>
          </strong>
        </Link>
        <Navigation />
        <div className="topbar-right">
          <motion.button
            type="button"
            className="icon-button theme-toggle"
            aria-label={t(
              s.theme === "light" ? "useDarkTheme" : "useLightTheme",
            )}
            title={t(s.theme === "light" ? "useDarkTheme" : "useLightTheme")}
            aria-pressed={s.theme === "dark"}
            onClick={() => s.setTheme(s.theme === "light" ? "dark" : "light")}
            whileTap={reduced ? undefined : { scale: 0.94 }}
          >
            <Icon name={s.theme === "light" ? "moon" : "sun"} size={18} />
          </motion.button>
          <button
            className="language-toggle"
            aria-label={t("switchLanguage")}
            onClick={() => s.setLanguage(language === "en" ? "ta" : "en")}
          >
            <span className={language === "en" ? "chosen" : ""}>English</span>
            <i />
            <span className={language === "ta" ? "chosen" : ""}>தமிழ்</span>
          </button>
          <button
            className="menu-button"
            aria-label={t("openMenu")}
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            <Icon name={menu ? "close" : "menu"} size={21} />
          </button>
        </div>
      </motion.header>
      <AnimatePresence>
        {menu && (
          <motion.div
            className="navigation-menu"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
          >
            {nav.map((n) => (
              <Link key={n.path} to={n.path} onClick={() => setMenu(false)}>
                <Icon name={n.icon} size={18} />
                {t(n.key)}
              </Link>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
      <motion.div
        className="page-content"
        key={pathname}
        variants={stagger}
        initial="hidden"
        animate="show"
      >
        <Outlet />
      </motion.div>
      <footer className="site-footer page-width">
        <div className="footer-top">
          <Link className="brand small" to="/">
            <Icon name="route" size={18} />
            <strong>NammaRoute</strong>
          </Link>
          <span>{t("footerNote")}</span>
          <span>{t("sampleOnly")}</span>
        </div>
        <p>
          <Icon name="info" size={14} />
          {t("disclaimer")}
        </p>
        <span className="footer-note">{t("madeFor")}</span>
      </footer>
      <Navigation mobile />
      <motion.button
        className="chat-fab"
        aria-label={t("assistantOpen")}
        onClick={() => s.setChatOpen(true)}
        animate={{ y: reduced ? 0 : [0, -4, 0] }}
        transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
        whileHover={reduced ? undefined : { scale: 1.06 }}
        whileTap={reduced ? undefined : { scale: 0.98 }}
      >
        <span className="chat-route-number" aria-hidden="true">
          {String(s.selectedRoute ?? s.appliedRoute).padStart(2, "0")}
        </span>
        <Icon name="chat" size={25} />
        <i />
      </motion.button>
      <AnimatePresence>
        {s.toast && (
          <motion.div
            role="status"
            className="toast"
            key={s.toast}
            initial={{ opacity: 0, y: reduced ? 0 : 18, x: "-50%" }}
            animate={{ opacity: 1, y: 0, x: "-50%" }}
            exit={{ opacity: 0, y: 8, x: "-50%" }}
          >
            <span>
              <Icon name="check" size={17} />
            </span>
            {t(s.toast)}
            <button
              className="icon-button"
              aria-label={t("close")}
              onClick={s.dismissToast}
            >
              <Icon name="close" size={15} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {s.chatOpen && (
          <Suspense fallback={<div className="chat-lazy-fallback" />}>
            <Assistant />
          </Suspense>
        )}
      </AnimatePresence>
    </div>
  )
}

interface ViewProps1 {
  path: string
  key: TranslationKey
  icon: IconName
}
