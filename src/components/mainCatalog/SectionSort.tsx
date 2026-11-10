import { CheckIcon, ChevronDownIcon } from '@radix-ui/react-icons';
import {
    Select,
    SelectContent,
    SelectIcon,
    SelectItem,
    SelectItemIndicator,
    SelectItemText,
    SelectPortal,
    SelectTrigger,
    SelectValue,
    SelectViewport,
} from '@radix-ui/react-select';
import { SortKey, sortOptions, useCatalogFilters } from './filters';

const SectionSort = () => {
    const { filters, set } = useCatalogFilters();

    return (
        <div className='my-2'>
            <p id="sort-label" className="text-xs font-medium text-left text-[#344054] my-1">Sort By</p>
            <Select value={filters.sort} onValueChange={(v) => set('sort', v as SortKey)}>
                <SelectTrigger
                    aria-labelledby="sort-label"
                    className="inline-flex w-full p-2 py-3 items-center justify-between rounded-lg bg-white border border-[#d0d5dd] text-sm text-black outline-none focus:border-brand-300 focus:ring-4 focus:ring-brand-100"
                >
                    <SelectValue />
                    <SelectIcon className="text-[#667085]">
                        <ChevronDownIcon />
                    </SelectIcon>
                </SelectTrigger>
                <SelectPortal>
                    <SelectContent
                        position="popper"
                        sideOffset={5}
                        align='start'
                        className="z-50 bg-white w-[var(--radix-select-trigger-width)] rounded-lg border border-[#eaecf0] shadow-[0px_10px_38px_-10px_rgba(22,_23,_24,_0.35),0px_10px_20px_-15px_rgba(22,_23,_24,_0.2)]"
                    >
                        <SelectViewport className="w-full p-1">
                            {sortOptions.map((item) => (
                                <SelectItem
                                    key={item.value}
                                    value={item.value}
                                    className="text-sm text-[#0c111d] data-[highlighted]:outline-none data-[highlighted]:bg-brand-50 data-[highlighted]:text-brand-700 data-[state=checked]:font-semibold select-none outline-none rounded-md flex justify-between items-center gap-2 px-3 py-2 cursor-pointer"
                                >
                                    <SelectItemText>{item.label}</SelectItemText>
                                    <SelectItemIndicator className="text-brand-700">
                                        <CheckIcon />
                                    </SelectItemIndicator>
                                </SelectItem>
                            ))}
                        </SelectViewport>
                    </SelectContent>
                </SelectPortal>
            </Select>
        </div>
    );
};

export default SectionSort;
