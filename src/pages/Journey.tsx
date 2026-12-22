import { useState, useEffect } from "react"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import {
  money,
  places,
  routes,
  type RouteOption,
} from "../data"
import { api, type NearbyStop } from "../api"
import { useI18n } from "../i18n"
import { useAppStore } from "../store"
import { PlaceSearchInput } from "../components/PlaceSearchInput"
import {
  Button,
  Card,
  EmptyState,
  EstimateBadge,
  Field,
  Icon,
  MapCard,
  ModeIcon,
  PageHeader,
  RouteCard,
  Tag,
  stagger,
} from "../ui"

export default function Journey() {
  const { t, place } = useI18n(),
    s = useAppStore(),
    reduced = useReducedMotion(),
    [location, setLocation] = useState(s.currentLocation),
    [mode, setMode] = useState("stop"),
    [edit, setEdit] = useState(false),
    [dest, setDest] = useState(s.destination),
    [choice, setChoice] = useState<number | null>(null),
    [hovered, setHovered] = useState<number | null>(null),
    [loading, setLoading] = useState(false),
    [error, setError] = useState<string | null>(null),
    [remaining, setRemaining] = useState({ fare: 10, time: 20 }),
    [nearbyList, setNearbyList] = useState<NearbyStop[]>([]),
    [alternatives, setAlternatives] = useState<RouteOption[]>([])

  const loadJourneyData = () => {
    setLoading(true)
    setError(null)
    Promise.all([
      api.getRemaining(s.currentLocation, s.destination),
      api.getNearby(s.currentLocation),
      api.getAlternatives(s.currentLocation, s.destination),
    ])
      .then(([remRes, nearbyRes, altRes]) => {
        if (remRes) setRemaining({ fare: remRes.fare, time: remRes.time })
        if (nearbyRes && nearbyRes.length) setNearbyList(nearbyRes)
        if (altRes && altRes.length) setAlternatives(altRes)
        setLoading(false)
      })
      .catch(() => {
        setError("Unable to load live journey data. Please check connection.")
        setLoading(false)
      })
  }

  useEffect(() => {
    loadJourneyData()
  }, [s.currentLocation, s.destination])

  const selected = alternatives.find((r) => r.id === choice),
    original = routes.find((r) => r.id === s.appliedRoute) ?? routes[1]
  const scrollAlternatives = () =>
    document
      .getElementById("alternative-routes")
      ?.scrollIntoView({ behavior: "smooth", block: "start" })
  return (
    <main className="page-width journey-page">
      <PageHeader
        label={t("journeyLabel")}
        title={t("journeyTitle")}
        subtitle={t("journeySub")}
      />
      {error && (
        <Card tone="sand" className="mb-4 flex items-center justify-between p-4">
          <div className="flex items-center gap-2 text-sm text-red-600 font-medium">
            <Icon name="info" size={18} />
            <span>{error}</span>
          </div>
          <Button kind="secondary" onClick={loadJourneyData}>
            {t("retry")}
          </Button>
        </Card>
      )}
      <Card tone="sage" className="journey-header-card">
        <div className="journey-overview">
          <Tag tone="green">
            <i className="status-dot" />
            {t("inProgress")}
          </Tag>
          <span className="eyebrow">{t("originalRoute")}</span>
          <motion.h2
            key={`${s.originalFrom}-${s.destination}`}
            initial={reduced ? false : { rotateX: -75 }}
            animate={{ rotateX: 0 }}
            transition={{ duration: 0.4 }}
          >
            {place(s.originalFrom)} <span>→</span> {place(s.destination)}
          </motion.h2>
          <p>
            <Icon name="pin" size={17} />
            {t("currentLocation")}: <strong>{place(s.currentLocation)}</strong>
          </p>
        </div>
        <div className="location-editor">
          <h3>{t("changeLocation")}</h3>
          <div className="segmented">
            {(["gps", "stop"] as const).map((v) => (
              <button
                key={v}
                onClick={() => setMode(v)}
                className={mode === v ? "active" : ""}
              >
                <Icon name={v === "gps" ? "gps" : "pin"} size={16} />
                {t(v === "gps" ? "gps" : "chooseStop")}
                {mode === v && (
                  <motion.span
                    layoutId="location-tab"
                    className="segment-active"
                  />
                )}
              </button>
            ))}
          </div>
          {mode === "gps" && <p className="gps-note">{t("gpsNote")}</p>}
          <div className="location-row flex-1">
            <PlaceSearchInput
              value={location}
              onChange={(name) => setLocation(name)}
              onSelect={(p) => {
                setLocation(p.name)
                s.setLocation(p.name)
                setChoice(null)
              }}
              placeholder={t("currentLocation")}
            />
            <Button
              onClick={() => {
                if (location.trim()) {
                  s.setLocation(location)
                  setChoice(null)
                }
              }}
            >
              {t("updateLocation")}
            </Button>
          </div>
        </div>
      </Card>
      <Card className="remaining-card" order={1}>
        <div className="section-heading">
          <div>
            <span className="eyebrow">{t("beforeAfter")}</span>
            <h2>{t("remaining")}</h2>
          </div>
          <EstimateBadge />
        </div>
        <div
          className="table-scroll"
          tabIndex={0}
          role="region"
          aria-label={t("remaining")}
        >
          <table>
            <thead>
              <tr>
                <th></th>
                <th>{t("start")}</th>
                <th>{t("destination")}</th>
                <th>{t("status")}</th>
                <th>{t("remainingFare")}</th>
                <th>{t("remainingTime")}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th>{t("before")}</th>
                <td>{place(s.originalFrom)}</td>
                <td>{place(s.originalTo)}</td>
                <td>
                  <Tag>{t("planned")}</Tag>
                </td>
                <td>{money(original.fare)}</td>
                <td>
                  {original.time} {t("minutes")}
                </td>
              </tr>
              <motion.tr
                key={`${s.currentLocation}${choice}${s.destination}`}
                className="changed-row"
                initial={{ opacity: 0.3 }}
                animate={{ opacity: 1 }}
              >
                <th>{t("after")}</th>
                <td>{place(s.currentLocation)}</td>
                <td>{place(s.destination)}</td>
                <td>
                  <Tag tone="green">{t("inProgress")}</Tag>
                </td>
                <td>
                  <b>{money(selected?.fare ?? remaining.fare)}</b>
                </td>
                <td>
                  <b>
                    {selected?.time ?? remaining.time} {t("minutes")}
                  </b>
                </td>
              </motion.tr>
            </tbody>
          </table>
        </div>
      </Card>
      <div className="quick-actions">
        {[
          {
            key: "continueOriginal" as const,
            icon: "journey" as const,
            action: () => {
              s.setDestination(s.originalTo)
              setDest(s.originalTo)
              setChoice(null)
              s.notify("continuing")
            },
          },
          {
            key: "changeDestination" as const,
            icon: "pin" as const,
            action: () => {
              setDest(s.destination)
              setEdit(!edit)
            },
          },
          {
            key: "nearbyAction" as const,
            icon: "map" as const,
            action: () =>
              document
                .getElementById("nearby-transport")
                ?.scrollIntoView({ behavior: "smooth", block: "start" }),
          },
          {
            key: "replan" as const,
            icon: "route" as const,
            action: scrollAlternatives,
          },
        ].map((a) => (
          <motion.button
            key={a.key}
            whileHover={{ y: -4 }}
            whileTap={{ scale: 0.98 }}
            onClick={a.action}
          >
            <span>
              <Icon name={a.icon} size={20} />
            </span>
            {t(a.key)}
            <Icon name="arrow" size={15} />
          </motion.button>
        ))}
      </div>
      <AnimatePresence>
        {edit && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
          >
            <Card className="destination-editor">
              <Field label={t("newDestination")}>
                <PlaceSearchInput
                  value={dest}
                  onChange={(name) => setDest(name)}
                  onSelect={(p) => setDest(p.name)}
                  placeholder={t("newDestination")}
                />
              </Field>
              <Button
                onClick={() => {
                  if (dest.trim()) {
                    s.setDestination(dest)
                    setEdit(false)
                    setChoice(null)
                  }
                }}
              >
                {t("applyDestination")}
              </Button>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
      <section id="nearby-transport">
        <div className="section-heading">
          <div>
            <span className="eyebrow">{t("nearbyLabel")}</span>
            <h2>{t("nearby")}</h2>
            <p>{t("nearestFirst", { place: place(s.currentLocation) })}</p>
          </div>
          <EstimateBadge />
        </div>
        <div className="nearby-layout">
          <motion.div
            className="nearby-list"
            variants={stagger}
            initial="hidden"
            animate="show"
            key={s.currentLocation}
          >
            {nearbyList.map((stop, i) => (
              <motion.article
                className={`card nearby-row ${
                  hovered === stop.id ? "hovered" : ""
                }`}
                key={stop.id}
                onMouseEnter={() => setHovered(stop.id)}
                onMouseLeave={() => setHovered(null)}
                onFocus={() => setHovered(stop.id)}
                whileHover={{ y: -3 }}
              >
                <span className="nearby-rank">0{i + 1}</span>
                <ModeIcon mode={stop.mode} size={22} />
                <div className="stop-info">
                  <h3>{t(stop.type, { place: place(s.currentLocation) })}</h3>
                  <p>
                    {stop.connection === "metro"
                      ? t("metro")
                      : stop.connection === "train"
                        ? t("train")
                        : stop.connection}
                  </p>
                  {stop.stepFree && (
                    <Tag tone="green" tactile>
                      {t("stepFree")}
                    </Tag>
                  )}
                </div>
                <div className="stop-distance">
                  <span>
                    {t("walkDistance", { m: stop.distance, n: stop.minutes })}
                  </span>
                  <small>{t("headway")}</small>
                  <b>
                    {stop.headway} {t("minutes")}
                  </b>
                </div>
                <button
                  className="icon-button"
                  aria-label={t("showStop")}
                  onClick={() => {
                    setHovered(stop.id)
                    document
                      .querySelector(".nearby-layout .map-card")
                      ?.scrollIntoView({ behavior: "smooth", block: "center" })
                  }}
                >
                  <Icon name="external" size={17} />
                </button>
              </motion.article>
            ))}
          </motion.div>
          <MapCard
            nearby
            location={s.currentLocation}
            nearbyStops={nearbyList}
            highlightedPin={hovered}
            onPin={setHovered}
          />
        </div>
      </section>
      <section id="alternative-routes" className="alternatives-section">
        <div className="section-heading">
          <div>
            <span className="eyebrow">{t("alternativesLabel")}</span>
            <h2>{t("alternatives")}</h2>
            <p>
              {place(s.currentLocation)} → {place(s.destination)}
            </p>
          </div>
          <EstimateBadge />
        </div>
        <motion.div
          className="alternative-grid"
          role="radiogroup"
          aria-label={t("alternatives")}
          variants={stagger}
          initial="hidden"
          animate="show"
          key={s.currentLocation}
        >
          {alternatives.map((r, i) => (
            <div key={r.id}>
              <p className="alternative-name">
                {t((["directBus", "trainWalk", "metroShare"] as const)[i] ?? "alternatives")}
              </p>
              <RouteCard
                option={r}
                selected={choice === r.id}
                onSelect={() => {
                  setChoice(r.id)
                  s.notify("alternativeSelected")
                }}
                showMonthly={false}
              />
            </div>
          ))}
        </motion.div>
      </section>
    </main>
  )
}
