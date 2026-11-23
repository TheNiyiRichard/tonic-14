import { MotionConfig } from 'motion/react'
import { BatteryDay } from './components/BatteryDay'
import { Configurator } from './components/Configurator'
import { Facts } from './components/Facts'
import { Glows } from './components/Glows'
import { Footer } from './components/Footer'
import { Header } from './components/Header'
import { Hero } from './components/Hero'
import { Power } from './components/Power'
import { Statement } from './components/Statement'
import { TryKeys } from './components/TryKeys'
import { GlowProvider } from './context/GlowContext'

export default function App() {
  return (
    <GlowProvider>
      {/* Honours the visitor's reduced-motion setting for every Motion animation. */}
      <MotionConfig reducedMotion="user">
        <a
          href="#try"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-paper"
        >
          Skip to the details
        </a>
        <Header />
        <main>
          <Hero />
          <Statement />
          <TryKeys />
          <Facts />
          <Glows />
          <Power />
          <BatteryDay />
          <Configurator />
        </main>
        <Footer />
      </MotionConfig>
    </GlowProvider>
  )
}
