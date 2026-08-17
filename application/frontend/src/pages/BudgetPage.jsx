import { useState } from "react";
import { useNavigate } from "react-router-dom";
import AppNavbar from "../components/AppNavbar.jsx";
import StepBar from "../components/StepBar.jsx";
import Button from "../components/Button.jsx";
import { useWizard } from "../hooks/useWizard.js";

const MIN = 0;
const MAX = 50000;

function clamp(value) {
    return Math.max(MIN, Math.min(MAX, Math.round(Number(value) || 0)));
}

function format(value) {
    return Number(value).toLocaleString("en-US");
}

export default function BudgetPage() {
    const { budget, setBudget } = useWizard();
    const navigate = useNavigate();
    const [amount, setAmount] = useState(budget > 0 ? budget : 5000);
    const [inputValue, setInputValue] = useState(format(budget > 0 ? budget : 5000));

    function updateAmount(value) {
        const clamped = clamp(value);
        setAmount(clamped);
        return clamped;
    }

    function handleSliderChange(event) {
        const clamped = updateAmount(event.target.value);
        setInputValue(format(clamped));
    }

    function handleInputChange(event) {
        const digitsOnly = event.target.value.replace(/[^0-9]/g, "");
        setInputValue(event.target.value);
        updateAmount(digitsOnly);
    }

    function handleInputBlur() {
        setInputValue(format(amount));
    }

    function handleNext() {
        if (!amount) return;
        setBudget(amount);
        navigate("/app/Interest");
    }

    return (
        <div className="min-h-screen bg-[#0b1728] text-white">
            <AppNavbar active="trips" />

            <main className="flex justify-center px-10 py-8 max-[900px]:px-4">
                <section className="w-full max-w-2xl rounded-lg border border-glass-border bg-glass-bg p-7 shadow-[0_25px_55px_rgba(0,0,0,0.28)]">
                    <h1 className="font-heading text-3xl">Tell me your budget</h1>

                    <div className="mt-8">
                        <input
                            type="range"
                            min={MIN}
                            max={MAX}
                            step={100}
                            value={amount}
                            onChange={handleSliderChange}
                            aria-label="Budget amount"
                            className="w-full accent-teal"
                        />
                        <div className="mt-1 flex justify-between text-xs text-white/60">
                            <span>$0</span>
                            <span>$50,000</span>
                        </div>
                    </div>

                    <div className="mt-6 flex h-14 w-full items-center gap-2 rounded-[9px] border border-white/50 bg-input-bg px-4">
                        <span className="text-xl text-white/70" aria-hidden="true">$</span>
                        <input
                            type="text"
                            inputMode="numeric"
                            value={inputValue}
                            onChange={handleInputChange}
                            onBlur={handleInputBlur}
                            aria-label="Enter budget amount"
                            className="flex-1 border-none bg-transparent text-2xl text-white outline-none"
                        />
                    </div>
                    {amount <= 0 && <p className="mt-2 text-xs text-danger-text">Please enter a budget greater than $0.</p>}

                    <div className="mt-6 flex justify-end">
                        <Button type="button" variant="primary" onClick={handleNext} disabled={amount <= 0}>
                            NEXT
                        </Button>
                    </div>

                    <StepBar current="budget" />
                </section>
            </main>
        </div>
    );
}
