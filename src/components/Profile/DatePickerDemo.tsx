interface BirthdayInputProps {
  id?: string;
  /** YYYY-MM-DD, or '' when not set. */
  value: string;
  onChange: (value: string) => void;
}

const today = () => new Date().toISOString().slice(0, 10);

/** Date-of-birth input; can't pick a future date. */
function DatePickerDemo({ id, value, onChange }: BirthdayInputProps) {
  return (
    <input
      id={id}
      type="date"
      value={value}
      min="1900-01-01"
      max={today()}
      onChange={(e) => onChange(e.target.value)}
      className="put w-full h-[42px] border border-[#d0d5dd] rounded-md px-3 text-black outline-none focus-visible:ring-4 focus-visible:ring-brand-100"
    />
  );
}

export default DatePickerDemo;
