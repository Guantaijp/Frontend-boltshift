import React from 'react'
import bracelets from '../../assets/populartags/bracets.svg';
import earing from '../../assets/populartags/earing.svg';
import electronics from '../../assets/populartags/electronic.svg';
import hoodie from '../../assets/populartags/hoodies.svg';
import keyboard from '../../assets/populartags/keyboard.svg';
import lampshade from '../../assets/populartags/lampshade.svg';
import mackbook from '../../assets/populartags/mackbook.svg';
import phone from '../../assets/populartags/phones.svg';
import tablets from '../../assets/populartags/tablets.svg';
import watch from '../../assets/populartags/watches.svg';
import waterbotte from '../../assets/populartags/waterbottler.svg';
import tshirt from '../../assets/populartags/tshirts.svg';
import { useCatalogFilters } from './filters';

const popularTags: { tag: string; image: string }[] = [
  { tag: 'Electronic', image: electronics },
  { tag: 'Phone', image: phone },
  { tag: 'Tablets', image: tablets },
  { tag: 'T-shirt', image: tshirt },
  { tag: 'Hoodie', image: hoodie },
  { tag: 'Watch', image: watch },
  { tag: 'Macbook', image: mackbook },
  { tag: 'Earring', image: earing },
  { tag: 'Bracelets', image: bracelets },
  { tag: 'Keyboard', image: keyboard },
  { tag: 'Lampshade', image: lampshade },
  { tag: 'Waterbottle', image: waterbotte },
]

const PopularTag: React.FC = () => {
  const { filters, toggle } = useCatalogFilters()
  return (
    <div className="flex flex-wrap gap-2 px-2 py-2">
      {popularTags.map(({ tag, image }) => {
        const active = filters.tags.includes(tag)
        return (
          <button
            key={tag}
            type="button"
            aria-pressed={active}
            aria-label={tag}
            title={tag}
            onClick={() => toggle('tags', tag)}
            className={`rounded-full outline-none transition ${active ? 'ring-2 ring-brand-700 ring-offset-1 bg-brand-50' : 'hover:ring-2 hover:ring-brand-200'} focus-visible:ring-4 focus-visible:ring-brand-100`}
          >
            <img src={image} alt="" className="block" />
          </button>
        )
      })}
    </div>
  )
}

export default PopularTag
