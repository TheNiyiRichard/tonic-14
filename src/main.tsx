import { StrictMode, lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'

// `?film` swaps the site for the frame-by-frame launch film (see src/film and scripts/render-film.mjs).
const Film = lazy(() => import('./film/Film'))
const filming = new URLSearchParams(window.location.search).has('film')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {filming ? (
      <Suspense fallback={null}>
        <Film />
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
)
