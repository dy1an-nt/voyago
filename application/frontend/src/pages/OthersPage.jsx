import { useState } from "react";
import AppNavbar from "../components/AppNavbar.jsx";
import StepBar from "../components/StepBar.jsx";
import Button from "../components/Button.jsx";
import { useWizard } from "../hooks/useWizard.js";

function validateFields({ startDate, endDate, city, region, zip, travelers }) {
    if (!startDate || !endDate || !city.trim() || !region.trim() || !zip.trim()) {
        return "Please complete all trip details, including your city, state, and zip code.";
    }
    if (endDate < startDate) return "End date must be on or after the start date.";
    if (!Number.isInteger(travelers) || travelers < 1 || travelers > 99) {
        return "Number of travelers must be between 1 and 99.";
    }
    return "";
}

export default function OthersPage() {
    const { destination, destinationId, budget, interests, startDate, endDate, travelers, locationCity, locationRegion, locationZip, setTripDetails } =
        useWizard();

    const [form, setForm] = useState({
        startDate: startDate || "",
        endDate: endDate || "",
        travelers: travelers || 1,
        city: locationCity || "",
        region: locationRegion || "",
        zip: locationZip || "",
    });
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    function updateField(field, value) {
        setForm((current) => ({ ...current, [field]: value }));
    }

    function handleSubmit(event) {
        event.preventDefault();
        const message = validateFields({ ...form, travelers: Number(form.travelers) });
        if (message) {
            setError(message);
            return;
        }
        setError("");
        setSubmitting(true);

        setTripDetails({
            startDate: form.startDate,
            endDate: form.endDate,
            travelers: Number(form.travelers),
            locationCity: form.city.trim(),
            locationRegion: form.region.trim(),
            locationZip: form.zip.trim(),
        });

        const pendingTrip = {
            destination,
            destinationId,
            budget: Number(budget),
            interests: Array.isArray(interests) ? interests : [],
            startDate: form.startDate,
            endDate: form.endDate,
            currentLocation: [form.city.trim(), form.region.trim(), form.zip.trim()].join(", "),
            travelers: Number(form.travelers),
        };
        sessionStorage.setItem("voyagoPendingTrip", JSON.stringify(pendingTrip));

        // Loading.html is still a legacy page outside the SPA - a real
        // navigation is required, not client-side routing.
        window.location.href = "/Loading.html";
    }

    const isValid = !validateFields({ ...form, travelers: Number(form.travelers) });

    return (
        <div className="min-h-screen bg-[#0b1728] text-white">
            <AppNavbar active="trips" />

            <main className="flex justify-center px-10 py-8 max-[900px]:px-4">
                <section className="w-full max-w-2xl rounded-lg border border-glass-border bg-glass-bg p-7 shadow-[0_25px_55px_rgba(0,0,0,0.28)]">
                    <h1 className="font-heading text-3xl">Other trip details</h1>

                    <form className="mt-8 flex flex-col gap-5" onSubmit={handleSubmit}>
                        <div className="grid grid-cols-2 gap-4 max-[900px]:grid-cols-1">
                            <div className="flex flex-col gap-2">
                                <label htmlFor="start_date" className="text-sm font-bold text-text-muted">Start Date</label>
                                <input
                                    id="start_date"
                                    type="date"
                                    required
                                    value={form.startDate}
                                    onChange={(event) => updateField("startDate", event.target.value)}
                                    className="h-12 rounded-[9px] border border-white/50 bg-input-bg px-3.5 text-white outline-none focus:border-teal focus:shadow-focus"
                                />
                            </div>
                            <div className="flex flex-col gap-2">
                                <label htmlFor="end_date" className="text-sm font-bold text-text-muted">End Date</label>
                                <input
                                    id="end_date"
                                    type="date"
                                    required
                                    value={form.endDate}
                                    onChange={(event) => updateField("endDate", event.target.value)}
                                    className="h-12 rounded-[9px] border border-white/50 bg-input-bg px-3.5 text-white outline-none focus:border-teal focus:shadow-focus"
                                />
                            </div>
                        </div>

                        <div className="flex flex-col gap-2">
                            <label htmlFor="traveler_count" className="text-sm font-bold text-text-muted">Number of Travelers</label>
                            <input
                                id="traveler_count"
                                type="number"
                                min={1}
                                max={99}
                                step={1}
                                required
                                value={form.travelers}
                                onChange={(event) => updateField("travelers", event.target.value)}
                                className="h-12 rounded-[9px] border border-white/50 bg-input-bg px-3.5 text-white outline-none focus:border-teal focus:shadow-focus"
                            />
                        </div>

                        <fieldset className="flex flex-col gap-2">
                            <legend className="text-sm font-bold text-text-muted">Current Location</legend>
                            <div className="flex gap-3 max-[900px]:flex-col">
                                <input
                                    aria-label="City"
                                    type="text"
                                    maxLength={80}
                                    autoComplete="off"
                                    placeholder="city"
                                    required
                                    value={form.city}
                                    onChange={(event) => updateField("city", event.target.value)}
                                    className="h-12 flex-1 rounded-[9px] border border-white/50 bg-input-bg px-3.5 text-white outline-none focus:border-teal focus:shadow-focus"
                                />
                                <input
                                    aria-label="State"
                                    type="text"
                                    maxLength={30}
                                    autoComplete="off"
                                    placeholder="state"
                                    required
                                    value={form.region}
                                    onChange={(event) => updateField("region", event.target.value)}
                                    className="h-12 flex-1 rounded-[9px] border border-white/50 bg-input-bg px-3.5 text-white outline-none focus:border-teal focus:shadow-focus"
                                />
                                <input
                                    aria-label="Zip code"
                                    type="text"
                                    maxLength={10}
                                    autoComplete="off"
                                    inputMode="numeric"
                                    placeholder="zip code"
                                    required
                                    value={form.zip}
                                    onChange={(event) => updateField("zip", event.target.value)}
                                    className="h-12 flex-1 rounded-[9px] border border-white/50 bg-input-bg px-3.5 text-white outline-none focus:border-teal focus:shadow-focus"
                                />
                            </div>
                        </fieldset>

                        {error && <p className="text-sm text-danger-text">{error}</p>}

                        <div className="flex justify-end">
                            <Button type="submit" variant="primary" disabled={!isValid || submitting}>
                                {submitting ? "Building…" : "Build Itinerary"}
                            </Button>
                        </div>
                    </form>

                    <StepBar current="others" />
                </section>
            </main>
        </div>
    );
}
