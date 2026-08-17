import { Link } from "react-router-dom";

const CHIP_STYLES = {
    done: "border border-teal/50 bg-teal/15 text-teal",
    active: "border border-teal bg-teal/25 text-white",
    todo: "border border-white/28 bg-panel-dark text-white/72",
};

const CIRCLE_STYLES = {
    done: "bg-teal/25 text-teal",
    active: "bg-teal text-[#0b2135]",
    todo: "border border-white/45",
};

export default function StepChip({ label, state, to, index }) {
    const content = (
        <>
            <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${CIRCLE_STYLES[state]}`}>
                {index}
            </span>
            {label}
        </>
    );
    const className = `flex h-11 items-center gap-2 rounded-md px-4 text-sm font-bold no-underline ${CHIP_STYLES[state]}`;

    if (state === "done" && to) {
        return (
            <Link to={to} className={className}>
                {content}
            </Link>
        );
    }
    return <div className={className}>{content}</div>;
}
