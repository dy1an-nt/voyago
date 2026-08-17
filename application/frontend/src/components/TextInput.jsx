export default function TextInput({ error, className = "", ...props }) {
    return (
        <div
            className={`flex h-12 items-center gap-3 rounded-[9px] border bg-input-bg px-3.5 ${
                error ? "border-danger-border bg-[rgba(105,15,24,0.28)]" : "border-white/50 focus-within:border-teal focus-within:shadow-focus"
            } ${className}`}
        >
            <input
                className="flex-1 border-none bg-transparent text-[15px] text-white outline-none placeholder:text-white/60"
                {...props}
            />
        </div>
    );
}
