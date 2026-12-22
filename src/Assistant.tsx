

import { useEffect, useRef, useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { useLocation, useNavigate } from "react-router"
import { adjustedWard, factorKeys, mapWards, money, routes } from "./data"
import { api } from "./api"
import { useI18n, type TranslationKey } from "./i18n"
import { useAppStore } from "./store"
import { Button, EstimateBadge, Icon, RouteLine, Tag, useDialog } from "./ui"

interface ChatMessage {
  role: "user" | "assistant"
  key?: TranslationKey
  raw?: string
  params?: Record<string, string | number>
  card?: "route" | "ward"
  routeCard?: {
    legs: Array<{ mode: any; fare: number }>
    fare: number
    time: number
    transfers: number
  }
}
export default function Assistant() {
  const { t, place } = useI18n(),
    s = useAppStore(),
    pathname = useLocation().pathname,
    navigate = useNavigate(),
    planner = pathname === "/planner",
    reduced = useReducedMotion()
  const selectedWard =
      mapWards.find((w) => w.id === s.selectedWard) ?? mapWards[0],
    ward = planner
      ? adjustedWard(selectedWard, s.incomeFilter, s.modeFilter)
      : selectedWard
  const [messages, setMessages] = useState<ChatMessage[]>([
      { role: "assistant", key: planner ? "chatPlannerHello" : "chatHello" },
    ]),
    [input, setInput] = useState(""),
    [loading, setLoading] = useState(false),
    [recording, setRecording] = useState(false),
    [error, setError] = useState(false),
    [last, setLast] = useState(""),
    [serverQuickReplies, setServerQuickReplies] = useState<string[]>([]),
    [offline, setOffline] = useState(!navigator.onLine),
    [offlinePreview, setOfflinePreview] = useState(false)
  const close = () => s.setChatOpen(false),
    ref = useDialog(true, close),
    end = useRef<HTMLDivElement>(null),
    timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine)
    window.addEventListener("online", update)
    window.addEventListener("offline", update)
    return () => {
      window.removeEventListener("online", update)
      window.removeEventListener("offline", update)
      if (timer.current) clearTimeout(timer.current)
    }
  }, [])
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end", behavior: "instant" })
  }, [messages, loading, error])
  const question = (key: TranslationKey) => ({
    role: "user" as const,
    key,
    params: { n: ward.id },
  })
  const send = (text: string, key?: TranslationKey, retry = false) => {
    if (!text.trim() || loading) return
    setLast(text)
    setError(false)
    setInput("")
    setLoading(true)
    if (!retry)
      setMessages((m) => [
        ...m,
        key ? question(key) : { role: "user", raw: text },
      ])

    if (text.length > 400) {
      setLoading(false)
      setError(true)
      return
    }

    api.sendMessage({
      session_id: "ui_session",
      message: text,
      language: s.language,
      context: {
        screen: pathname,
        from: s.plan.from,
        to: s.plan.to,
        wardId: ward.id,
        location: s.currentLocation,
        traveller: s.traveller,
      },
    })
      .then((res) => {
        setLoading(false)
        const reply: ChatMessage = {
          role: "assistant",
          raw: res.text,
          card: res.card,
          routeCard: res.routeCard,
        }
        setMessages((m) => [...m, reply])
        if (res.quickReplies?.length) {
          setServerQuickReplies(res.quickReplies)
        }
      })
      .catch(() => {
        // Fallback to local canned response
        timer.current = setTimeout(() => {
          setLoading(false)
          const lower = text.toLowerCase()
          let reply: ChatMessage = {
            role: "assistant",
            key: "cheapReply",
            card: "route",
            params: {
              n: s.plan.trips,
              cost: money(25 * s.plan.trips),
              saving: money(Math.max(0, 1900 - 25 * s.plan.trips)),
            },
          }
          if (
            key === "wardQuestion" ||
            (planner && key !== "policyQuestion" && key !== "scaleQuestion") ||
            /ward|வார்டு/.test(lower)
          )
            reply = {
              role: "assistant",
              key: "wardReply",
              params: { n: ward.id, burden: ward.burden },
              card: "ward",
            }
          else if (key === "policyQuestion" || /policy|கொள்கை/.test(lower))
            reply = { role: "assistant", key: "policyReply" }
          else if (key === "scaleQuestion")
            reply = { role: "assistant", key: "scaleReply" }
          else if (key === "guindyQuestion" || /guindy|கிண்டி|down/.test(lower))
            reply = { role: "assistant", key: "guindyReply" }
          else if (key === "metroQuestion" || /metro|மெட்ரோ/.test(lower))
            reply = { role: "assistant", key: "metroReply" }
          setMessages((m) => [...m, reply])
        }, 500)
      })
  }
  const showMap = () => {
    s.setChatOpen(false)
    s.selectRoute(2)
    s.setMapHighlight(true)
    if (pathname !== "/plan" && pathname !== "/journey") navigate("/plan")
    window.setTimeout(() => {
      document.querySelector(".map-card")?.scrollIntoView({
        behavior: reduced ? "instant" : "smooth",
        block: "center",
      })
    }, 150)
  }
  const context = planner
    ? `${t("wardN", { n: ward.id })} · ${place(ward.name)}`
    : pathname === "/journey"
      ? `${place(s.currentLocation)} → ${place(s.destination)}`
      : `${place(s.plan.from)} → ${place(s.plan.to)}`
  const quickKeys: TranslationKey[] = planner
    ? ["wardQuestion", "policyQuestion", "scaleQuestion"]
    : ["cheaperQuestion", "guindyQuestion", "metroQuestion"]
  return (
    <motion.div
      className="chat-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <div className="chat-backdrop" onMouseDown={close} />
      <motion.aside
        className="assistant-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="assistant-title"
        ref={ref}
        initial={{ x: reduced ? 0 : "100%", opacity: reduced ? 0 : 1 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: reduced ? 0 : "100%", opacity: 0 }}
        transition={
          reduced
            ? { duration: 0.15 }
            : { type: "spring", stiffness: 280, damping: 30 }
        }
        drag={window.innerWidth <= 600 && !reduced ? "y" : false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.5 }}
        onDragEnd={(_, info) => {
          if (info.offset.y > 100 || info.velocity.y > 600) close()
        }}
      >
        <div className="mobile-drag-handle" />
        <header className="assistant-header">
          <span className="assistant-avatar">
            <Icon name="chat" size={24} />
          </span>
          <div>
            <h2 id="assistant-title">{t("assistant")}</h2>
            <p>{t("assistantSub")}</p>
          </div>
          <button
            className="icon-button"
            onClick={close}
            aria-label={t("close")}
          >
            <Icon name="close" size={20} />
          </button>
        </header>
        <div className="assistant-context">
          <Tag tone="sage">
            <Icon name={planner ? "chart" : "route"} size={13} />
            {context}
          </Tag>
          <button
            onClick={() => s.setLanguage(s.language === "en" ? "ta" : "en")}
            aria-label={t("switchLanguage")}
          >
            {s.language === "en" ? "தமிழ்" : "English"}
            <Icon name="chevron" size={12} />
          </button>
        </div>
        <div className="assistant-status">
          <span>
            <i className="status-dot" />
            {t(offline || offlinePreview ? "savedAnswers" : "sampleAnswers")}
          </span>
          <button onClick={() => setOfflinePreview(!offlinePreview)}>
            {t(offlinePreview ? "onlinePreview" : "offlinePreview")}
          </button>
        </div>
        <div
          className="messages"
          role="log"
          aria-label={t("assistant")}
          aria-live="polite"
          aria-relevant="additions text"
        >
          <span className="chat-date">{t("today")}</span>
          <AnimatePresence initial={false}>
            {messages.map((message, i) => (
              <motion.div
                key={i}
                className={`message ${message.role}`}
                initial={{ opacity: 0, y: reduced ? 0 : 8 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <p>
                  {message.raw ?? t(message.key ?? "chatHello", message.params)}
                </p>
                {message.card === "route" && (
                  <div className="mini-route">
                    <RouteLine small legs={message.routeCard?.legs ?? routes[1].legs} />
                    <div className="mini-route-fare">
                      <strong>₹{message.routeCard?.fare ?? 25}</strong>
                      <span>
                        {message.routeCard?.time ?? 55} {t("minutes")} · {message.routeCard?.transfers ?? 1} {t("transfers")}
                      </span>
                    </div>
                    <Button kind="secondary" icon="map" onClick={showMap}>
                      {t("showMap")}
                    </Button>
                  </div>
                )}
                {message.card === "ward" && (
                  <div className="mini-reasons">
                    {factorKeys.map((key, i) => (
                      <div key={key}>
                        <span>
                          {t(key)}
                          <b>{ward.factors[i]}%</b>
                        </span>
                        <i>
                          <motion.em
                            initial={{ width: 0 }}
                            animate={{ width: `${ward.factors[i]}%` }}
                            transition={{ duration: reduced ? 0.1 : 0.5 }}
                          />
                        </i>
                      </div>
                    ))}
                  </div>
                )}
                {message.role === "assistant" && i > 0 && <EstimateBadge />}
                <time>{i === 0 ? "18:42" : t("now")}</time>
              </motion.div>
            ))}
          </AnimatePresence>
          {loading && (
            <div
              className="message assistant typing"
              aria-label={t("preparing")}
            >
              {[0, 1, 2].map((i) => (
                <motion.i
                  key={i}
                  animate={reduced ? { opacity: [0.5, 1] } : { y: [0, -3, 0] }}
                  transition={{
                    repeat: Infinity,
                    duration: 0.9,
                    delay: i * 0.14,
                  }}
                />
              ))}
            </div>
          )}
          {error && (
            <div className="chat-error" role="alert">
              <Icon name="info" size={17} />
              <p>{t("chatError")}</p>
              <Button
                kind="secondary"
                onClick={() => send(last.slice(0, 400), undefined, true)}
              >
                {t("retryMessage")}
              </Button>
            </div>
          )}
          <div ref={end} />
        </div>
        <div className="quick-replies">
          {serverQuickReplies.length > 0
            ? serverQuickReplies.map((qr) => (
                <motion.button
                  key={qr}
                  disabled={loading}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => {
                    send(qr)
                    setServerQuickReplies([])
                  }}
                >
                  {qr}
                  <Icon name="plus" size={12} />
                </motion.button>
              ))
            : quickKeys.map((key) => (
                <motion.button
                  key={key}
                  disabled={loading}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => send(t(key, { n: ward.id }), key)}
                >
                  {t(key, { n: ward.id })}
                  <Icon name="plus" size={12} />
                </motion.button>
              ))}
        </div>
        {recording ? (
          <div className="recording-row">
            <span className="recording-indicator" />
            <div className="waveform">
              {[9, 17, 25, 13, 21, 27, 14, 20].map((h, i) => (
                <motion.i
                  key={i}
                  animate={{ height: reduced ? h : [h * 0.5, h, h * 0.7] }}
                  transition={{
                    repeat: Infinity,
                    duration: 1,
                    delay: i * 0.07,
                  }}
                />
              ))}
            </div>
            <span>{t("recording")}</span>
            <button onClick={() => setRecording(false)}>{t("cancel")}</button>
            <button
              aria-label={t("usePreview")}
              onClick={() => {
                setRecording(false)
                setInput(t("cheaperQuestion"))
              }}
            >
              <Icon name="check" size={19} />
            </button>
          </div>
        ) : (
          <form
            className="chat-composer"
            onSubmit={(e) => {
              e.preventDefault()
              send(input)
            }}
          >
            <button
              type="button"
              className="icon-button"
              aria-label={t("voice")}
              onClick={() => setRecording(true)}
            >
              <Icon name="mic" size={20} />
            </button>
            <input
              aria-label={t("messagePlaceholder")}
              placeholder={t("messagePlaceholder")}
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <motion.button
              type="submit"
              aria-label={t("send")}
              disabled={!input.trim() || loading}
              whileTap={{ scale: 0.98 }}
            >
              <Icon name="send" size={18} />
            </motion.button>
          </form>
        )}
        <footer className="assistant-footer">
          <Icon name="info" size={12} />
          {t("chatFooter")}
        </footer>
      </motion.aside>
    </motion.div>
  )
}
