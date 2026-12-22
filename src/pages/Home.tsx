import { useEffect, useState } from "react"
import { motion } from "framer-motion"
import { useNavigate } from "react-router"
import { modeKeys } from "../data"
import { useI18n } from "../i18n"
import { api } from "../api"
import {
  AnimatedNumber,
  BurdenLegend,
  Button,
  Card,
  EstimateBadge,
  Icon,
  ModeChip,
  stagger,
} from "../ui"

export default function Home() {
  const { t } = useI18n(),
    navigate = useNavigate()
  const [stats, setStats] = useState({
    avgBurden: 16.8,
    zonesAnalysed: 200,
    possibleMonthlySaving: 800,
  })

  useEffect(() => {
    api.getHomeStats()
      .then((data) => {
        setStats({
          avgBurden: data.avgBurden,
          zonesAnalysed: data.zonesAnalysed,
          possibleMonthlySaving: data.possibleMonthlySaving,
        })
      })
      .catch(() => {})
  }, [])
  return (
    <main className="page-width home-page">
      <section className="home-hero">
        <svg
          className="hero-lines"
          viewBox="0 0 650 230"
          fill="none"
          aria-hidden="true"
        >
          <g stroke="var(--hairline)" strokeWidth="1.2">
            <path d="M0 160h180l95-95h300M50 230h210l140-140h250M130 0v45l150 150h370" />
            {[
              [180, 160],
              [275, 65],
              [400, 90],
              [280, 195],
            ].map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r="5" fill="var(--page)" />
            ))}
          </g>
        </svg>
        <div className="hero-heading">
          <span className="eyebrow">
            <i className="tiny-dot" />
            {t("heroLabel")}
          </span>
          <h1>
            {t("tagline")}
            <span className="headline-dot">.</span>
          </h1>
          <p>{t("heroText")}</p>
        </div>
        <div className="hero-bottom">
          <span className="hero-connected">
            <Icon name="route" size={17} />
            {t("connected")}
          </span>
          <span className="hero-index">13.0827° N &nbsp; 80.2707° E</span>
        </div>
      </section>
      <div className="home-mode-row" aria-label={t("modeGuide")}>
        {modeKeys.map((m) => (
          <ModeChip key={m} mode={m} tooltip />
        ))}
      </div>
      <motion.div
        className="persona-grid"
        variants={stagger}
        initial="hidden"
        animate="show"
      >
        <Card tone="sage" className="persona-card" hover>
          <div className="persona-top">
            <span className="soft-icon">
              <Icon name="route" size={25} />
            </span>
            <span className="eyebrow">{t("passengerLabel")}</span>
            <span className="card-index">01</span>
          </div>
          <h2>{t("passenger")}</h2>
          <h3>{t("passengerTitle")}</h3>
          <p>{t("passengerText")}</p>
          <div className="persona-route" aria-hidden="true">
            <span />
            <i />
            <span />
            <i />
            <span />
          </div>
          <div className="persona-actions">
            <Button onClick={() => navigate("/plan")}>
              {t("planCta")}
              <Icon name="arrow" size={17} />
            </Button>
            <small>{t("noSignup")}</small>
          </div>
        </Card>
        <Card tone="lavender" className="persona-card" order={1} hover>
          <div className="persona-top">
            <span className="soft-icon">
              <Icon name="chart" size={25} />
            </span>
            <span className="eyebrow">{t("plannerLabel")}</span>
            <span className="card-index">02</span>
          </div>
          <h2>{t("cityPlanner")}</h2>
          <h3>{t("plannerPersonaTitle")}</h3>
          <p>{t("plannerText")}</p>
          <div className="persona-bars" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
            <i />
          </div>
          <div className="persona-actions">
            <Button kind="secondary" onClick={() => navigate("/planner")}>
              {t("plannerCta")}
              <Icon name="arrow" size={17} />
            </Button>
            <small>{t("cumta")}</small>
          </div>
        </Card>
      </motion.div>
      <div className="section-heading stats-heading">
        <div>
          <span className="eyebrow">{t("sampleCity")}</span>
          <h2>{t("affordability")}</h2>
        </div>
        <span className="quiet-line" />
      </div>
      <motion.div
        className="stat-board"
        variants={stagger}
        initial="hidden"
        animate="show"
      >
        <Card tone="sand" className="stat-tile" hover>
          <div className="stat-title">
            <span>{t("avgBurden")}</span>
            <Icon name="wallet" size={19} />
          </div>
          <strong>
            <AnimatedNumber value={stats.avgBurden} decimals={1} />
            <small>%</small>
          </strong>
          <p>
            <i className="burden-dot orange" />
            {t("elevatedNote")}
          </p>
          <EstimateBadge />
        </Card>
        <Card tone="sky" className="stat-tile" order={1} hover>
          <div className="stat-title">
            <span>{t("wardsAnalysed")}</span>
            <Icon name="map" size={19} />
          </div>
          <strong>
            <AnimatedNumber value={stats.zonesAnalysed} />
          </strong>
          <p>{t("acrossCity")}</p>
          <EstimateBadge />
        </Card>
        <Card tone="apricot" className="stat-tile" order={2} hover>
          <div className="stat-title">
            <span>{t("monthlySaving")}</span>
            <Icon name="leaf" size={19} />
          </div>
          <strong>
            <AnimatedNumber value={stats.possibleMonthlySaving} currency />
          </strong>
          <p>{t("perCommuter")}</p>
          <span className="stat-handnote">{t("kinderCommute")}</span>
          <EstimateBadge />
        </Card>
      </motion.div>
      <div className="home-burden-guide">
        <span>{t("burdenGuide")}</span>
        <BurdenLegend />
      </div>
    </main>
  )
}
