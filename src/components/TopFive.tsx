import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import * as Menubar from '@radix-ui/react-menubar'
import { useShop } from './common/useShop'
import Selected from '../assets/State=Selected.svg';
import Default from '../assets/State=Default.svg';
import star from '../assets/Catalog/Star.svg'
import { currencySymbol } from '../config/store';
import { fetchProducts, type ListedProduct } from './browse/storefront';
import { toShopProduct } from './homepage/ProductShelf';
import { money } from './homepage/homeData';

const TopFive: React.FC = () => {
  const [topFive, setTopFive] = useState<ListedProduct[]>([]);
  useEffect(() => {
    let live = true;
    fetchProducts({ sort: 'popular', limit: 5 })
      .then((r) => live && setTopFive(r.items))
      .catch(() => { /* menu just shows no products */ });
    return () => { live = false; };
  }, []);

  const { add, toggleWish, isWished } = useShop();
  const toShop = toShopProduct;

  return (
    <>
      <div className="flex flex-col justify-end items-center flex-grow-0 flex-shrink-0  overflow-hidden gap-3  pt-2 pb-8 ">
        <div className=" flex justify-start items-center flex-grow-0 flex-shrink-0 w-80 gap-1 pl-3  py-2">
          <div className="pl-2 flex justify-start items-center flex-grow-0 flex-shrink-0 relative gap-2.5">
            <img src={star} alt="Star" />
          </div>
          <div className=" flex justify-start items-center flex-grow h-6 relative gap-1">
            <p className=" flex-grow  text-base font-medium text-left text-[#0c111d]">
              Top 5 Products
            </p>
          </div>
        </div>
        {topFive.length === 0 && <p className="w-72 px-3 text-sm text-[#667085]">No products yet.</p>}
        {topFive.map((rels) => {
          const isSelected = isWished(`p-${rels.id}`);
          return (
            <div key={rels.id} className="min-w-[288px] myComponent hover:bg-gradient-to-r from-brand-200 to-brand-500 p-0.5 hover:rounded-2xl border border-[#eaecf0] rounded-xl">
            <div className="flex justify-start items-center flex-grow-0 flex-shrink-0 w-72 h-32 relative overflow-hidden gap-3 rounded-xl bg-white ">
            <div className="flex-grow-0 flex-shrink-0 w-32 h-32 relative overflow-hidden ">
              <Menubar.Item asChild>
                <Link to={`/detail/${rels.id}`} className="block outline-none">
                  {rels.image ? <img src={rels.image} alt={rels.name} className="w-32 h-32 left-[-1px] top-[-1px] object-contain bg-[#F2F4F7]" /> : <span className="block w-32 h-32 bg-[#F2F4F7]" aria-hidden />}
                </Link>
              </Menubar.Item>
              <button
                type="button"
                aria-label={isSelected ? 'Remove from wishlist' : 'Add to wishlist'}
                aria-pressed={isSelected}
                onClick={() => toggleWish(toShop(rels))}
                className="absolute top-2 left-2 h-6 w-6"
              >
                <img src={isSelected ? Selected : Default} alt="" className="h-6 w-6" />
              </button>
            </div>
            <div className="flex flex-col justify-between items-start self-stretch flex-grow px-4 py-3">
              <div className="flex flex-col justify-start items-start self-stretch flex-grow gap-1">
                <Menubar.Item asChild>
                  <Link to={`/detail/${rels.id}`} className="flex justify-start items-start self-stretch flex-grow-0 flex-shrink-0 relative overflow-hidden outline-none hover:text-brand-700">
                    <p className="line-clamp-2 font-medium w-[116px] text-sm" style={{ lineHeight: '1.2', maxHeight: '2.4em', overflow: 'hidden' }}>
                      {rels.name}
                    </p>
                  </Link>
                </Menubar.Item>
                <div className="flex justify-center items-start flex-grow-0 flex-shrink-0 relative">
                  <p className="flex-grow-0 flex-shrink-0 text-xs text-center text-brand-700">{currencySymbol()}</p>
                  <p className="flex-grow-0 flex-shrink-0 text-xs font-medium text-left text-brand-700">
                    {money(rels.price)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={!rels.inStock}
                onClick={() => add(toShop(rels))}
                className="flex justify-center items-center self-stretch flex-grow-0 flex-shrink-0 relative overflow-hidden gap-2 px-3.5 py-2 rounded-lg bg-white border border-[#d0d5dd] text-[#344054] hover:bg-brand-50 hover:text-brand-700 hover:border-brand-200 active:scale-[0.98] transition"
                style={{ boxShadow: "0px 1px 2px 0 rgba(16,24,40,0.05)" }}
              >
                <span className="text-sm font-medium">{rels.inStock ? 'Add to Cart' : 'Sold out'}</span>
              </button>
            </div>
          </div>
            </div>
          );
        })}
      </div>
    </>
  )
}

export default TopFive
