import { useState } from "react";
import { useNavigate } from "react-router-dom";
import AppNavbar from "../components/AppNavbar.jsx";
import StepBar from "../components/StepBar.jsx";
import Button from "../components/Button.jsx";
import { useWizard } from "../hooks/useWizard.js";

export default function InterestPage() {
    const { interests, setInterests } = useWizard();
    const navigate = useNavigate();
    const [fields, setFields] = useState([interests[0] || "", interests[1] || "", interests[2] || ""]);

    function updateField(index, value) {
        setFields((current) => current.map((field, fieldIndex) => (fieldIndex === index ? value : field)));
    }

    function handleNext() {
        setInterests(fields.map((field) => field.trim()).filter(Boolean));
        navigate("/app/Others");
    }

    return (
        <div className="min-h-screen bg-[#0b1728] text-white">
            <AppNavbar active="trips" />

            <main className="flex justify-center px-10 py-8 max-[900px]:px-4">
                <section className="w-full max-w-2xl rounded-lg border border-glass-border bg-glass-bg p-7 shadow-[0_25px_55px_rgba(0,0,0,0.28)]">
                    <h1 className="font-heading text-3xl">Tell me your interest (Optional)</h1>

                    <div className="mt-8 flex flex-col gap-4">
                        {fields.map((value, index) => (
                            <div key={index} className="flex items-center gap-3">
                                <label htmlFor={`interest_${index + 1}`} className="text-white/70">
                                    {index + 1}.
                                </label>
                                <input
                                    id={`interest_${index + 1}`}
                                    type="text"
                                    maxLength={80}
                                    autoComplete="off"
                                    value={value}
                                    onChange={(event) => updateField(index, event.target.value)}
                                    aria-label={`${["First", "Second", "Third"][index]} interest`}
                                    className="h-12 flex-1 rounded-[9px] border border-white/50 bg-input-bg px-3.5 text-[15px] text-white outline-none placeholder:text-white/60 focus:border-teal focus:shadow-focus"
                                />
                            </div>
                        ))}
                    </div>

                    <div className="mt-6 flex justify-end">
                        <Button type="button" variant="primary" onClick={handleNext}>
                            NEXT
                        </Button>
                    </div>

                    <StepBar current="interest" />
                </section>
            </main>
        </div>
    );
}
