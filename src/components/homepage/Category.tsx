import { Link } from 'react-router-dom'
import bag from "../../assets/Shopping bags.svg"
import plus from '../../assets/2795_PlusSign_1024px_01_02 1.svg'
import CategoryCard from "./CategoryCard"
import type { HomeCategory } from './homeData'
import { shelfGrid, shelfSection, shelfTile } from './gridClasses'

const tile = shelfTile
const inner = "myComponent h-[128px] flex flex-col justify-center items-center gap-2 rounded-xl px-2"

/**
 * "Popular Categories". With `categories` (from the API: visible categories marked
 * "On homepage" in Admin → Categories) it shows those; without, the built-in sample grid.
 */
function Category({ title = 'Popular Categories', categories }: { title?: string; categories?: HomeCategory[] }) {
  return (
    <section className={shelfSection} aria-labelledby="popular-categories-title">
      <div className="flex items-center px-2 tab:px-4">
        <img src={bag} alt="" />
        <h2 id="popular-categories-title" className="mx-1 mt-2 text-2xl font-semibold text-black">{title}</h2>
      </div>
      {!categories ? <CategoryCard /> : (
        <div className={shelfGrid}>
          {categories.map((c) => (
            <Link key={c.id} to={`/category/${c.slug}`} className={tile}>
              <div className={inner + ' bg-white'}>
                {c.icon ? <img src={c.icon} alt="" className="h-12 w-12 object-contain" /> : <span className="h-12 w-12 rounded-full bg-brand-50" aria-hidden />}
                <p className="text-xs font-medium text-center text-black line-clamp-2">{c.name}</p>
              </div>
            </Link>
          ))}
          <Link to="/categories" className={tile}>
            <div className={inner + ' bg-[#EAECF0]'}>
              <img src={plus} alt="" className="h-12 w-12 object-contain" />
              <p className="text-xs font-medium text-center text-black">All Categories</p>
            </div>
          </Link>
        </div>
      )}
    </section>
  )
}

export default Category
