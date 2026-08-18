import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { createAuthenticatedTrip, rebuildItineraryWithoutInterest } from "../lib/tripBuilder.js";
import { saveProgressiveItineraryJob } from "../hooks/useProgressiveItinerary.js";

// The trip is created here and its daily plans are generated later, on the
// itinerary page. Holding the screen briefly keeps the handoff from flashing
// past before the traveler can read what happened.
const MINIMUM_LOADING_MS = 10000;

function readJob(key) {
    try {
        return JSON.parse(sessionStorage.getItem(key) || "null");
    } catch {
        return null;
    }
}

function wait(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

export default function LoadingPage() {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const isRebuild = searchParams.get("mode") === "rebuild";
    const [progress, setProgress] = useState({ value: 0, message: "Preparing your personalized journey..." });
    const [error, setError] = useState("");
    const [fallback, setFallback] = useState(null);
    const started = useRef(false);
    const cancelled = useRef(false);

    useEffect(() => {
        // The build writes to the database, so it must run once even though
        // StrictMode invokes effects twice in development.
        if (started.current) return undefined;
        started.current = true;

        const update = (value, message) =>
            setProgress({ value: Math.max(0, Math.min(100, Number(value) || 0)), message: message || "" });

        async function run() {
            const startedAt = Date.now();

            if (isRebuild) {
                const rebuildJob = readJob("voyagoRebuildJob");
                if (!rebuildJob) {
                    setError("There is no itinerary rebuild in progress.");
                    setFallback({ to: "/app/Trips", label: "Back to your trips" });
                    return;
                }
                try {
                    const tripId = await rebuildItineraryWithoutInterest(rebuildJob, { onProgress: update });
                    sessionStorage.removeItem("voyagoRebuildJob");
                    update(100, "Your itinerary is ready!");
                    navigate(`/app/Itinerary?tripId=${encodeURIComponent(tripId)}`, { replace: true });
                } catch (rebuildError) {
                    update(0, "We could not update your itinerary.");
                    setError(rebuildError.message);
                    setFallback({
                        to: `/app/Itinerary?tripId=${encodeURIComponent(rebuildJob.tripId)}`,
                        label: "Back to itinerary",
                    });
                }
                return;
            }

            const pendingTrip = readJob("voyagoPendingTrip");
            if (!pendingTrip) {
                update(0, "Unable to start itinerary preparation.");
                setError("Your trip details could not be found. Please return and enter them again.");
                setFallback({ to: "/app/Others", label: "Back to trip details" });
                return;
            }

            if (!localStorage.getItem("token")) {
                localStorage.removeItem("currentUser");
                update(0, "Log in to continue preparing your itinerary.");
                setError("Your login session is missing or expired. Log in again to continue with the trip details you already entered.");
                setFallback({ to: `/app/LogIn?returnTo=${encodeURIComponent("/app/Loading")}`, label: "Log in to continue" });
                return;
            }

            try {
                const job = await createAuthenticatedTrip(pendingTrip, { onProgress: update });
                if (cancelled.current) return;
                saveProgressiveItineraryJob(job);

                const remaining = Math.max(0, MINIMUM_LOADING_MS - (Date.now() - startedAt));
                if (remaining > 0) {
                    update(85, "Your trip is saved. Preparing the itinerary page...");
                    await wait(remaining);
                }
                if (cancelled.current) return;

                update(100, "Opening your itinerary while daily plans are prepared...");
                sessionStorage.removeItem("voyagoPendingTrip");
                navigate(`/app/Itinerary?tripId=${encodeURIComponent(job.tripId)}`, { replace: true });
            } catch (buildError) {
                if (cancelled.current) return;
                update(0, "We could not finish your itinerary.");
                setError(buildError.message);
                setFallback({ to: "/app/Others", label: "Back to trip details" });
            }
        }

        run();
        return undefined;
        // navigate is stable for a given router; re-running would restart the build.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isRebuild]);

    return (
        <div className="flex min-h-screen items-center justify-center bg-[#0b1728] px-6 text-white">
            <section className="w-full max-w-lg rounded-lg border border-glass-border bg-glass-bg p-8 text-center shadow-[0_25px_55px_rgba(0,0,0,0.28)]">
                <img src="/assets/Voyago-logo-hero.png" alt="VoyaGo" className="mx-auto h-16 w-auto" />

                <h1 className="mt-6 font-heading text-3xl">
                    {isRebuild ? "Updating your itinerary" : "Preparing your personalized journey"}
                </h1>
                <p className="mt-2 text-white/85" aria-live="polite">{progress.message}</p>

                <div
                    role="progressbar"
                    aria-valuenow={progress.value}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label="Itinerary preparation progress"
                    className="mt-6 flex items-center gap-3"
                >
                    <progress
                        value={progress.value}
                        max={100}
                        className="h-2 flex-1 overflow-hidden rounded-full border-none bg-white/15 [&::-moz-progress-bar]:bg-teal [&::-webkit-progress-bar]:bg-white/15 [&::-webkit-progress-value]:bg-teal"
                    >
                        {progress.value}%
                    </progress>
                    <span className="w-12 shrink-0 text-sm font-bold">{progress.value}%</span>
                </div>

                {error ? (
                    <p className="mt-5 text-sm text-danger-text" role="alert">{error}</p>
                ) : (
                    <p className="mt-5 text-sm text-white/70">Please wait while we get everything ready for you.</p>
                )}

                <Link
                    to={fallback?.to || "/app/Others"}
                    className="mt-6 inline-block rounded-xl border border-white/45 px-5 py-2.5 text-sm font-bold text-white hover:border-teal"
                >
                    {fallback?.label || "Cancel and go back"}
                </Link>
            </section>
        </div>
    );
}
