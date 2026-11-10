import * as Switch from '@radix-ui/react-switch';
import { useCatalogFilters } from './filters';

function Instock() {
  const { filters, set } = useCatalogFilters();
  return (
    <div className="ml-2 my-2 flex justify-between items-center">
      <label className="text-xl font-semibold text-left text-[#0c111d] cursor-pointer" htmlFor="only-in-stock">
        Only in Stock
      </label>
      <Switch.Root
        id="only-in-stock"
        checked={filters.inStock}
        onCheckedChange={(v) => set('inStock', v)}
        className="w-9 h-5 rounded-full relative bg-[#d0d5dd] data-[state=checked]:bg-[#079455] outline-none cursor-pointer focus-visible:ring-4 focus-visible:ring-brand-100"
      >
        <Switch.Thumb className="block w-4 h-4 bg-white rounded-full shadow transition-transform duration-100 translate-x-0.5 will-change-transform data-[state=checked]:translate-x-[19px]" />
      </Switch.Root>
    </div>
  );
}

export default Instock;
