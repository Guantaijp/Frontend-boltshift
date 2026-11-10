import { useEffect, useState } from "react"
import { useSearchParams } from "react-router-dom"
import Footer from "../Footer"
import Navbar from "../Navbar"
import CatalogCard from "./CatalogCard"
import Searchbar from "./Searchbar"
import Sections from "./Sections"
import { CatalogFiltersProvider } from "./filters"

const isDesktop = () => window.matchMedia('(min-width: 769px)').matches

function MainCatalog() {
   const [params] = useSearchParams()
   // Desktop: sidebar shown by default, the filter button hides/shows it.
   // Mobile: sidebar lives in a slide-over drawer opened by the same button.
   const [sidebarOpen, setSidebarOpen] = useState(true)
   const [drawerOpen, setDrawerOpen] = useState(false)

   const toggleFilters = () => (isDesktop() ? setSidebarOpen((o) => !o) : setDrawerOpen((o) => !o))

   useEffect(() => {
      if (!drawerOpen) return
      const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setDrawerOpen(false)
      document.addEventListener('keydown', onKey)
      document.body.style.overflow = 'hidden'
      return () => {
         document.removeEventListener('keydown', onKey)
         document.body.style.overflow = ''
      }
   }, [drawerOpen])

   return (
      <CatalogFiltersProvider initial={{ q: params.get('q') ?? '' }}>
         <div style={{ maxWidth: "100%" }}>
            <Navbar />
            <Searchbar />
            <div className="flex">
               {sidebarOpen && (
                  // Sticky: the filters stay in view while the products scroll (below a sticky navbar, if any).
                  // Long filter lists scroll inside it. self-start stops the flex row stretching it (which
                  // would stop it sticking); position is inline because App.css's global .sticky sets width: 100%.
                  <aside
                     className="hidden tab:block shrink-0 w-[300px] desk:w-[352px] ml-8 self-start overflow-y-auto overscroll-contain"
                     style={{ position: 'sticky', top: 'calc(var(--sticky-nav-h, 0px) + 16px)', maxHeight: 'calc(100vh - var(--sticky-nav-h, 0px) - 32px)' }}
                     aria-label="Filters"
                  >
                     <Sections />
                  </aside>
               )}
               <div className="flex-1 min-w-0 my-4">
                  <CatalogCard
                     onToggleFilters={toggleFilters}
                     filtersOpen={drawerOpen || sidebarOpen}
                  />
               </div>
            </div>
            <Footer />
         </div>

         {drawerOpen && (
            <div className="tab:hidden fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-label="Filters">
               <div className="absolute inset-0 bg-[#0c111d]/50" onClick={() => setDrawerOpen(false)} />
               <div className="relative w-[88%] max-w-[360px] h-full overflow-y-auto bg-white px-4 pb-6 shadow-xl">
                  <div className="sticky top-0 z-10 flex justify-end bg-white pt-3">
                     <button
                        type="button"
                        onClick={() => setDrawerOpen(false)}
                        className="px-3 py-1.5 rounded-lg bg-brand-700 text-white text-sm font-semibold"
                     >
                        Show results
                     </button>
                  </div>
                  <Sections />
               </div>
            </div>
         )}
      </CatalogFiltersProvider>
   )
}

export default MainCatalog
