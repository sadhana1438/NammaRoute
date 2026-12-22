import React, { useEffect, useState, useCallback } from "react"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { useNavigate } from "react-router"
import {
  places,
  burden,
  money,
  routes,
  sortRoutes,
  type Preference,
  type RouteOption,
} from "../data"
import { api, type TravellerProfile } from "../api"
import { placeTranslations, useI18n } from "../i18n"
import { useAppStore } from "../store"
import { PlaceSearchInput } from "../components/PlaceSearchInput"
import {
  BurdenCard,
  Button,
  Card,
  EmptyState,
  EstimateBadge,
  Field,
  Icon,
  MapCard,
  PageHeader,
  RouteCard,
  Skeleton,
  Tag,
  Timeline,
  stagger,
} from "../ui"

interface PlaceInputProps {
  label: string
  value: string
  onChange: (v: string, coords?: { lat: number; lng: number }) => void
}
export function PlaceInput({ label, value, onChange }: PlaceInputProps) {
  return (
    <Field label={label}>
      <div className="input-icon">
        <Icon name="pin" size={17} />
        <PlaceSearchInput
          ariaLabel={label}
          value={value}
          onChange={(newVal, coords) => onChange(newVal, coords)}
          placeholder={`Enter ${label.toLowerCase()}…`}
          className="focus:outline-none"
        />
      </div>
    </Field>
  )
}

class PlanErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  constructor(props: any) {
    super(props)
    this.state = { error: null }
  }
  static getDerivedStateFromError(error: Error) {
    return { error }
  }
  componentDidCatch(error: Error, info: any) {
    console.error("Plan Component Error:", error, info)
  }
  render() {
    if (this.state.error) {
      return (
        <main className="page-width plan-page p-6">
          <div className="bg-[#FFF9EE] border border-[var(--hairline)] rounded-2xl p-6 text-[var(--ink)] shadow-sm">
            <h2 className="text-xl font-bold mb-2 text-[#0B5D5E]">Planning Your Journey</h2>
            <p className="text-sm text-[var(--secondary)] mb-4">
              A temporary issue occurred while rendering this route option. Click below to reload routes.
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ error: null })
                window.location.reload()
              }}
              className="px-5 py-2.5 bg-[#0B5D5E] text-white rounded-xl font-semibold text-sm hover:opacity-90"
            >
              Refresh routes
            </button>
          </div>
        </main>
      )
    }
    return this.props.children
  }
}

function PlanView() {
  const { t, place } = useI18n(),
    navigate = useNavigate(),
    reduced = useReducedMotion()
  const plan = useAppStore((s) => s.plan),
    patch = useAppStore((s) => s.patchPlan),
    selected = useAppStore((s) => s.selectedRoute),
    select = useAppStore((s) => s.selectRoute),
    applyPlan = useAppStore((s) => s.applyPlan),
    traveller = useAppStore((s) => s.traveller),
    setTraveller = useAppStore((s) => s.setTraveller)
  const [state, setState] = useState<"results" | "loading" | "error">("results"),
    [closest, setClosest] = useState(false),
    [swaps, setSwaps] = useState(0),
    [routeOptions, setRouteOptions] = useState<RouteOption[]>(routes),
    [savingsCost, setSavingsCost] = useState(Math.max(0, 1900 - 25 * plan.trips)),
    [profileOpen, setProfileOpen] = useState(false)

  useEffect(() => setClosest(false), [plan.budget])
  const option = routeOptions.find((r) => r.id === selected) ?? routeOptions[1] ?? routeOptions[0] ?? routes[0]
  const pct = option && plan.income
    ? burden(selected && option ? option.fare * plan.trips : 1900, Number(plan.income))
    : null

  const find = useCallback(() => {
    if (!plan.from || !plan.to || plan.from === plan.to) {
      setState("error")
      return
    }
    setState("loading")
    api.planRoutes({
      from: plan.from,
      to: plan.to,
      budget: plan.budget,
      income: plan.income,
      trips: plan.trips,
      preferences: plan.preferences,
      traveller: traveller,
    })
      .then((res) => {
        if (res?.options?.length) {
          setRouteOptions(res.options)
        }
        if (res?.savings?.perMonth !== undefined) {
          setSavingsCost(res.savings.perMonth)
        }
        setState("results")
      })
      .catch((err) => {
        console.warn("Live route planning note:", err)
        setState("results")
      })
  }, [plan.from, plan.to, plan.budget, plan.income, plan.trips, plan.preferences, traveller])

  useEffect(() => {
    find()
  }, [find])

  const apply = () => {
    applyPlan()
    navigate("/journey")
  }
  const toggle = (p: Preference) =>
    patch({
      preferences: plan.preferences.includes(p)
        ? plan.preferences.filter((v) => v !== p)
        : [...plan.preferences, p],
    })
  const ordered = sortRoutes(routeOptions, plan.preferences),
    noBudget = routeOptions.length > 0 && routeOptions.every((r) => r.fare > plan.budget) && !closest
  return (
    <main className="page-width plan-page">
      <PageHeader
        label={t("planLabel")}
        title={t("planTitle")}
        subtitle={t("planSub")}
      />
      <datalist id="place-options">
        {places.map((p) => (
          <option key={p} value={place(p)} />
        ))}
      </datalist>
      <div className="plan-layout">
        <Card className="input-card">
          <div className="section-heading">
            <div>
              <span className="soft-icon small">
                <Icon name="pin" size={19} />
              </span>
              <h2>{t("yourJourney")}</h2>
            </div>
            <span className="card-index">01 / 02</span>
          </div>
          <p className="input-intro">{t("journeyInputNote")}</p>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              find()
            }}
          >
            <PlaceInput
              label={t("from")}
              value={plan.from}
              onChange={(from, coords) =>
                patch({
                  from,
                  ...(coords ? { fromCoords: [coords.lng, coords.lat] } : {}),
                })
              }
            />
            <div className="swap-holder">
              <motion.button
                type="button"
                aria-label={t("swap")}
                animate={{ rotate: swaps * 180 }}
                transition={{ duration: reduced ? 0.1 : 0.3 }}
                onClick={() => {
                  setSwaps((n) => n + 1)
                  patch({
                    from: plan.to,
                    to: plan.from,
                    fromCoords: plan.toCoords,
                    toCoords: plan.fromCoords,
                  })
                }}
              >
                <Icon name="swap" size={18} />
              </motion.button>
            </div>
            <PlaceInput
              label={t("to")}
              value={plan.to}
              onChange={(to, coords) =>
                patch({
                  to,
                  ...(coords ? { toCoords: [coords.lng, coords.lat] } : {}),
                })
              }
            />
            <div className="field-grid">
              <Field label={t("budget")}>
                <input
                  type="number"
                  aria-label={t("budget")}
                  min="0"
                  max="10000"
                  value={plan.budget}
                  onChange={(e) =>
                    patch({ budget: Math.max(0, Number(e.target.value)) })
                  }
                />
              </Field>
              <Field label={t("trips")} helper={t("tripsHelper")}>
                <input
                  type="number"
                  aria-label={t("trips")}
                  min="1"
                  max="180"
                  value={plan.trips}
                  onChange={(e) =>
                    patch({
                      trips: Math.max(1, Math.min(180, Number(e.target.value))),
                    })
                  }
                />
              </Field>
            </div>
            <Field
              label={`${t("income")} · ${t("optional")}`}
              helper={t("incomeHelper")}
            >
              <input
                type="number"
                aria-label={t("income")}
                min="1"
                value={plan.income}
                placeholder="13,500"
                onChange={(e) => patch({ income: e.target.value })}
              />
            </Field>
            {/* Traveller Gender and Bus-Type Flow */}
            <div className="traveller-card p-3 rounded-xl bg-[var(--surface-soft)] border border-[var(--hairline)]">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-semibold text-[var(--muted)] uppercase tracking-wider block">
                    {t("traveller")}
                  </span>
                  <span className="text-xs font-bold text-[var(--ink)]">
                    {traveller.gender === "female"
                      ? `${t("female")} · ${traveller.busType === "free" ? t("freeBus") : t("paidBus")}`
                      : t("male")}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setProfileOpen(!profileOpen)}
                  className="text-xs font-semibold text-[var(--primary)] hover:underline"
                >
                  {t("changeProfile")}
                </button>
              </div>

              {profileOpen && (
                <div className="mt-3 pt-3 border-t border-[var(--hairline)] space-y-2">
                  <div className="text-[11px] text-[var(--secondary)]">
                    Step 1: Traveller Gender
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                        traveller.gender === "male"
                          ? "bg-[var(--primary)] text-white border-[var(--primary)]"
                          : "bg-[var(--card)] text-[var(--ink)] border-[var(--hairline)]"
                      }`}
                      onClick={() => {
                        setTraveller({ gender: "male", busType: "paid" })
                        setProfileOpen(false)
                      }}
                    >
                      {t("male")}
                    </button>
                    <button
                      type="button"
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                        traveller.gender === "female"
                          ? "bg-[var(--primary)] text-white border-[var(--primary)]"
                          : "bg-[var(--card)] text-[var(--ink)] border-[var(--hairline)]"
                      }`}
                      onClick={() => setTraveller({ ...traveller, gender: "female" })}
                    >
                      {t("female")}
                    </button>
                  </div>

                  {traveller.gender === "female" && (
                    <div className="mt-2 space-y-1.5">
                      <div className="text-[11px] text-[var(--secondary)]">
                        Step 2: Bus Fare Type
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <button
                          type="button"
                          className={`text-left px-3 py-2 rounded-lg text-xs font-medium border ${
                            traveller.busType === "free"
                              ? "bg-[var(--sage-ink)] text-white border-[var(--sage-ink)]"
                              : "bg-[var(--card)] text-[var(--ink)] border-[var(--hairline)]"
                          }`}
                          onClick={() => {
                            setTraveller({ gender: "female", busType: "free" })
                            setProfileOpen(false)
                          }}
                        >
                          {t("freeBus")}
                        </button>
                        <button
                          type="button"
                          className={`text-left px-3 py-2 rounded-lg text-xs font-medium border ${
                            traveller.busType === "paid"
                              ? "bg-[var(--primary)] text-white border-[var(--primary)]"
                              : "bg-[var(--card)] text-[var(--ink)] border-[var(--hairline)]"
                          }`}
                          onClick={() => {
                            setTraveller({ gender: "female", busType: "paid" })
                            setProfileOpen(false)
                          }}
                        >
                          {t("paidBus")}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
            <fieldset>
              <legend>{t("matters")}</legend>
              <div className="preference-chips">
                {([
                  "cheapest",
                  "fastest",
                  "fewest",
                  "walking",
                ] as Preference[]).map((p) => (
                  <motion.button
                    type="button"
                    key={p}
                    className={plan.preferences.includes(p) ? "active" : ""}
                    aria-pressed={plan.preferences.includes(p)}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => toggle(p)}
                  >
                    {plan.preferences.includes(p) && (
                      <Icon name="check" size={12} />
                    )}{" "}
                    {t(p)}
                  </motion.button>
                ))}
              </div>
            </fieldset>
            <Button type="submit" loading={state === "loading"} icon="route">
              {t("findRoutes")}
            </Button>
            <p className="input-footnote">
              <Icon name="info" size={13} />
              {t("scheduledNote")}
            </p>
          </form>
        </Card>
        <section className="results">
          <div className="section-heading">
            <div>
              <span className="eyebrow">{t("resultCount", { n: 4 })}</span>
              <h2>{t("resultsTitle")}</h2>
              <motion.p
                className="destination-blind"
                key={`${plan.from}-${plan.to}`}
                initial={reduced ? false : { rotateX: -75 }}
                animate={{ rotateX: 0 }}
                transition={{ duration: 0.4 }}
              >
                {place(plan.from)} <span className="inline-arrow">→</span>{" "}
                {place(plan.to)}
              </motion.p>
            </div>
            <Tag tone="sage">{t("sampleOnly").split(".")[0]}</Tag>
          </div>
          {state === "loading" ? (
            <Skeleton cards={4} />
          ) : state === "error" ? (
            <EmptyState
              title={t("invalidStops")}
              text={t("invalidStopsText")}
              error
            >
              <Button onClick={() => setState("results")}>{t("edit")}</Button>
            </EmptyState>
          ) : !plan.from || !plan.to ? (
            <EmptyState title={t("emptyRoutes")} text={t("emptyRoutesText")} />
          ) : noBudget ? (
            <EmptyState
              title={t("noBudget", { cost: money(plan.budget) })}
              text={t("noBudgetText")}
            >
              <Button onClick={() => setClosest(true)}>{t("closest")}</Button>
            </EmptyState>
          ) : (
            <motion.div
              className="route-grid"
              role="radiogroup"
              aria-label={t("resultsTitle")}
              variants={stagger}
              initial="hidden"
              animate="show"
            >
              {ordered.map((r) => (
                <RouteCard
                  key={r.id}
                  option={r}
                  selected={selected === r.id}
                  onSelect={() => select(r.id)}
                  budget={plan.budget}
                  trips={plan.trips}
                />
              ))}
            </motion.div>
          )}
        </section>
      </div>
      <section className="plan-details">
        <AnimatePresence mode="wait">
          <motion.div
            key={selected ?? "usual"}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
          >
            {pct !== null ? (
              <BurdenCard
                value={pct}
                text={
                  selected
                    ? t("selectedCost", {
                        cost: money(option.fare * plan.trips),
                        n: plan.trips,
                        income: money(Number(plan.income)),
                      })
                    : t("burdenBaseline", {
                        income: money(Number(plan.income)),
                      })
                }
              />
            ) : (
              <Card className="income-note">
                <Icon name="info" size={20} />
                {t("addIncome")}
              </Card>
            )}
          </motion.div>
        </AnimatePresence>
        <Card tone="peach-soft" className="savings-banner" order={1}>
          <span className="saving-icon">
            <Icon name="wallet" size={25} />
          </span>
          <div>
            <span className="eyebrow">{t("savingLabel")}</span>
            <h2>
              {t("savingTitle", {
                cost: money(savingsCost),
              })}
            </h2>
            <p>{t("savingDesc", { cost: money(25 * plan.trips) })}</p>
            <EstimateBadge />
          </div>
          <Button
            onClick={() => {
              select(2)
              applyPlan()
              navigate("/journey")
            }}
          >
            {t("apply")}
            <Icon name="arrow" size={17} />
          </Button>
        </Card>
        <AnimatePresence mode="wait">
          <motion.div
            className="detail-grid"
            key={option.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            <Timeline option={option} from={plan.from} to={plan.to} />
            <MapCard option={option} location={plan.from} />
          </motion.div>
        </AnimatePresence>
        {selected && selected !== 2 && (
          <div className="apply-selected">
            <Button kind="secondary" onClick={apply}>
              {t("apply")} · {t("option", { n: selected })}
              <Icon name="arrow" size={16} />
            </Button>
          </div>
        )}
      </section>
      <AnimatePresence>
        {selected && (
          <motion.div
            className="mobile-summary"
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
          >
            <div>
              <span>{t("option", { n: selected })}</span>
              <strong>
                {money(option.fare)}
                <small>
                  {t("monthly", { cost: money(option.fare * plan.trips) })}
                </small>
              </strong>
              <EstimateBadge />
            </div>
            <Button onClick={apply}>
              {t("select")}
              <Icon name="arrow" size={15} />
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  )
}

export default function Plan() {
  return (
    <PlanErrorBoundary>
      <PlanView />
    </PlanErrorBoundary>
  )
}
