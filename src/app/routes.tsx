import { createBrowserRouter, Link, useRouteError } from "react-router"
import Layout from "./Layout"
import Home from "../pages/Home"
import Plan from "../pages/Plan"
import Journey from "../pages/Journey"
import { lazy, Suspense } from "react"
import { useI18n } from "../i18n"
import { EmptyState, Skeleton } from "../ui"
const Planner = lazy(() => import("../pages/Planner"))
function NotFound() {
  const { t } = useI18n()
  const err = useRouteError() as any
  if (err) {
    console.error("Router Caught Error:", err)
  }
  return (
    <main className="page-width error-page">
      <EmptyState
        title={t("errorTitle")}
        text={err?.message ? `${t("errorText")} (${err.message})` : t("errorText")}
        error
      >
        <Link className="button primary" to="/">
          {t("backHome")}
        </Link>
      </EmptyState>
    </main>
  )
}
export const router = createBrowserRouter(
  [
    {
      path: "/",
      Component: Layout,
      errorElement: <NotFound />,
      children: [
        { index: true, Component: Home },
        { path: "plan", Component: Plan },
        { path: "journey", Component: Journey },
        {
          path: "planner",
          element: (
            <Suspense
              fallback={
                <div className="page-width route-loading">
                  <Skeleton cards={3} />
                </div>
              }
            >
              <Planner />
            </Suspense>
          ),
        },
        { path: "*", Component: NotFound },
      ],
    },
  ],
  {
    basename:
      new URL(
        import.meta.env.BASE_URL,
        window.location.origin,
      ).pathname.replace(/\/$/, "") || "/",
  },
)
