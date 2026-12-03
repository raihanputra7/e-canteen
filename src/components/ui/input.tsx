import * as React from "react";

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, id, className = "", ...props }, ref) => {
    const generatedId = React.useId();
    const inputId = id ?? generatedId;

    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label
            htmlFor={inputId}
            className="text-xs font-bold text-[#334155]"
          >
            {label}
          </label>
        )}
        <input
          id={inputId}
          ref={ref}
          className={`min-h-[46px] w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#002F63] focus:outline-none focus:ring-2 focus:ring-[#002F63]/15 disabled:bg-slate-100 disabled:text-slate-500 ${
            error ? "border-[#DC2626]" : "border-[#CBD5E1]"
          } ${className}`}
          {...props}
        />
        {error && <p className="text-xs font-medium text-[#DC2626]">{error}</p>}
      </div>
    );
  },
);
Input.displayName = "Input";
