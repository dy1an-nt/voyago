import StepChip from "./StepChip.jsx";

const STEPS = [
    { key: "destination", label: "Destination", to: "/app/Destination" },
    { key: "budget", label: "Budget", to: "/app/Budget" },
    { key: "interest", label: "Interest", to: "/app/Interest" },
    { key: "others", label: "Others", to: "/app/Others" },
];

export default function StepBar({ current }) {
    const currentIndex = STEPS.findIndex((step) => step.key === current);

    return (
        <div className="mt-8 flex items-center gap-2 overflow-x-auto">
            {STEPS.map((step, index) => {
                const state = index < currentIndex ? "done" : index === currentIndex ? "active" : "todo";
                return (
                    <div key={step.key} className="flex items-center gap-2">
                        <StepChip label={step.label} state={state} to={step.to} index={index + 1} />
                        {index < STEPS.length - 1 && <span className="h-0.5 w-8 shrink-0 bg-white/25" />}
                    </div>
                );
            })}
        </div>
    );
}
