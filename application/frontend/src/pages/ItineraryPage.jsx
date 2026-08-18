import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AppNavbar from "../components/AppNavbar.jsx";
import TripSummary from "../components/TripSummary.jsx";
import FlightRecommendation from "../components/FlightRecommendation.jsx";
import AccommodationCarousel from "../components/AccommodationCarousel.jsx";
import AdvisoriesPanel from "../components/AdvisoriesPanel.jsx";
import ItineraryList from "../components/ItineraryList.jsx";
import BudgetBreakdown from "../components/BudgetBreakdown.jsx";
import WidgetBoundary from "../components/WidgetBoundary.jsx";
import LoadingState from "../components/LoadingState.jsx";
import ErrorState from "../components/ErrorState.jsx";
import { LocalCurrencyProvider } from "../context/LocalCurrencyContext.jsx";
import { useLocalCurrency } from "../hooks/useLocalCurrency.js";
import { useProgressiveItinerary } from "../hooks/useProgressiveItinerary.js";
import { useTripDetail } from "../hooks/useTripDetail.js";
import { estimateTransportation } from "../lib/itinerary.js";
import TripPlacesPanel from "../components/TripPlacesPanel.jsx";
import TravelSegmentPanel from "../components/TravelSegmentPanel.jsx";
import GroupConsensusPanel from "../components/GroupConsensusPanel.jsx";

const PARTIAL_LABELS = { budget: "budget", interests: "interests" };

function ItineraryContent() {
    const { tripId, trip, summary, loading, error, sessionExpired, partial, refetch } = useTripDetail();
    const { loadLocalRate } = useLocalCurrency();
    const [budgetRows, setBudgetRows] = useState({ flight: 0, accommodation: 0, activities: 0, food: 0, transportation: 0 });
    const [rowStatus, setRowStatus] = useState({ flight: "loading", accommodation: undefined });

    const progress = useProgressiveItinerary(tripId, refetch);

    useEffect(() => {
        if (trip) loadLocalRate(trip);
    }, [trip, loadLocalRate]);

    const travelers = Math.max(1, Number(summary?.travelers) || 1);

    useEffect(() => {
        if (!trip) return;
        setBudgetRows((current) => ({ ...current, transportation: estimateTransportation(trip, travelers) }));
    }, [trip, travelers]);

    const setFlightRow = useCallback(({ amount, status }) => {
        setBudgetRows((current) => ({ ...current, flight: amount }));
        setRowStatus((current) => ({ ...current, flight: status }));
    }, []);

    const setAccommodationRow = useCallback(({ amount, status }) => {
        setBudgetRows((current) => ({ ...current, accommodation: amount }));
        setRowStatus((current) => ({ ...current, accommodation: status }));
    }, []);

    const setItineraryCosts = useCallback(({ activities, food }) => {
        setBudgetRows((current) => ({ ...current, activities, food }));
    }, []);

    if (loading) {
        return (
            <main className="flex justify-center px-10 py-8 max-[900px]:px-4">
                <div className="w-full max-w-4xl">
                    <LoadingState message="Loading your trip…" />
                </div>
            </main>
        );
    }

    if (sessionExpired) {
        return (
            <main className="flex justify-center px-10 py-8 max-[900px]:px-4">
                <div className="w-full max-w-4xl">
                    <ErrorState message={error || "Your login has expired. Please log in again."} />
                    <Link
                        to={`/app/LogIn?returnTo=${encodeURIComponent(`/app/Itinerary${tripId ? `?tripId=${tripId}` : ""}`)}`}
                        className="mt-4 inline-block rounded-xl border border-white/45 bg-primary px-5 py-2.5 text-sm font-bold"
                    >
                        Log in to continue
                    </Link>
                </div>
            </main>
        );
    }

    if (error || !summary) {
        return (
            <main className="flex justify-center px-10 py-8 max-[900px]:px-4">
                <div className="w-full max-w-4xl">
                    <ErrorState message={error || "Could not load this trip."} />
                    <Link to="/app/Trips" className="mt-4 inline-block text-sm font-bold text-teal hover:text-white">
                        Back to your trips
                    </Link>
                </div>
            </main>
        );
    }

    return (
        <main className="flex justify-center px-10 py-8 max-[900px]:px-4">
            <article className="w-full max-w-4xl rounded-lg border border-glass-border bg-glass-bg p-7 shadow-[0_25px_55px_rgba(0,0,0,0.28)]">
                <h1 className="font-heading text-3xl">Your Trip to {summary.destination || "your destination"}</h1>
                <p className="mt-1 text-white/78">Your personalized trip plan is ready. Review each recommendation below.</p>
                <Link to={`/app/Packing?tripId=${tripId}`} className="mt-3 inline-block text-sm font-bold text-teal hover:text-white">
                    Open packing list
                </Link>

                {partial.length > 0 && (
                    <p className="mt-3 rounded-md border border-warn-bg bg-warn-bg/40 px-4 py-2 text-sm text-warn-text">
                        Some trip details could not be loaded ({partial.map((key) => PARTIAL_LABELS[key] || key).join(", ")}). The rest of your plan is shown below.
                    </p>
                )}

                <div className="mt-6 flex flex-col gap-8">
                    <WidgetBoundary label="Trip summary">
                        <TripSummary summary={summary} />
                    </WidgetBoundary>

                    <section aria-labelledby="flight-title">
                        <h2 id="flight-title" className="font-heading text-2xl font-normal">Flight Recommendation</h2>
                        <div className="mt-3">
                            <WidgetBoundary label="The flight recommendation">
                                <FlightRecommendation tripId={tripId} trip={trip} onCostChange={setFlightRow} />
                            </WidgetBoundary>
                        </div>
                    </section>

                    <section aria-labelledby="accommodation-title">
                        <h2 id="accommodation-title" className="font-heading text-2xl font-normal">Accommodation Recommendation</h2>
                        <div className="mt-3">
                            <WidgetBoundary label="Accommodation recommendations">
                                <AccommodationCarousel tripId={tripId} travelers={travelers} onCostChange={setAccommodationRow} />
                            </WidgetBoundary>
                        </div>
                    </section>

                    <WidgetBoundary label="Health and safety advisories">
                        <AdvisoriesPanel tripId={tripId} />
                    </WidgetBoundary>

                    <WidgetBoundary label="Nearby places and map">
                        <TripPlacesPanel trip={trip} tripId={tripId} onChanged={refetch} />
                    </WidgetBoundary>

                    <section aria-labelledby="itinerary-title">
                        <h2 id="itinerary-title" className="font-heading text-2xl font-normal">Itinerary</h2>
                        {progress.model && progress.model !== "Gemini" && (
                            <p className="mt-1 text-xs text-white/60">Daily plans prepared by {progress.model}.</p>
                        )}
                        <div className="mt-3">
                            <WidgetBoundary label="The daily itinerary">
                                <ItineraryList
                                    trip={trip}
                                    tripId={tripId}
                                    travelers={travelers}
                                    progress={progress}
                                    onCostsChange={setItineraryCosts}
                                />
                            </WidgetBoundary>
                        </div>
                    </section>

                    <WidgetBoundary label="Travel between itinerary stops">
                        <TravelSegmentPanel trip={trip} tripId={tripId} onChanged={refetch} />
                    </WidgetBoundary>

                    <WidgetBoundary label="Group itinerary consensus">
                        <GroupConsensusPanel tripId={tripId} />
                    </WidgetBoundary>

                    <WidgetBoundary label="The budget breakdown">
                        <BudgetBreakdown
                            rows={budgetRows}
                            ceiling={summary.budget}
                            rowStatus={rowStatus}
                            transportationNote={`${travelers} traveler${travelers === 1 ? "" : "s"}: estimated airport transfers plus $12 local transit per full destination day`}
                        />
                    </WidgetBoundary>
                </div>
            </article>
        </main>
    );
}

export default function ItineraryPage() {
    return (
        <div className="min-h-screen bg-[#0b1728] text-white">
            <AppNavbar active="trips" />
            <LocalCurrencyProvider>
                <ItineraryContent />
            </LocalCurrencyProvider>
        </div>
    );
}
