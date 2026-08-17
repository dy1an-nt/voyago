const VARIANTS = {
    primary:
        "border border-white/45 bg-primary text-white shadow-[inset_0_1px_8px_rgba(255,255,255,0.35)] hover:brightness-110",
    secondary: "border border-white/50 bg-[#122846cc] text-white hover:bg-teal/20",
    quiet: "border-none bg-transparent text-teal hover:text-white",
};

export default function Button({ variant = "primary", className = "", children, ...props }) {
    return (
        <button
            className={`inline-flex h-[46px] items-center justify-center gap-2.5 rounded-xl px-[22px] text-[15px] font-bold disabled:cursor-not-allowed disabled:pointer-events-none disabled:border-white/20 disabled:bg-[#78859466] disabled:text-white/55 ${VARIANTS[variant]} ${className}`}
            {...props}
        >
            {children}
        </button>
    );
}
