import React from 'react';
import * as Accordion from '@radix-ui/react-accordion';
import down from '../../assets/chevron-down.svg';
import FilterCheck from './FilterCheck';
import { subKey, useCatalogFilters } from './filters';

/** Categories filter: departments expand to subcategory checkboxes. */
const SectionItems: React.FC = () => {
  const { filters, toggle, departments } = useCatalogFilters();

  return (
    <Accordion.Root className="pl-2 text-[#0C111D]" type="multiple">
      {departments.map((dept) => {
        const selected = dept.subcategories.filter((s) => filters.subcategories.includes(subKey(dept.name, s.name))).length;
        return (
          <Accordion.Item key={dept.name} value={dept.name}>
            <Accordion.Header className="flex">
              <Accordion.Trigger className="group flex flex-1 items-center justify-between py-2 px-2 rounded-md font-medium text-left text-[#0c111d] outline-none hover:bg-brand-50 hover:text-brand-700 focus-visible:bg-brand-50">
                <span className="flex items-center gap-2">
                  {dept.name}
                  {selected > 0 && (
                    <span className="px-1.5 rounded-full bg-brand-700 text-white text-xs font-semibold">{selected}</span>
                  )}
                </span>
                <img src={down} alt="" className="transition-transform duration-300 group-data-[state=open]:rotate-180" />
              </Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Content className="pl-2">
              {dept.subcategories.map((s) => (
                <FilterCheck
                  key={s.name}
                  label={s.name}
                  count={s.count}
                  checked={filters.subcategories.includes(subKey(dept.name, s.name))}
                  onChange={() => toggle('subcategories', subKey(dept.name, s.name))}
                />
              ))}
            </Accordion.Content>
          </Accordion.Item>
        );
      })}
    </Accordion.Root>
  );
};

export default SectionItems;
