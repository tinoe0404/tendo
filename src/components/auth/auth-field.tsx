import type { InputHTMLAttributes } from "react";

const inputClassName =
  "mt-2 block h-10 w-full rounded-md border border-input bg-background px-3 text-sm shadow-xs outline-none transition focus-visible:ring-2 focus-visible:ring-ring";

export function AuthField({
  id,
  label,
  ...inputProps
}: InputHTMLAttributes<HTMLInputElement> & { id: string; label: string }) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <input id={id} className={inputClassName} {...inputProps} />
    </div>
  );
}
