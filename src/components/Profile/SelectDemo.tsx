import * as Select from '@radix-ui/react-select';
import { CheckIcon, ChevronDownIcon } from '@radix-ui/react-icons';

/** Values must match GENDERS in the API. */
export const GENDER_OPTIONS = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
  { value: 'other', label: 'Other' },
  { value: 'prefer_not_to_say', label: 'Prefer not to say' },
];

interface GenderSelectProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
}

/** Gender picker; `value` is '' when nothing is chosen. */
function SelectDemo({ id, value, onChange }: GenderSelectProps) {
  const known = GENDER_OPTIONS.some((o) => o.value === value);
  return (
    <Select.Root value={known ? value : undefined} onValueChange={onChange}>
      <Select.Trigger
        id={id}
        className="inline-flex w-full h-[42px] px-3 items-center justify-between rounded-md bg-white border border-[#d0d5dd] text-base text-black outline-none focus-visible:ring-4 focus-visible:ring-brand-100 data-[placeholder]:text-[#667085]"
      >
        <Select.Value placeholder="Select gender" />
        <Select.Icon className="text-[#667085]">
          <ChevronDownIcon />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content
          position="popper"
          sideOffset={5}
          align="start"
          className="z-50 w-[var(--radix-select-trigger-width)] p-1 bg-white rounded-lg border border-[#eaecf0] shadow-[0px_10px_38px_-10px_rgba(22,_23,_24,_0.35),0px_10px_20px_-15px_rgba(22,_23,_24,_0.2)]"
        >
          <Select.Viewport>
            {GENDER_OPTIONS.map((o) => (
              <Select.Item
                key={o.value}
                value={o.value}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-md text-sm text-[#101828] select-none outline-none cursor-pointer data-[highlighted]:bg-brand-50 data-[highlighted]:text-brand-700"
              >
                <Select.ItemText>{o.label}</Select.ItemText>
                <Select.ItemIndicator>
                  <CheckIcon className="text-brand-700" />
                </Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}

export default SelectDemo;
