import { ReactNode, useId } from 'react';
import * as Checkbox from '@radix-ui/react-checkbox';
import { CheckIcon } from '@radix-ui/react-icons';

/** One checkbox row in a sidebar filter list. */
export default function FilterCheck({
  checked, onChange, label, count,
}: { checked: boolean; onChange: () => void; label: ReactNode; count?: number }) {
  const id = useId();
  return (
    <div className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-brand-50 group">
      <Checkbox.Root
        id={id}
        checked={checked}
        onCheckedChange={onChange}
        className="flex shrink-0 h-5 w-5 items-center justify-center rounded-md border border-[#d0d5dd] bg-white text-white outline-none data-[state=checked]:bg-brand-700 data-[state=checked]:border-brand-700 focus-visible:ring-4 focus-visible:ring-brand-100"
      >
        <Checkbox.Indicator>
          <CheckIcon />
        </Checkbox.Indicator>
      </Checkbox.Root>
      <label htmlFor={id} className={`flex flex-1 items-center gap-1 text-sm font-medium cursor-pointer select-none ${checked ? 'text-brand-700' : 'text-[#475467] group-hover:text-brand-700'}`}>
        {label}
      </label>
      {count !== undefined && <span className="text-xs text-[#98A2B3]">{count}</span>}
    </div>
  );
}
