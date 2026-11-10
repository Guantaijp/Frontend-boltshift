import React from 'react';
import FilterCheck from './FilterCheck';
import { useCatalogFilters } from './filters';

const BrandSection: React.FC = () => {
  const { filters, toggle, brands } = useCatalogFilters();
  return (
    <div className="pl-2 pb-2">
      {brands.length === 0 && <p className="px-2 py-1 text-sm text-[#667085]">No brands yet.</p>}
      {brands.map((b) => (
        <FilterCheck
          key={b.name}
          label={b.name}
          count={b.count}
          checked={filters.brands.includes(b.name)}
          onChange={() => toggle('brands', b.name)}
        />
      ))}
    </div>
  );
};

export default BrandSection;
