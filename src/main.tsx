import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource/marcellus/latin-400.css'
import './index.css'
import App from './App.tsx'
import { AppErrorBoundary } from './components/AppErrorBoundary.tsx'
import { preloadGuidesSection } from './guides/preloadGuides.ts'
import { directToolFromSearch } from './guides/routes.ts'
import { hasRememberedCharacter } from './hooks/useCharacter.ts'
import { LangProvider } from './i18n/LangProvider.tsx'
import { loadPlanningWorkspaceProgress } from './lib/planningWorkspaceProgress.ts'
import { reloadOnceForNewVersion } from './lib/reloadForNewVersion.ts'
import { applyNoCountParam, sendVisitBeacon } from './lib/visitBeacon.ts'

// Estas dos páginas casi nadie las abre: van en archivos aparte para no
// cargarlas con la portada.
const BuildCheckPage = lazy(() =>
  import('./check/BuildCheckPage.tsx').then((module) => ({ default: module.BuildCheckPage })),
)
const StatsPage = lazy(() =>
  import('./stats/StatsPage.tsx').then((module) => ({ default: module.StatsPage })),
)

// /check es el chequeo de build del relanzamiento; el resto sigue en la app anterior.
const isBuildCheck = /^\/check\/?$/.test(window.location.pathname)
// /estadisticas son las cifras del contador anónimo; piden la clave del servidor.
const isStats = /^\/estadisticas\/?$/.test(window.location.pathname)

const opensDirectlyOnGuides =
  !isBuildCheck &&
  !isStats &&
  (window.location.pathname.startsWith('/guias') ||
    directToolFromSearch(window.location.search) !== null ||
    (hasRememberedCharacter() && loadPlanningWorkspaceProgress()?.activeWorkspace === 'guias'))

// Tras subir una versión nueva, los trozos antiguos de la web ya no existen:
// se recarga una vez para coger la nueva en vez de caerse.
window.addEventListener('vite:preloadError', () => {
  void reloadOnceForNewVersion()
})

// `?nocount=1` marca este navegador para que no cuente (antes de avisar de la visita).
applyNoCountParam(window.location.search)

async function boot(): Promise<void> {
  if (opensDirectlyOnGuides) {
    // Al entrar o recargar en Actos descargamos la guía antes del primer
    // pintado: así nunca se desmonta la pantalla ni asoma «Abriendo las guías…».
    await Promise.race([
      preloadGuidesSection().catch(() => undefined),
      new Promise<void>((resolve) => {
        window.setTimeout(resolve, 1500)
      }),
    ])
  }

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <AppErrorBoundary>
        <LangProvider>
          <Suspense fallback={null}>
            {isStats ? <StatsPage /> : isBuildCheck ? <BuildCheckPage /> : <App />}
          </Suspense>
        </LangProvider>
      </AppErrorBoundary>
    </StrictMode>,
  )

  // Contador anónimo: solo en la web publicada, y nunca desde la página de cifras.
  if (import.meta.env.PROD && !isStats) sendVisitBeacon()
}

void boot()
