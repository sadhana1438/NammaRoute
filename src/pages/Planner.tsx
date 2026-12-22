import { useMemo, useState, useEffect } from "react"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { useSearchParams } from "react-router"
import {
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts"
import {
  adjustedWard,
  burdenLevel,
  defaultPolicy,
  factorKeys,
  mapWards,
  modeKeys,
  modes,
  money,
  reasonKeys,
  simulatePolicy,
  wards,
  type ModeKey,
  type Policy,
  type Ward,
} from "../data"
import { api } from "../api"
import { useI18n, type TranslationKey } from "../i18n"
import { useAppStore } from "../store"
import { NammaMap } from "../components/NammaMap"
import {
  AnimatedNumber,
  BurdenLegend,
  BurdenScale,
  Button,
  Card,
  EmptyState,
  EstimateBadge,
  Icon,
  ModeIcon,
  PageHeader,
  Skeleton,
  stagger,
  Tag,
  useDialog,
} from "../ui"

const burdenColors = {
  green: "#2E9E5B",
  yellow: "#F2C94C",
  orange: "#F2994A",
  red: "#D64545",
}
function useSmallScreen() {
  const [small, setSmall] = useState(
    () => window.matchMedia("(max-width:600px)").matches,
  )
  useEffect(() => {
    const media = window.matchMedia("(max-width:600px)"),
      change = () => setSmall(media.matches)
    media.addEventListener("change", change)
    return () => media.removeEventListener("change", change)
  }, [])
  return small
}
interface WardMapProps {
  reduction?: number
  filtering?: boolean
  wardsList?: Ward[]
  beforeAfterMode?: "before" | "after"
  simulatedBurdens?: Record<number, number>
}
export function WardMap({
  reduction = 0,
  filtering = false,
  wardsList = [],
  beforeAfterMode = "before",
  simulatedBurdens,
}: WardMapProps) {
  const { t } = useI18n()
  const [geoJson, setGeoJson] = useState<any>(null)

  useEffect(() => {
    api.getMapZonesGeoJson()
      .then((data) => setGeoJson(data))
      .catch(() => {})
  }, [])

  return (
    <div className="ward-map">
      <div className="ward-map-heading">
        <span className="eyebrow">{t("mapLabel")}</span>
        <small>{t("notBoundaries")}</small>
      </div>
      <div className="ward-map-viewport">
        <NammaMap
          mode="planner"
          zonesGeoJson={geoJson}
          wardsList={wardsList}
          beforeAfterMode={beforeAfterMode}
          simulatedBurdens={simulatedBurdens}
          className="h-[430px] w-full overflow-hidden"
        />
      </div>
    </div>
  )
}
function Filters() {
  const { t, place } = useI18n(),
    s = useAppStore(),
    [open, setOpen] = useState(false),
    reduced = useReducedMotion()
  return (
    <motion.div
      className="floating-filters"
      animate={{ y: reduced ? 0 : [0, -4, 0] }}
      transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
    >
      <label>
        <span>{t("ward")}</span>
        <div className="filter-input">
          <Icon name="pin" size={15} />
          <input
            aria-label={t("wardSearch")}
            list="ward-options"
            placeholder={t("allWards")}
            value={s.wardFilter}
            onChange={(e) => {
              s.setFilters({ wardFilter: e.target.value })
              const ward = wards.find(
                (w) =>
                  String(w.id) === e.target.value ||
                  place(w.name) === e.target.value,
              )
              if (ward) s.setWard(ward.id)
            }}
          />
        </div>
        <datalist id="ward-options">
          {wards.map((w) => (
            <option key={w.id} value={w.id}>
              {place(w.name)}
            </option>
          ))}
        </datalist>
      </label>
      <label>
        <span>{t("incomeGroup")}</span>
        <select
          aria-label={t("incomeGroup")}
          value={s.incomeFilter}
          onChange={(e) => s.setFilters({ incomeFilter: e.target.value })}
        >
          {[
            ["All", "all"],
            ["Low", "lowIncome"],
            ["Lower-middle", "lowerMiddle"],
            ["Middle", "middle"],
          ].map(([v, key]) => (
            <option value={v} key={v}>
              {t(key as TranslationKey)}
            </option>
          ))}
        </select>
      </label>
      <div className="mode-filter">
        <span>{t("modes")}</span>
        <button
          className="mode-filter-trigger"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <span className="mode-dots">
            {s.modeFilter.map((m) => (
              <i style={{ background: modes[m].color }} key={m} />
            ))}
          </span>
          {t("modeCount", { n: s.modeFilter.length })}
          <Icon name="chevron" size={14} />
        </button>
        <AnimatePresence>
          {open && (
            <motion.div
              className="mode-popover"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
            >
              {modeKeys.map((m) => (
                <label key={m}>
                  <input
                    type="checkbox"
                    checked={s.modeFilter.includes(m)}
                    onChange={() =>
                      s.setFilters({
                        modeFilter: s.modeFilter.includes(m)
                          ? s.modeFilter.filter((x) => x !== m)
                          : [...s.modeFilter, m],
                      })
                    }
                  />
                  <ModeIcon mode={m} size={17} />
                  {t(m)}
                </label>
              ))}
              <button className="popover-close" onClick={() => setOpen(false)}>
                {t("close")}
                <Icon name="close" size={14} />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <button
        className="filter-reset"
        onClick={() => {
          s.setFilters({
            wardFilter: "",
            incomeFilter: "All",
            modeFilter: modeKeys,
          })
          setOpen(false)
          s.notify("resetDone")
        }}
      >
        <Icon name="reset" size={15} />
        {t("reset")}
      </button>
    </motion.div>
  )
}
interface WardDetailsProps {
  onTest: () => void
  wardsList?: Ward[]
}
function WardDetails({ onTest, wardsList = [] }: WardDetailsProps) {
  const { t, place } = useI18n(),
    s = useAppStore(),
    small = useSmallScreen(),
    reduced = useReducedMotion()
  const close = () => s.setWardOpen(false),
    ref = useDialog(s.wardOpen && small, close)
  const selected = (wardsList.length > 0 ? wardsList.find((w) => w.id === s.selectedWard) : null) ?? mapWards.find((w) => w.id === s.selectedWard) ?? wards[0],
    ward = adjustedWard(selected, s.incomeFilter, s.modeFilter)
  const sampleIncome = (selected as any).income || (ward as any).income
  const content = (
    <>
      <div className="drawer-title">
        <span className="eyebrow">{t("selectedWard")}</span>
        <button
          className="icon-button"
          onClick={close}
          aria-label={t("closeWard")}
        >
          <Icon name="close" size={18} />
        </button>
      </div>
      <Tag tone="sage">{t("wardN", { n: ward.id })}</Tag>
      <h2>
        {ward.name.startsWith("Sample ward")
          ? t("sampleWard", { n: ward.id })
          : place(ward.name)}
      </h2>
      <div className="ward-big-number">
        <strong>
          <AnimatedNumber value={ward.burden} decimals={1} />
          <small>%</small>
        </strong>
        <span>
          <i className={`burden-dot ${burdenLevel(ward.burden)}`} />
          {t("wardBurden")}
        </span>
      </div>
      <EstimateBadge />
      <div className="ward-spend">
        <Icon name="wallet" size={21} />
        <div>
          <span>{t("avgSpend")}</span>
          <strong>{money(ward.spend)}</strong>
          {sampleIncome ? (
            <span className="block text-xs text-[var(--secondary)] mt-0.5 font-normal">
              Sample income: ₹{Math.round(sampleIncome).toLocaleString("en-IN")}/mo
            </span>
          ) : null}
        </div>
      </div>
      <h3>{t("whyHigh")}</h3>
      <p className="muted-small">{t("contribution")}</p>
      {factorKeys.map((key, i) => (
        <div className="reason-bar" key={key}>
          <div>
            <span>{t(key)}</span>
            <b>{ward.factors[i]}%</b>
          </div>
          <span>
            <motion.i
              initial={{ width: reduced ? `${ward.factors[i]}%` : "0%" }}
              animate={{ width: `${ward.factors[i]}%` }}
              transition={{
                duration: reduced ? 0.1 : 0.6,
                delay: reduced ? 0 : i * 0.08,
              }}
            />
          </span>
        </div>
      ))}
      <Button onClick={onTest} className="ward-test-button">
        {t("testPolicy")}
        <Icon name="arrow" size={16} />
      </Button>
      <button className="text-link" onClick={() => s.setChatOpen(true)}>
        {t("askWhy")}
        <Icon name="chat" size={16} />
      </button>
    </>
  )
  return (
    <>
      {small && (
        <motion.div
          className="ward-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={close}
        />
      )}
      <motion.aside
        ref={ref}
        role={small ? "dialog" : undefined}
        aria-modal={small ? true : undefined}
        aria-label={t("selectedWard")}
        className={`card ward-drawer ${small ? "mobile-sheet" : ""}`}
        initial={small ? { y: "100%" } : { x: reduced ? 0 : 20, opacity: 0 }}
        animate={{ x: 0, y: 0, opacity: 1 }}
        exit={small ? { y: "100%" } : { x: 20, opacity: 0 }}
        transition={{
          type: reduced ? "tween" : "spring",
          damping: 30,
          stiffness: 280,
        }}
        drag={small && !reduced ? "y" : false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.6 }}
        onDragEnd={(_, info) => {
          if (info.offset.y > 80 || info.velocity.y > 500) close()
        }}
      >
        {small && <span className="sheet-handle" />}
        {content}
      </motion.aside>
    </>
  )
}
interface ScenarioSliderProps {
  label: string
  value: number
  min: number
  max: number
  step?: number
  suffix?: string
  onChange: (v: number) => void
}
function ScenarioSlider({
  label,
  value,
  min,
  max,
  step = 1,
  suffix = "",
  onChange,
}: ScenarioSliderProps) {
  return (
    <div className="policy-slider mb-2">
      <div className="slider-label flex justify-between items-center mb-1">
        <label className="text-xs font-medium text-foreground">{label}</label>
        <span className="text-xs font-semibold text-primary">
          {value}{suffix}
        </span>
      </div>
      <div className="slider-control">
        <input
          aria-label={label}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="w-full accent-primary"
        />
      </div>
      <div className="range-extents flex justify-between text-[11px] text-secondary mt-0.5">
        <small>{min}{suffix}</small>
        <small>{max}{suffix}</small>
      </div>
    </div>
  )
}

function BurdenMap({ onTest }: { onTest: () => void }) {
  const { t, place } = useI18n(),
    s = useAppStore()
  const [apiWards, setApiWards] = useState<Ward[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Planner scenario sliders
  const [trips, setTrips] = useState(44)
  const [incomeMultiplier, setIncomeMultiplier] = useState(1.0)
  const [womenShare, setWomenShare] = useState(0.45)
  const [shareAutoMultiplier, setShareAutoMultiplier] = useState(1.0)
  const [minBurden, setMinBurden] = useState(0)
  const [beforeAfter, setBeforeAfter] = useState<"before" | "after">("before")
  const [showSliders, setShowSliders] = useState(true)

  useEffect(() => {
    let active = true
    const timer = setTimeout(() => {
      setLoading(true)
      setError(null)
      api.getWards({
        income: s.incomeFilter,
        modes: s.modeFilter,
        q: s.wardFilter,
        trips,
        incomeMultiplier,
        womenShare,
        autoFareMultiplier: shareAutoMultiplier,
        minBurden: minBurden > 0 ? minBurden : undefined,
      })
        .then((res) => {
          if (active && res?.wards?.length) {
            setApiWards(res.wards)
            setLoading(false)
          }
        })
        .catch(() => {
          if (active) {
            setError("Failed to load scenario data")
            setLoading(false)
          }
        })
    }, 150)

    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [
    s.incomeFilter,
    s.modeFilter,
    s.wardFilter,
    trips,
    incomeMultiplier,
    womenShare,
    shareAutoMultiplier,
    minBurden,
  ])

  const filtered = useMemo(
    () => {
      const source = apiWards.length > 0 ? apiWards : wards.map((w) => adjustedWard(w, s.incomeFilter, s.modeFilter))
      return source
        .filter(
          (w) =>
            s.modeFilter.length > 0 &&
            (!s.wardFilter ||
              String(w.id).includes(s.wardFilter) ||
              place(w.name).toLowerCase().includes(s.wardFilter.toLowerCase())),
        )
        .sort((a, b) => b.burden - a.burden)
    },
    [apiWards, s.incomeFilter, s.modeFilter, s.wardFilter, place],
  )
  return (
    <>
      <Filters />

      <Card className="scenario-sliders-card mb-4 p-4">
        <div className="section-heading cursor-pointer flex justify-between items-center" onClick={() => setShowSliders(!showSliders)}>
          <div className="flex items-center gap-2">
            <span className="soft-icon small">
              <Icon name="sliders" size={17} />
            </span>
            <div>
              <h2 className="text-base font-semibold">{t("scenarioSliders")}</h2>
              <p className="text-xs text-secondary">
                {t("policyNote")}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              kind="secondary"
              onClick={(e) => {
                e.stopPropagation()
                setTrips(44)
                setIncomeMultiplier(1.0)
                setWomenShare(0.45)
                setShareAutoMultiplier(1.0)
                setMinBurden(0)
                setBeforeAfter("before")
              }}
            >
              {t("reset")}
            </Button>
            <button
              className="icon-button"
              aria-label="Toggle sliders"
              onClick={(e) => {
                e.stopPropagation()
                setShowSliders(!showSliders)
              }}
            >
              <Icon name={showSliders ? "close" : "chevron"} size={16} />
            </button>
          </div>
        </div>

        {showSliders && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-3 border-t border-[var(--hairline)]">
            <ScenarioSlider
              label={t("tripsSlider")}
              value={trips}
              min={22}
              max={66}
              step={1}
              suffix=" trips"
              onChange={setTrips}
            />
            <ScenarioSlider
              label={t("incomeSlider")}
              value={incomeMultiplier}
              min={0.5}
              max={1.5}
              step={0.05}
              suffix="x"
              onChange={setIncomeMultiplier}
            />
            <ScenarioSlider
              label={t("womenShareSlider")}
              value={Math.round(womenShare * 100)}
              min={0}
              max={100}
              step={5}
              suffix="%"
              onChange={(v) => setWomenShare(v / 100)}
            />
            <ScenarioSlider
              label={t("autoFareSlider")}
              value={shareAutoMultiplier}
              min={0.5}
              max={1.5}
              step={0.05}
              suffix="x"
              onChange={setShareAutoMultiplier}
            />
            <ScenarioSlider
              label={t("minBurdenSlider")}
              value={minBurden}
              min={0}
              max={30}
              step={1}
              suffix="%"
              onChange={setMinBurden}
            />
          </div>
        )}
      </Card>

      <div className="planner-map-layout">
        <Card className="ward-map-card">
          <div className="section-heading">
            <div>
              <h2>{t("mapTitle")}</h2>
              <p>{t("mapSub")}</p>
            </div>
            <div className="flex items-center gap-2">
              <div className="segmented">
                {(["before", "after"] as const).map((m) => (
                  <button
                    key={m}
                    className={beforeAfter === m ? "active" : ""}
                    onClick={() => setBeforeAfter(m)}
                  >
                    {t(m)}
                    {beforeAfter === m && (
                      <motion.span
                        layoutId="before-after-view-pill"
                        className="segment-active"
                      />
                    )}
                  </button>
                ))}
              </div>
              <EstimateBadge />
            </div>
          </div>
          {filtered.length ? (
            <WardMap
              filtering
              wardsList={filtered}
              beforeAfterMode={beforeAfter}
              simulatedBurdens={s.simulation?.zoneBurdenAfter}
            />
          ) : (
            <EmptyState title={t("noResults")} text={t("chooseWard")} />
          )}
          <div className="map-legend-wrap">
            <BurdenLegend />
          </div>
        </Card>
        <AnimatePresence mode="wait">
          {s.wardOpen ? (
            <WardDetails key={s.selectedWard} onTest={onTest} wardsList={filtered} />
          ) : (
            <Card key="empty" className="ward-empty" order={1}>
              <Icon name="pin" size={26} />
              <p>{t("chooseWard")}</p>
            </Card>
          )}
        </AnimatePresence>
      </div>
      <Card className="ranked-card" order={2}>
        <div className="section-heading">
          <div>
            <span className="eyebrow">{t("priority")}</span>
            <h2>{t("highest")}</h2>
          </div>
          <EstimateBadge />
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{t("rank")}</th>
                <th>{t("ward")}</th>
                <th>{t("neighbourhood")}</th>
                <th>{t("burden")}</th>
                <th>{t("avgSpend")}</th>
                <th>{t("topReason")}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((w, i) => (
                <motion.tr
                  layout
                  className={w.id === s.selectedWard ? "selected-row" : ""}
                  key={w.id}
                  onClick={() => s.setWard(w.id)}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                >
                  <td>{String(i + 1).padStart(2, "0")}</td>
                  <th>
                    <button onClick={() => s.setWard(w.id)}>
                      {t("wardN", { n: w.id })}
                    </button>
                  </th>
                  <td>{place(w.name)}</td>
                  <td>
                    <span className="table-burden">
                      <i className={`burden-dot ${burdenLevel(w.burden)}`} />
                      {w.burden.toFixed(1)}%
                    </span>
                  </td>
                  <td>{money(w.spend)}</td>
                  <td>
                    <Tag>{t(reasonKeys[w.reason])}</Tag>
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
          {!filtered.length && (
            <div className="empty-table">{t("noResults")}</div>
          )}
        </div>
      </Card>
    </>
  )
}
interface SliderProps {
  label: string
  value: number
  onChange: (v: number) => void
  currency?: boolean
  plus?: boolean
}
function PolicySlider({
  label,
  value,
  onChange,
  currency = false,
  plus = false,
}: SliderProps) {
  const reduced = useReducedMotion()
  return (
    <div className="policy-slider">
      <div className="slider-label">
        <label>{label}</label>
        {currency && (
          <div className="cap-input">
            <span>₹</span>
            <input
              aria-label={label}
              type="number"
              min="0"
              max="100"
              value={value}
              onChange={(e) =>
                onChange(Math.max(0, Math.min(100, Number(e.target.value))))
              }
            />
          </div>
        )}
      </div>
      <div className="slider-control">
        <motion.output
          animate={{ left: `${value}%` }}
          transition={{ duration: reduced ? 0.05 : 0.12 }}
        >
          {currency ? "₹" : plus ? "+" : ""}
          {value}
          {currency ? "" : "%"}
        </motion.output>
        <input
          aria-label={label}
          type="range"
          min="0"
          max="100"
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
        />
      </div>
      <div className="range-extents">
        <small>{currency ? "₹0" : "0%"}</small>
        <small>{currency ? "₹100" : "100%"}</small>
      </div>
    </div>
  )
}
function Simulator() {
  const { t } = useI18n(),
    s = useAppStore(),
    reduced = useReducedMotion(),
    [status, setStatus] = useState<"initial" | "loading" | "results" | "error">(
      s.simulation ? "results" : "initial",
    ),
    [after, setAfter] = useState(true)
  const result = s.simulation,
    dirty =
      JSON.stringify(s.policy) !==
      JSON.stringify(s.appliedPolicy ?? defaultPolicy)
  const change = (key: keyof Policy, value: number | boolean) =>
    s.patchPolicy({ [key]: value })
  const run = () => {
    setStatus("loading")
    api.simulatePolicy(s.policy)
      .then((sim) => {
        s.setSimulation(sim)
        setAfter(true)
        setStatus("results")
      })
      .catch(() => {
        setStatus("error")
      })
  }
  const chartData =
    result?.impacts.map((i) => ({ ...i, name: t(i.label) })) ?? []
  return (
    <div className="simulator-layout">
      <Card className="policy-controls">
        <div className="section-heading">
          <div>
            <span className="soft-icon small">
              <Icon name="sliders" size={19} />
            </span>
            <h2>{t("policyControls")}</h2>
          </div>
        </div>
        <p className="muted-small">{t("policyNote")}</p>
        <PolicySlider
          label={t("transferDiscount")}
          value={s.policy.transfer}
          onChange={(v) => change("transfer", v)}
        />
        <PolicySlider
          label={t("dailyCap")}
          currency
          value={s.policy.cap}
          onChange={(v) => change("cap", v)}
        />
        <PolicySlider
          label={t("ordinaryConvert")}
          plus
          value={s.policy.ordinary}
          onChange={(v) => change("ordinary", v)}
        />
        <PolicySlider
          label={t("frequency")}
          plus
          value={s.policy.frequency}
          onChange={(v) => change("frequency", v)}
        />
        <label className="toggle-row">
          <span>
            <strong>{t("feeder")}</strong>
            <small>{t("feederHelper")}</small>
          </span>
          <input
            type="checkbox"
            checked={s.policy.feeder}
            onChange={(e) => change("feeder", e.target.checked)}
          />
          <motion.i className={s.policy.feeder ? "enabled" : ""}>
            <motion.b
              animate={{ x: s.policy.feeder ? 18 : 0 }}
              transition={{ type: "spring", stiffness: 500, damping: 30 }}
            />
          </motion.i>
        </label>
        {dirty && (
          <p className="policy-dirty">
            <i className="tiny-dot" />
            {t("policyChanged")}
          </p>
        )}
        <div className="policy-actions">
          <motion.div
            animate={
              dirty && !reduced ? { opacity: [1, 0.78, 1] } : { opacity: 1 }
            }
            transition={{ duration: 2, repeat: Infinity }}
          >
            <Button icon="chart" onClick={run} loading={status === "loading"}>
              {t("simulate")}
            </Button>
          </motion.div>
          <Button
            kind="secondary"
            onClick={() => {
              s.resetPolicy()
              setStatus("initial")
            }}
          >
            {t("reset")}
          </Button>
        </div>
        <p className="input-footnote">
          <Icon name="info" size={13} />
          {t("sampleModel")}
        </p>
      </Card>
      <section className="simulation-results">
        {status === "initial" ? (
          <EmptyState title={t("initialSim")} text={t("initialSimText")}>
            <div className="empty-policy-bars" aria-hidden="true">
              {[40, 64, 95, 56, 30].map((h, i) => (
                <span key={i} style={{ height: h }} />
              ))}
            </div>
            <EstimateBadge />
          </EmptyState>
        ) : status === "loading" ? (
          <>
            <div className="loading-caption">
              <Icon name="clock" />
              <h2>{t("loadingSim")}</h2>
              <p>{t("loadingSimText")}</p>
            </div>
            <Skeleton cards={3} />
          </>
        ) : status === "error" ? (
          <EmptyState title={t("simError")} text={t("simErrorText")} error>
            <Button onClick={run}>{t("retry")}</Button>
          </EmptyState>
        ) : (
          result && (
            <>
              <div className="section-heading simulation-heading">
                <div>
                  <span className="eyebrow">{t("simComplete")}</span>
                  <h2>{t("scenarioResults")}</h2>
                </div>
                <Tag tone="green">
                  <Icon name="check" size={12} />
                  {t("simComplete")}
                </Tag>
              </div>
              <div className="outcome-grid">
                <Card tone="sage" className="outcome-card">
                  <span>{t("passengerSavings")}</span>
                  <div className="outcome-before">
                    {t("savingBefore")}
                    <Icon name="arrow" size={15} />
                  </div>
                  <strong>
                    <AnimatedNumber value={result.savings} currency />
                  </strong>
                  <p>{t("perPassenger")}</p>
                  <EstimateBadge />
                </Card>
                <Card tone="sand" className="outcome-card" order={1}>
                  <span>{t("expenseDecrease")}</span>
                  <div className="outcome-before">
                    {t("baselineExpense")}
                    <Icon name="arrow" size={15} />
                  </div>
                  <strong>
                    <AnimatedNumber value={result.expenseDecrease} currency />
                  </strong>
                  <p>{t("expensePercent", { n: result.decrease })}</p>
                  <small>
                    {t("afterExpense", { cost: money(result.expense) })}
                  </small>
                  <EstimateBadge />
                </Card>
                <Card tone="sky" className="outcome-card" order={2}>
                  <span>{t("additionalPeople")}</span>
                  <div className="outcome-before">
                    {t("peopleBefore")}
                    <Icon name="arrow" size={15} />
                  </div>
                  <strong>
                    <AnimatedNumber value={result.people} />
                  </strong>
                  <p>{t("peopleSample")}</p>
                  <EstimateBadge />
                </Card>
              </div>
              <Card className="simulated-map" order={3}>
                <div className="section-heading">
                  <div>
                    <span className="eyebrow">{t("burdenChange")}</span>
                    <h2>{t("impactMap")}</h2>
                  </div>
                  <div className="segmented">
                    {[false, true].map((v) => (
                      <button
                        key={String(v)}
                        className={v === after ? "active" : ""}
                        onClick={() => setAfter(v)}
                      >
                        {t(v ? "after" : "before")}
                        {v === after && (
                          <motion.span
                            layoutId="before-after-pill"
                            className="segment-active"
                          />
                        )}
                      </button>
                    ))}
                  </div>
                </div>
                <WardMap
                  reduction={after ? result.reduction : 0}
                  beforeAfterMode={after ? "after" : "before"}
                  simulatedBurdens={result.zoneBurdenAfter}
                />
                <div className="simulation-burden">
                  <div>
                    <span>{t("burdenChange")}</span>
                    <strong>
                      <span>22%</span>
                      <Icon name="arrow" size={20} />
                      <AnimatedNumber
                        value={result.after}
                        decimals={result.after % 1 ? 1 : 0}
                      />
                      %
                    </strong>
                    <EstimateBadge />
                  </div>
                  <BurdenScale value={after ? result.after : 22} />
                </div>
              </Card>
              <div className="policy-results-grid">
                <Card className="policy-chart" order={4}>
                  <div className="section-heading">
                    <div>
                      <span className="eyebrow">{t("impactUnit")}</span>
                      <h2>{t("policyChart")}</h2>
                    </div>
                  </div>
                  <EstimateBadge />
                  <div className="recharts-wrap">
                    <ResponsiveContainer width="100%" height={280} minWidth={0}>
                      <BarChart
                        data={chartData}
                        layout="vertical"
                        margin={{ top: 12, right: 28, bottom: 0, left: 5 }}
                        accessibilityLayer
                      >
                        <CartesianGrid
                          horizontal={false}
                          stroke="var(--hairline)"
                          strokeDasharray="2 5"
                        />
                        <XAxis
                          type="number"
                          axisLine={false}
                          tickLine={false}
                          tick={{ fill: "var(--secondary)", fontSize: 10 }}
                          domain={[0, "auto"]}
                        />
                        <YAxis
                          type="category"
                          dataKey="name"
                          width={126}
                          axisLine={false}
                          tickLine={false}
                          tick={{
                            fill: "var(--secondary)",
                            fontSize: 10,
                            width: 120,
                          }}
                        />
                        <Tooltip
                          cursor={{ fill: "var(--surface-soft)" }}
                          contentStyle={{
                            border: "1px solid var(--hairline)",
                            borderRadius: 12,
                            fontSize: 11,
                            background: "var(--card)",
                            color: "var(--ink)",
                          }}
                          formatter={(v) => [
                            `${Number(v).toFixed(1)} ${t("points")}`,
                            t("burden"),
                          ]}
                        />
                        <Bar
                          dataKey="value"
                          barSize={9}
                          radius={[5, 5, 5, 5]}
                          isAnimationActive={false}
                        >
                          {chartData.map((entry, i) => (
                            <Cell
                              key={entry.label}
                              fill={
                                i === 0
                                  ? "var(--primary)"
                                  : "var(--chart-muted)"
                              }
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>
                <Card tone="lavender" className="ai-insight" order={5}>
                  <span className="soft-icon">
                    <Icon name="chat" size={23} />
                  </span>
                  <span className="eyebrow">{t("insight")}</span>
                  <h2>{t("explanation")}</h2>
                  <p>
                    {result.impacts[0].value === 0
                      ? t("explanationNone")
                      : result.impacts[0].label === "transferDiscount"
                        ? t("explanationTransfer", {
                            n: s.appliedPolicy?.transfer ?? 50,
                          })
                        : t("explanationOther", {
                            policy: t(result.impacts[0].label),
                            n: result.impacts[0].value.toFixed(1),
                          })}
                  </p>
                  <EstimateBadge />
                  <button
                    className="text-link"
                    onClick={() => s.setChatOpen(true)}
                  >
                    {t("askAssistant")}
                    <Icon name="arrow" size={16} />
                  </button>
                </Card>
              </div>
            </>
          )
        )}
      </section>
    </div>
  )
}
export default function Planner() {
  const { t } = useI18n(),
    [params, setParams] = useSearchParams(),
    tab = params.get("tab") === "simulator" ? "simulator" : "map",
    reduced = useReducedMotion(),
    s = useAppStore()
  const setTab = (next: string) => {
    setParams(next === "simulator" ? { tab: "simulator" } : {})
    if (next === "simulator") s.setWardOpen(false)
  }
  return (
    <main className="page-width planner-page">
      <PageHeader
        label={t("cumta")}
        title={t("plannerTitle")}
        subtitle={t("plannerSub")}
      >
        <div className="planner-tabs" role="tablist" aria-label={t("planner")}>
          {(["map", "simulator"] as const).map((v) => (
            <button
              key={v}
              role="tab"
              aria-selected={tab === v}
              onClick={() => setTab(v)}
              className={tab === v ? "active" : ""}
            >
              <Icon name={v === "map" ? "map" : "sliders"} size={17} />
              <span>{t(v === "map" ? "burdenMap" : "simulator")}</span>
              {tab === v && (
                <motion.i
                  layoutId="planner-tab"
                  transition={{
                    type: reduced ? "tween" : "spring",
                    stiffness: 350,
                    damping: 30,
                  }}
                />
              )}
            </button>
          ))}
        </div>
      </PageHeader>
      <AnimatePresence mode="wait">
        <motion.div
          key={tab}
          variants={stagger}
          initial="hidden"
          animate="show"
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
        >
          {tab === "map" ? (
            <BurdenMap onTest={() => setTab("simulator")} />
          ) : (
            <Simulator />
          )}
        </motion.div>
      </AnimatePresence>
      <div className="planner-disclaimer">
        <Icon name="info" size={14} />
        {t("disclaimer")}
      </div>
    </main>
  )
}
