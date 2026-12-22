import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react"
import { animate, motion, useReducedMotion, type Variants } from "framer-motion"
import {
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  BusFront,
  CarFront,
  Check,
  ChevronDown,
  Clock3,
  Compass,
  Footprints,
  Home,
  Info,
  Leaf,
  LoaderCircle,
  LocateFixed,
  Map,
  MapPin,
  Menu,
  MessageCircle,
  Mic,
  Minus,
  Moon,
  Navigation,
  Plus,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Sun,
  TrainFront,
  TramFront,
  Wallet,
  WifiOff,
  X,
} from "lucide-react"
import {
  burdenLevel,
  burdenPosition,
  modes,
  money,
  type Leg,
  type ModeKey,
  type RouteOption,
} from "./data"
import { useI18n } from "./i18n"
import { useAppStore } from "./store"
import { NammaMap } from "./components/NammaMap"

const icons = {
  home: Home,
  route: Navigation,
  pin: MapPin,
  chart: BarChart3,
  journey: Compass,
  chat: MessageCircle,
  menu: Menu,
  close: X,
  arrow: ArrowRight,
  external: ArrowUpRight,
  bus: BusFront,
  metro: TramFront,
  train: TrainFront,
  auto: CarFront,
  info: Info,
  swap: ArrowLeftRight,
  clock: Clock3,
  wallet: Wallet,
  walk: Footprints,
  map: Map,
  sliders: SlidersHorizontal,
  chevron: ChevronDown,
  check: Check,
  plus: Plus,
  minus: Minus,
  gps: LocateFixed,
  reset: RotateCcw,
  mic: Mic,
  send: Send,
  offline: WifiOff,
  leaf: Leaf,
  moon: Moon,
  sun: Sun,
}
export type IconName = keyof typeof icons
interface IconProps {
  name: IconName
  size?: number
}
export function Icon({ name, size = 20 }: IconProps) {
  const Component = icons[name] ?? icons.info
  return Component ? <Component size={size} strokeWidth={1.5} aria-hidden="true" /> : null
}
export const stagger: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.06 } },
}
export function useEntry(order = 0, floating = false): Variants {
  const reduced = useReducedMotion()
  return {
    hidden: { opacity: 0, y: reduced ? 0 : -14 },
    show: {
      opacity: 1,
      y: floating && !reduced ? [0, -4, 0] : 0,
      transition: {
        duration: reduced ? 0 : 0.35,
        delay: reduced ? 0 : order * 0.06,
        ease: "easeOut",
        ...(floating && !reduced
          ? {
            y: {
              duration: 7 + order * 0.5,
              repeat: Infinity,
              ease: "easeInOut",
            },
          }
          : {}),
      },
    },
  }
}
interface CardProps {
  children: ReactNode
  className?: string
  tone?: string
  hover?: boolean
  order?: number
}
export function Card({
  children,
  className = "",
  tone = "",
  hover = true,
  order = 0,
}: CardProps) {
  const reduced = useReducedMotion(),
    variants = useEntry(order, className.includes("stat-tile"))
  return (
    <motion.section
      variants={variants}
      initial="hidden"
      animate="show"
      className={`card ${tone} ${className}`}
      whileHover={
        hover && !reduced
          ? {
            y: -5,
            rotate: -0.45,
            boxShadow:
              "0 5px 0 rgba(20,32,43,.14),0 18px 32px rgba(20,32,43,.16)",
          }
          : undefined
      }
    >
      {children}
    </motion.section>
  )
}
interface ButtonProps {
  children: ReactNode
  onClick?: () => void
  kind?: "primary" | "secondary" | "ghost"
  className?: string
  icon?: IconName
  loading?: boolean
  disabled?: boolean
  type?: "button" | "submit"
}
export function Button({
  children,
  onClick,
  kind = "primary",
  className = "",
  icon,
  loading = false,
  disabled = false,
  type = "button",
}: ButtonProps) {
  const reduced = useReducedMotion()
  return (
    <motion.button
      type={type}
      className={`button ${kind} ${className}`}
      onClick={onClick}
      disabled={disabled || loading}
      whileTap={reduced ? undefined : { scale: 0.98 }}
    >
      {loading ? (
        <motion.span
          animate={reduced ? {} : { rotate: 360 }}
          transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
        >
          <LoaderCircle size={18} />
        </motion.span>
      ) : (
        icon && <Icon name={icon} size={18} />
      )}
      <span>{children}</span>
    </motion.button>
  )
}
export function EstimateBadge() {
  const { t } = useI18n(),
    tooltipId = useId(),
    reduced = useReducedMotion(),
    [hover, setHover] = useState(false)
  return (
    <span
      className="estimate"
      tabIndex={0}
      aria-describedby={tooltipId}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocus={() => setHover(true)}
      onBlur={() => setHover(false)}
    >
      <Icon name="info" size={12} />
      {t("estimates")}
      <motion.span
        role="tooltip"
        id={tooltipId}
        className="estimate-tooltip"
        animate={{ y: hover && !reduced ? [0, -4, 0] : 0 }}
        transition={
          hover && !reduced
            ? { duration: 6, repeat: Infinity, ease: "easeInOut" }
            : { duration: 0 }
        }
      >
        {t("estimateTip")}
      </motion.span>
    </span>
  )
}
export function Tag({
  children,
  tone = "neutral",
  signal = false,
  tactile = false,
}: TagProps) {
  const reduced = useReducedMotion()
  return (
    <motion.span
      className={`tag ${tone}${signal ? " signal" : ""}${tactile ? " tactile" : ""
        }`}
      whileHover={reduced ? undefined : { rotate: [0, -2, 1, 0] }}
      transition={{ duration: 0.65, ease: "easeInOut" }}
    >
      {signal && (
        <motion.i
          key={tone}
          className="signal-lamp"
          aria-hidden="true"
          animate={reduced ? {} : { opacity: [0.6, 1], scale: [0.8, 1.15, 1] }}
          transition={{ duration: 0.55 }}
        />
      )}
      {children}
    </motion.span>
  )
}
export function AnimatedNumber({
  value,
  decimals = 0,
  currency = false,
}: AnimatedNumberProps) {
  const safeVal = typeof value === "number" && !isNaN(value) ? value : Number(value) || 0
  const [display, setDisplay] = useState(safeVal),
    previous = useRef(0),
    reduced = useReducedMotion()
  useEffect(() => {
    if (reduced) {
      setDisplay(safeVal)
      previous.current = safeVal
      return
    }
    const controls = animate(previous.current, safeVal, {
      duration: 0.7,
      ease: "easeOut",
      onUpdate: setDisplay,
    })
    previous.current = safeVal
    return () => controls.stop()
  }, [safeVal, reduced])
  const num = typeof display === "number" && !isNaN(display) ? display : 0
  return (
    <span aria-label={`${currency ? "₹" : ""}${safeVal}`}>
      {currency ? "₹" : ""}
      {num.toLocaleString("en-IN", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })}
    </span>
  )
}
export function ModeIcon({ mode, size = 18 }: ModeIconProps) {
  const m = modes[mode] ?? { color: "#0B5D5E", icon: "bus" }
  return (
    <span
      className="mode-symbol"
      data-mode={mode}
      style={{ "--mode": m.color } as CSSProperties}
    >
      <Icon name={m.icon as any} size={size} />
      <i style={{ backgroundColor: m.color }} />
    </span>
  )
}
export function ModeChip({ mode, fare, tooltip = false }: ModeChipProps) {
  const { t } = useI18n()
  const m = modes[mode] ?? { color: "#0B5D5E" }
  return (
    <span
      className="mode-chip"
      data-mode={mode}
      style={{ "--mode": m.color } as CSSProperties}
      tabIndex={tooltip ? 0 : undefined}
    >
      <ModeIcon mode={mode} />
      <span>{t(mode)}</span>
      {fare !== undefined && <b>{money(fare)}</b>}
      {tooltip && (
        <span className="mode-tooltip" role="tooltip">
          {t(`${mode}Use` as "ordinaryUse")}
        </span>
      )}
    </span>
  )
}
export function RouteLine({ legs, small = false }: RouteLineProps) {
  const { t } = useI18n()
  const safeLegs = Array.isArray(legs) ? legs : []
  return (
    <div className={`route-line ${small ? "small" : ""}`}>
      {safeLegs.map((l, i) => {
        const m = modes[l.mode] ?? { color: "#0B5D5E" }
        return (
          <div
            className="route-leg"
            key={i}
            style={{ "--mode": m.color } as CSSProperties}
          >
            <div className="leg-label">
              <ModeIcon mode={l.mode} size={16} />
              <span>{t(l.mode as any)}</span>
              <b>{money(l.fare)}</b>
            </div>
            <div className="leg-segment">
              <i />
              {i === safeLegs.length - 1 && <i className="last" />}
            </div>
          </div>
        )
      })}
    </div>
  )
}
export function BurdenLegend() {
  const { t } = useI18n()
  return (
    <div className="burden-legend">
      {(["green", "yellow", "orange", "red"] as const).map((c, i) => (
        <span key={c}>
          <i className={`burden-dot ${c}`} />
          {t((["low", "moderate", "elevated", "high"] as const)[i])}
        </span>
      ))}
    </div>
  )
}
export function BurdenScale({ value }: { value: number }) {
  const reduced = useReducedMotion()
  return (
    <>
      <div className="burden-scale">
        {["green", "yellow", "orange", "red"].map((c) => (
          <span className={c} key={c} />
        ))}
        <motion.div
          className="burden-marker"
          animate={{ left: `${burdenPosition(value)}%` }}
          transition={{ duration: reduced ? 0.1 : 0.45 }}
        >
          <b>{value}%</b>
          <i />
        </motion.div>
      </div>
      <BurdenLegend />
    </>
  )
}
export function BurdenCard({ value, text }: BurdenCardProps) {
  const { t } = useI18n()
  return (
    <Card className="burden-card">
      <div className="section-heading">
        <div>
          <span className="eyebrow">{t("burdenTitle")}</span>
          <h2>{t("burdenSentence", { n: value })}</h2>
        </div>
        <EstimateBadge />
      </div>
      <p className="muted">{text}</p>
      <BurdenScale value={value} />
    </Card>
  )
}
interface RouteCardProps {
  option: RouteOption
  selected?: boolean
  onSelect: () => void
  budget?: number
  trips?: number
  showMonthly?: boolean
}
export function RouteCard({
  option,
  selected = false,
  onSelect,
  budget = 50,
  trips = 44,
  showMonthly = true,
}: RouteCardProps) {
  const { t } = useI18n(),
    reduced = useReducedMotion(),
    variants = useEntry()
  return (
    <motion.article
      layout
      variants={variants}
      className={`card route-card ${selected ? "selected" : ""}`}
      data-option={option.id}
      onClick={onSelect}
      whileHover={
        reduced
          ? undefined
          : {
            y: -5,
            rotate: -0.45,
            boxShadow:
              "0 5px 0 rgba(20,32,43,.14),0 18px 32px rgba(20,32,43,.16)",
          }
      }
      whileTap={reduced ? undefined : { scale: 0.995 }}
    >
      <div className="route-card-head">
        <label className="option-title">
          <input
            className="sr-only"
            type="radio"
            name="route-choice"
            checked={selected}
            onChange={onSelect}
            aria-describedby={`route-summary-${option.id}`}
          />
          <i
            className={`radio ${selected ? "checked" : ""}`}
            aria-hidden="true"
          />
          <span className="option-plate">{t("option", { n: option.id })}</span>
        </label>
        {option.badge && (
          <Tag tone={option.badge === "Cheapest" ? "peach" : "sky"}>
            {t(option.badge === "Cheapest" ? "cheapest" : "fastest")}
          </Tag>
        )}
        {(option as any).women_free && (
          <Tag tone="sage">{t("vidiyalBadge")}</Tag>
        )}
        <span className="route-direction">
          <Icon name="external" size={16} />
        </span>
      </div>
      <RouteLine legs={option?.legs ?? []} />
      <span className="fare-equation">
        {(option?.legs ?? []).map((l) => money(l?.fare ?? 0)).join(" + ")} ={" "}
        {money(option?.fare ?? 0)}
      </span>
      <div className="route-metrics" id={`route-summary-${option.id}`}>
        <div>
          <span>{t("totalFare")}</span>
          <strong>
            <AnimatedNumber value={option.fare} currency />
          </strong>
        </div>
        <div>
          <span>{t("typicalTime")}</span>
          <strong>
            <AnimatedNumber value={option.time} />
            <small>{t("minutes")}</small>
          </strong>
        </div>
        <div>
          <span>{t("transfers")}</span>
          <strong>{option.transfers}</strong>
        </div>
      </div>
      <div className="route-card-footer">
        {showMonthly && (
          <div className="monthly-cost">
            <b>{money(option.fare * trips)}</b>
            <span>
              {t("perMonth")} · {t("tripCount", { n: trips })}
            </span>
          </div>
        )}
        <Tag signal tone={option.fare <= budget ? "green" : "red"}>
          {t(option.fare <= budget ? "within" : "over")}
        </Tag>
        <Button kind={selected ? "primary" : "secondary"} onClick={onSelect}>
          {selected ? (
            <>
              <Icon name="check" size={15} />
              {t("selected")}
            </>
          ) : (
            t("select")
          )}
        </Button>
      </div>
      <EstimateBadge />
    </motion.article>
  )
}
export function PageHeader({
  label,
  title,
  subtitle,
  children,
}: PageHeaderProps) {
  const reduced = useReducedMotion()
  return (
    <div className="page-header">
      <div>
        <span className="eyebrow">{label}</span>
        <motion.h1
          key={title}
          initial={reduced ? false : { rotateX: -65, opacity: 0 }}
          animate={{ rotateX: 0, opacity: 1 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
        >
          {title}
        </motion.h1>
        <p>{subtitle}</p>
      </div>
      {children}
    </div>
  )
}
export function Timeline({ option, from, to }: TimelineProps) {
  const { t, place } = useI18n(),
    reduced = useReducedMotion()
  const safeLegs = Array.isArray(option?.legs) ? option.legs : []
  const steps = [
    {
      title: place(from),
      detail: t("walkMinutes", { n: 4 }),
      icon: "walk" as IconName,
    },
    ...safeLegs.map((l, i) => ({
      title: t(i ? "transfer" : "board", { mode: t(l.mode as any) }),
      detail: `${money(l.fare)} · ${t("scheduled")} · ${t("waitMinutes", { n: i ? 6 : 5 })}`,
      mode: l.mode,
      icon: (modes[l.mode]?.icon ?? "bus") as IconName,
    })),
    {
      title: t("alight", { place: place(to) }),
      detail: t("walkMinutes", { n: 5 }),
      icon: "walk" as IconName,
    },
    {
      title: place(to),
      detail: t("destinationSummary", {
        cost: money(option?.fare ?? 0),
        n: option?.time ?? 0,
      }),
      icon: "pin" as IconName,
    },
  ]
  return (
    <Card className="timeline">
      <div className="section-heading">
        <div>
          <span className="eyebrow">{t("selectedRoute")}</span>
          <h2>{t("timeline")}</h2>
        </div>
        <Icon name="route" size={22} />
      </div>
      <motion.p
        className="timeline-route"
        key={`${from}-${to}-${option?.id ?? 1}`}
        initial={reduced ? false : { rotateX: -75 }}
        animate={{ rotateX: 0 }}
        transition={{ duration: 0.4 }}
      >
        <span className="corridor-plate" aria-hidden="true">
          {String(option?.id ?? 1).padStart(2, "0")}
        </span>
        {place(from)}
        <Icon name="arrow" size={15} />
        {place(to)}
      </motion.p>
      <motion.div
        className="timeline-diagram"
        initial="hidden"
        animate="show"
        variants={{
          show: { transition: { staggerChildren: reduced ? 0 : 0.08 } },
        }}
      >
        {steps.map((step, i) => {
          const legIdx = Math.max(0, Math.min(i - 1, safeLegs.length - 1))
          const targetLeg = safeLegs[legIdx]
          const modeColor = (targetLeg && modes[targetLeg.mode]?.color) || "#0B5D5E"
          return (
            <motion.div
              key={i}
              variants={{
                hidden: { opacity: 0, y: reduced ? 0 : 8 },
                show: { opacity: 1, y: 0 },
              }}
              className={`timeline-step ${i === steps.length - 1 ? "last" : ""}${i > 1 && i <= safeLegs.length ? " interchange" : ""
                }`}
              style={{ "--line-mode": modeColor } as CSSProperties}
            >
              <i className="station-dot" />
              <span className="timeline-icon">
                <Icon name={step.icon} size={17} />
              </span>
              <div>
                <strong>{step.title}</strong>
                <p>{step.detail}</p>
              </div>
            </motion.div>
          )
        })}
        <motion.span
          className="timeline-train"
          aria-hidden="true"
          initial={false}
          animate={{ top: reduced ? "2%" : ["2%", "25%", "49%", "73%", "96%"] }}
          transition={{
            duration: 12,
            repeat: Infinity,
            repeatType: "reverse",
            ease: "easeInOut",
          }}
        >
          <Icon name="train" size={12} />
        </motion.span>
      </motion.div>
      <EstimateBadge />
    </Card>
  )
}
export function MapCard({
  option = undefined,
  location = "Guindy",
  nearby = false,
  nearbyStops = [],
  highlightedPin = null,
  onPin,
}: MapCardProps) {
  const { t } = useI18n()
  const highlighted = useAppStore((s) => s.mapHighlight)
  const plan = useAppStore((s) => s.plan)

  const coordsMap: Record<string, [number, number]> = {
    Chromepet: [80.1406, 12.9516],
    "Tidel Park": [80.2512, 12.9883],
    Tambaram: [80.1170, 12.9250],
    Guindy: [80.2108, 13.0092],
    "T. Nagar": [80.2328, 13.0418],
    Avadi: [80.1023, 13.1197],
    Central: [80.2755, 13.0827],
    Ramapuram: [80.1782, 13.0315],
  }
  const fromCoords = plan.fromCoords ?? coordsMap[plan.from] ?? [80.1406, 12.9516]
  const toCoords = plan.toCoords ?? coordsMap[plan.to] ?? [80.2512, 12.9883]
  const locCoords = coordsMap[location] ?? [80.2108, 13.0092]

  return (
    <Card order={1} className={`map-card ${highlighted ? "highlighted" : ""}`}>
      <div className="section-heading">
        <div>
          <h2>{t("map")}</h2>
          <p>{t("sampleGeography")}</p>
        </div>
        <Icon name="map" size={21} />
      </div>
      <div className="map-canvas">
        <NammaMap
          mode={nearby ? "journey" : "plan"}
          route={option}
          fromCoords={fromCoords}
          toCoords={toCoords}
          fromLabel={plan.from}
          toLabel={plan.to}
          currentLocationCoords={locCoords}
          currentLocationLabel={location}
          highlightedPin={highlightedPin}
          nearbyStops={nearbyStops}
          className="h-full w-full min-h-[340px]"
        />
      </div>
      <EstimateBadge />
    </Card>
  )
}
export function Skeleton({ cards = 2 }: { cards?: number }) {
  const reduced = useReducedMotion()
  return (
    <div className="skeleton-list" aria-busy="true">
      {Array.from({ length: cards }, (_, i) => (
        <div className="card skeleton-card" key={i}>
          {[70, 92, 55].map((w, j) => (
            <div className="skeleton-bar" style={{ width: `${w}%` }} key={j}>
              {!reduced && (
                <motion.i
                  animate={{ x: ["-100%", "400%"] }}
                  transition={{
                    duration: 1.4,
                    repeat: Infinity,
                    ease: "linear",
                  }}
                />
              )}
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}
export function EmptyState({
  title,
  text,
  children,
  error = false,
}: EmptyStateProps) {
  return (
    <Card className={`empty-state ${error ? "error" : ""}`}>
      <span className="empty-icon">
        <Icon name={error ? "info" : "route"} size={28} />
      </span>
      <h2>{title}</h2>
      <p>{text}</p>
      {children}
    </Card>
  )
}
export function Field({ label, children, helper }: FieldProps) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {helper && <small>{helper}</small>}
    </label>
  )
}
const dialogStack: HTMLElement[] = []
let pageOverflow = ""

export function useDialog(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLElement>(null),
    close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const dialog = ref.current
    if (!open || !dialog) return
    const previous = document.activeElement as HTMLElement | null
    if (!dialogStack.length) {
      pageOverflow = document.body.style.overflow
      document.body.style.overflow = "hidden"
    }
    dialogStack.push(dialog)
    const isTop = () => dialogStack[dialogStack.length - 1] === dialog
    const first = () => {
      if (isTop() && !dialog.contains(document.activeElement))
        dialog
          .querySelector<HTMLElement>(
            'button:not(:disabled),input:not(:disabled),select:not(:disabled),[tabindex="0"]:not(:disabled)',
          )
          ?.focus()
    }
    const timer = window.setTimeout(first, 80)
    const key = (e: KeyboardEvent) => {
      if (!isTop()) return
      if (e.key === "Escape") close.current()
      if (e.key === "Tab") {
        const nodes = dialog.querySelectorAll<HTMLElement>(
          'button:not(:disabled),input:not(:disabled),select:not(:disabled),[tabindex="0"]:not(:disabled)',
        )
        if (!nodes.length) return
        const first = nodes[0],
          last = nodes[nodes.length - 1]
        if (!dialog.contains(document.activeElement)) {
          e.preventDefault()
            ; (e.shiftKey ? last : first).focus()
        } else if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener("keydown", key)
    document.addEventListener("focusin", first)
    return () => {
      clearTimeout(timer)
      const index = dialogStack.indexOf(dialog)
      if (index !== -1) dialogStack.splice(index, 1)
      if (!dialogStack.length) document.body.style.overflow = pageOverflow
      document.removeEventListener("keydown", key)
      document.removeEventListener("focusin", first)
      const parent = dialogStack[dialogStack.length - 1]
      if (previous?.isConnected && (!parent || parent.contains(previous)))
        previous.focus()
    }
  }, [open])
  return ref
}

interface TagProps {
  children: ReactNode
  tone?: string
  signal?: boolean
  tactile?: boolean
}

interface AnimatedNumberProps {
  value: number
  decimals?: number
  currency?: boolean
}

interface ModeIconProps {
  mode: ModeKey
  size?: number
}

interface ModeChipProps {
  mode: ModeKey
  fare?: number
  tooltip?: boolean
}

interface RouteLineProps {
  legs: Leg[]
  small?: boolean
}

interface BurdenCardProps {
  value: number
  text: string
}

interface PageHeaderProps {
  label: string
  title: string
  subtitle: string
  children?: ReactNode
}

interface TimelineProps {
  option: RouteOption
  from: string
  to: string
}

interface MapCardProps {
  option?: RouteOption
  location?: string
  nearby?: boolean
  nearbyStops?: any[]
  highlightedPin?: number | null
  onPin?: (id: number) => void
}

interface EmptyStateProps {
  title: string
  text: string
  children?: ReactNode
  error?: boolean
}

interface FieldProps {
  label: string
  children: ReactNode
  helper?: string
}
