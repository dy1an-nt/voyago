import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    deleteTripInterest,
    fetchHealthRequirements,
    fetchTripAdvisories,
    fetchTripInterests,
    updateActivityWarning,
    updateHealthRequirement,
} from "../api/client.js";

function normalized(value) {
    return String(value || "").trim().toLowerCase();
}

function updateStoredInterests(tripId, removedKeyword) {
    try {
        const saved = JSON.parse(sessionStorage.getItem("voyagoInterests") || "[]");
        sessionStorage.setItem("voyagoInterests", JSON.stringify(saved.filter((item) => normalized(item) !== normalized(removedKeyword))));
        const contextKey = `voyagoTripContext:${tripId}`;
        const context = JSON.parse(localStorage.getItem(contextKey) || "{}");
        const interests = Array.isArray(context.interests) ? context.interests : [];
        localStorage.setItem(
            contextKey,
            JSON.stringify({ ...context, interests: interests.filter((item) => normalized(item) !== normalized(removedKeyword)) }),
        );
    } catch {
        // The database remains authoritative if session storage is malformed.
    }
}

export default function AdvisoriesPanel({ tripId }) {
    const [vaccinations, setVaccinations] = useState([]);
    const [warning, setWarning] = useState(null);
    const [healthRequirements, setHealthRequirements] = useState([]);
    const [healthError, setHealthError] = useState("");
    const [rebuilding, setRebuilding] = useState(false);
    const [rebuildMessage, setRebuildMessage] = useState("");
    const navigate = useNavigate();

    useEffect(() => {
        if (!tripId || !localStorage.getItem("token")) return undefined;
        const controller = new AbortController();
        let cancelled = false;
        fetchTripAdvisories(tripId, { signal: controller.signal })
            .then((advisories) => {
                if (cancelled) return;
                setVaccinations(advisories.vaccinationRequirements || []);
                setWarning(advisories.activityWarnings?.[0] || null);
            })
            .catch(() => {
                // Advisory failures stay hidden; never show an unverified generic warning.
            });
        fetchHealthRequirements(tripId, { signal: controller.signal })
            .then((result) => {
                if (!cancelled) setHealthRequirements(result.results || []);
            })
            .catch((error) => {
                if (!cancelled && error?.name !== "AbortError") setHealthError(error.message);
            });
        return () => {
            cancelled = true;
            controller.abort();
        };
    }, [tripId]);

    async function handleRebuild() {
        setRebuilding(true);
        setRebuildMessage("Removing the flagged interest...");
        try {
            const interests = await fetchTripInterests(tripId);
            const matched = interests.find((item) => normalized(item.keyword) === normalized(warning.interest));
            if (!matched) throw new Error("The flagged interest is no longer attached to this trip.");
            await deleteTripInterest(tripId, matched.tripInterestId);
            updateStoredInterests(tripId, matched.keyword);
            sessionStorage.setItem("voyagoRebuildJob", JSON.stringify({ tripId, removedInterest: matched.keyword }));
            navigate("/app/Loading?mode=rebuild");
        } catch (error) {
            setRebuilding(false);
            setRebuildMessage(error.message);
        }
    }

    async function handleHealthToggle(item) {
        setHealthError("");
        try {
            const updated = await updateHealthRequirement(tripId, item.healthRequirementId, !item.isCompleted);
            setHealthRequirements((current) => current.map((entry) => entry.healthRequirementId === updated.healthRequirementId ? updated : entry));
        } catch (error) {
            setHealthError(error.message);
        }
    }

    async function handleWarningStatus(status) {
        try {
            const advisories = await updateActivityWarning(tripId, warning.warningKey, status);
            setWarning(advisories.activityWarnings?.[0] || null);
        } catch (error) {
            setRebuildMessage(error.message);
        }
    }

    return (
        <>
            {healthRequirements.length > 0 && (
                <section aria-labelledby="health-checklist-title">
                    <h2 id="health-checklist-title" className="font-heading text-2xl font-normal">Health checklist</h2>
                    <div className="mt-3 flex flex-col gap-2 rounded-md border border-white/20 bg-panel p-5">
                        {healthRequirements.map((item) => (
                            <label key={item.healthRequirementId} className="flex items-start gap-3">
                                <input type="checkbox" checked={item.isCompleted} onChange={() => handleHealthToggle(item)} className="mt-1" />
                                <span className={item.isCompleted ? "text-white/50 line-through" : ""}>
                                    <strong>{item.requirementName}</strong>
                                    {item.isRequired && <span className="ml-2 text-xs text-warn-text">Required</span>}
                                    <span className="block text-xs text-white/65">{item.countryName}</span>
                                    {item.sourceUrl && <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-teal hover:text-white">Official guidance</a>}
                                </span>
                            </label>
                        ))}
                        {healthError && <p className="text-sm text-danger-text" role="alert">{healthError}</p>}
                    </div>
                </section>
            )}

            {vaccinations.length > 0 && (
                <section aria-labelledby="vaccine-title">
                    <h2 id="vaccine-title" className="font-heading text-2xl font-normal">Vaccination Requirement</h2>
                    <div className="mt-3 flex gap-4 rounded-md border border-white/20 bg-panel p-5">
                        <img src="/assets/Vaccine.png" alt="Vaccination syringe" className="h-16 w-16 shrink-0" />
                        <div className="flex flex-col gap-3">
                            {vaccinations.map((item) => (
                                // The advisories endpoint returns no ids; a rule is
                                // identified by its name plus the source it cites.
                                <div key={`${item.name}|${item.sourceUrl}`}>
                                    <strong>{item.name}</strong>
                                    <p className="text-sm text-white/78">{item.description}</p>
                                    <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-teal hover:text-white">
                                        Source: {item.sourceLabel}
                                    </a>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>
            )}

            {warning && (
                <section aria-labelledby="warning-title">
                    <h2 id="warning-title" className="font-heading text-2xl font-normal">Activity Warning</h2>
                    <div className="mt-3 flex flex-col gap-3 rounded-md border border-danger-border/40 bg-danger-bg p-5">
                        <span className="w-fit rounded-full bg-warn-bg px-3 py-1 text-xs font-bold uppercase text-warn-text">{warning.interest}</span>
                        {warning.status !== "Active" && (
                            <p className="text-sm font-bold text-good-text">Marked {warning.status.toLowerCase()}.</p>
                        )}
                        <p className="text-sm text-white/85">
                            {warning.description}{" "}
                            <a href={warning.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-teal hover:text-white">
                                Source: {warning.sourceLabel}
                            </a>
                        </p>
                        {warning.status === "Active" && (
                            <div className="flex flex-wrap gap-3">
                                <button
                                    type="button"
                                    onClick={handleRebuild}
                                    disabled={rebuilding}
                                    className="rounded-xl border border-white/45 bg-primary px-5 py-2.5 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    {rebuilding ? "Opening loading page..." : "Rebuild itinerary without this interest"}
                                </button>
                                <button type="button" onClick={() => handleWarningStatus("Ignored")} className="rounded-xl border border-white/35 px-4 py-2 text-sm font-bold">Ignore</button>
                                <button type="button" onClick={() => handleWarningStatus("Resolved")} className="rounded-xl border border-white/35 px-4 py-2 text-sm font-bold">Mark resolved</button>
                            </div>
                        )}
                        {rebuildMessage && <p className="text-sm text-danger-text">{rebuildMessage}</p>}
                    </div>
                </section>
            )}
        </>
    );
}
