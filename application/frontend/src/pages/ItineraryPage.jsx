import { useEffect, useState } from "react";
import AppNavbar from "../components/AppNavbar.jsx";
import TripSummary from "../components/TripSummary.jsx";
import FlightRecommendation from "../components/FlightRecommendation.jsx";
import AccommodationCarousel from "../components/AccommodationCarousel.jsx";
import AdvisoriesPanel from "../components/AdvisoriesPanel.jsx";
import ItineraryList from "../components/ItineraryList.jsx";
import BudgetBreakdown from "../components/BudgetBreakdown.jsx";
import LoadingState from "../components/LoadingState.jsx";
import ErrorState from "../components/ErrorState.jsx";
import { LocalCurrencyProvider } from "../context/LocalCurrencyContext.jsx";
import { useLocalCurrency } from "../hooks/useLocalCurrency.js";
import { useTripDetail } from "../hooks/useTripDetail.js";
import { estimateTransportation } from "../lib/itinerary.js";

function ItineraryContent() {
    const { tripId, trip, summary, loading, error } = useTripDetail();
    const { loadLocalRate } = useLocalCurrency();
    const [budgetRows, setBudgetRows] = useState({ flight: 0, accommodation: 0, activities: 0, food: 0, transportation: 0 });

    useEffect(() => {
        if (trip) loadLocalRate(trip);
    }, [trip, loadLocalRate]);

    const travelers = Math.max(1, Number(summary?.travelers) || 1);

    useEffect(() => {
        if (!trip) return;
        setBudgetRows((current) => ({ ...current, transportation: estimateTransportation(trip, travelers) }));
    }, [trip, travelers]);

    function setRow(key) {
        return (amount) => setBudgetRows((current) => ({ ...current, [key]: amount }));
    }

    function setItineraryCosts({ activities, food }) {
        setBudgetRows((current) => ({ ...current, activities, food }));
    }

    return (
        <div className="min-h-screen bg-[#0b1728] text-white">
            <AppNavbar active="trips" />

            <main className="flex justify-center px-10 py-8 max-[900px]:px-4">
                <article className="w-full max-w-4xl rounded-lg border border-glass-border bg-glass-bg p-7 shadow-[0_25px_55px_rgba(0,0,0,0.28)]">
                    <h1 className="font-heading text-3xl">Your Trip to {summary?.destination || "..."}</h1>
                    <p className="mt-1 text-white/78">Your personalized trip plan is ready. Review each recommendation below.</p>

                    {loading && (
                        <div className="mt-6">
                            <LoadingState message="Loading your trip…" />
                        </div>
                    )}
                    {!loading && error && (
                        <div className="mt-6">
                            <ErrorState message={error} />
                        </div>
                    )}

                    {!loading && !error && summary && (
                        <div className="mt-6 flex flex-col gap-8">
                            <TripSummary summary={summary} />

                            <section aria-labelledby="flight-title">
                                <h2 id="flight-title" className="font-heading text-2xl font-normal">Flight Recommendation</h2>
                                <div className="mt-3">
                                    <FlightRecommendation tripId={tripId} onCostChange={setRow("flight")} />
                                </div>
                            </section>

                            <section aria-labelledby="accommodation-title">
                                <h2 id="accommodation-title" className="font-heading text-2xl font-normal">Accommodation Recommendation</h2>
                                <div className="mt-3">
                                    <AccommodationCarousel tripId={tripId} travelers={travelers} onCostChange={setRow("accommodation")} />
                                </div>
                            </section>

                            <AdvisoriesPanel tripId={tripId} />

                            <section aria-labelledby="itinerary-title">
                                <h2 id="itinerary-title" className="font-heading text-2xl font-normal">Itinerary</h2>
                                <div className="mt-3">
                                    <ItineraryList trip={trip} tripId={tripId} travelers={travelers} onCostsChange={setItineraryCosts} />
                                </div>
                            </section>

                            <BudgetBreakdown rows={budgetRows} ceiling={summary.budget} />
                        </div>
                    )}
                </article>
            </main>
        </div>
    );
}

export default function ItineraryPage() {
    return (
        <LocalCurrencyProvider>
            <ItineraryContent />
        </LocalCurrencyProvider>
    );
}
