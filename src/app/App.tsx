import { MotionConfig, useReducedMotion } from "framer-motion"
import { RouterProvider } from "react-router"
import { router } from "./routes"
export default function App() {
  const reduced = useReducedMotion()
  return (
    <MotionConfig reducedMotion="user" skipAnimations={!!reduced}>
      <RouterProvider router={router} />
    </MotionConfig>
  )
}
