import { useCatalogFilters } from './filters';
import { currencySymbol } from '../../config/store';

const inputCls =
  'appearance-none border border-[#d0d5dd] rounded-md w-full py-2 px-3 text-black leading-tight outline-none focus:border-brand-300 focus:ring-4 focus:ring-brand-100';

function SectionPrice() {
  const { filters, set } = useCatalogFilters();
  const min = parseFloat(filters.minPrice);
  const max = parseFloat(filters.maxPrice);
  const invalid = !Number.isNaN(min) && !Number.isNaN(max) && min > max;

  return (
    <div className="my-2 px-4">
      <div className="flex items-end gap-2">
        <div className="flex flex-col flex-1 gap-1.5">
          <label htmlFor="price-min" className="text-xs font-medium text-[#344054]">Min</label>
          <input
            id="price-min"
            className={inputCls}
            type="number"
            inputMode="numeric"
            min={0}
            placeholder={currencySymbol()}
            value={filters.minPrice}
            onChange={(e) => set('minPrice', e.target.value)}
          />
        </div>
        <span className="pb-2.5 text-[#667085]" aria-hidden>–</span>
        <div className="flex flex-col flex-1 gap-1.5">
          <label htmlFor="price-max" className="text-xs font-medium text-[#344054]">Max</label>
          <input
            id="price-max"
            className={inputCls}
            type="number"
            inputMode="numeric"
            min={0}
            placeholder={currencySymbol()}
            value={filters.maxPrice}
            onChange={(e) => set('maxPrice', e.target.value)}
          />
        </div>
      </div>
      {invalid && <p className="mt-1.5 text-xs text-[#d92d20]">Min price is higher than max price.</p>}
    </div>
  );
}

export default SectionPrice;
