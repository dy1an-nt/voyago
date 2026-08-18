import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AppNavbar from "../components/AppNavbar.jsx";
import LoadingState from "../components/LoadingState.jsx";
import ErrorState from "../components/ErrorState.jsx";
import { useCurrentTraveler } from "../hooks/useCurrentTraveler.js";
import { fetchCurrencies, updateCurrentTraveler } from "../api/client.js";

function memberSince(createdAt) {
    const date = new Date(createdAt);
    return Number.isNaN(date.getTime()) ? "" : `Traveler since ${date.getFullYear()}`;
}

function Shell({ children }) {
    return (
        <div className="min-h-screen bg-[#0b1728] text-white">
            <AppNavbar />
            <main className="flex justify-center px-10 py-8 max-[900px]:px-4">
                <section className="w-full max-w-2xl rounded-lg border border-glass-border bg-glass-bg p-7 shadow-[0_25px_55px_rgba(0,0,0,0.28)]">
                    {children}
                </section>
            </main>
        </div>
    );
}

function Field({ label, value }) {
    return (
        <div className="flex flex-col gap-1">
            <span className="text-xs font-bold uppercase tracking-wide text-text-muted">{label}</span>
            <span className="break-words text-white">{value || "Not set"}</span>
        </div>
    );
}

export default function ProfilePage() {
    const { traveler, loading, error, sessionExpired } = useCurrentTraveler();
    const [profile, setProfile] = useState(null);
    const [currencies, setCurrencies] = useState([]);
    const [saveStatus, setSaveStatus] = useState("");

    useEffect(() => {
        if (traveler) setProfile(traveler);
    }, [traveler]);

    useEffect(() => {
        const controller = new AbortController();
        fetchCurrencies({ signal: controller.signal }).then(setCurrencies).catch(() => {});
        return () => controller.abort();
    }, []);

    async function handleSave(event) {
        event.preventDefault();
        setSaveStatus("Saving…");
        try {
            const updated = await updateCurrentTraveler({
                name: profile.name,
                email: profile.email,
                homeCurrencyCode: profile.homeCurrencyCode || null,
            });
            setProfile(updated);
            try {
                const currentUser = JSON.parse(localStorage.getItem("currentUser") || "{}");
                localStorage.setItem("currentUser", JSON.stringify({ ...currentUser, ...updated }));
            } catch {
                // The saved backend profile remains authoritative.
            }
            setSaveStatus("Profile saved.");
        } catch (saveError) {
            setSaveStatus(saveError.message);
        }
    }

    if (loading) {
        return (
            <Shell>
                <LoadingState message="Loading your profile…" />
            </Shell>
        );
    }

    if (sessionExpired) {
        return (
            <Shell>
                <ErrorState message={error || "Your login has expired. Please log in again."} />
                <Link
                    to={`/app/LogIn?returnTo=${encodeURIComponent("/app/Profile")}`}
                    className="mt-4 inline-block rounded-xl border border-white/45 bg-primary px-5 py-2.5 text-sm font-bold"
                >
                    Log in to continue
                </Link>
            </Shell>
        );
    }

    if (error || !traveler || !profile) {
        return (
            <Shell>
                <ErrorState message={error || "Your profile could not be loaded."} />
                <Link to="/app/Home" className="mt-4 inline-block text-sm font-bold text-teal hover:text-white">
                    Back to home
                </Link>
            </Shell>
        );
    }

    return (
        <Shell>
            <h1 className="font-heading text-3xl">My Profile</h1>
            <p className="mt-1 text-white/78">Your account details.</p>

            <div className="mt-6 flex items-center gap-4 rounded-md border border-white/20 bg-panel p-5">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-panel-dark text-2xl text-teal">
                    <i className="fa-solid fa-user" aria-hidden="true" />
                </span>
                <div>
                    <h2 className="font-heading text-2xl font-normal">{profile.name || profile.username}</h2>
                    <p className="text-sm text-white/70">{memberSince(profile.createdAt)}</p>
                </div>
            </div>

            <form onSubmit={handleSave} className="mt-4 grid grid-cols-2 gap-5 rounded-md border border-white/20 bg-panel p-5 max-[900px]:grid-cols-1">
                <label className="flex flex-col gap-1">
                    <span className="text-xs font-bold uppercase tracking-wide text-text-muted">Full Name</span>
                    <input required value={profile.name || ""} onChange={(event) => setProfile((current) => ({ ...current, name: event.target.value }))} className="rounded-md border border-white/30 bg-input-bg px-3 py-2" />
                </label>
                <label className="flex flex-col gap-1">
                    <span className="text-xs font-bold uppercase tracking-wide text-text-muted">Email</span>
                    <input required type="email" value={profile.email || ""} onChange={(event) => setProfile((current) => ({ ...current, email: event.target.value }))} className="rounded-md border border-white/30 bg-input-bg px-3 py-2" />
                </label>
                <Field label="Home Location" value={profile.homeCountryName} />
                <label className="flex flex-col gap-1">
                    <span className="text-xs font-bold uppercase tracking-wide text-text-muted">Preferred Currency</span>
                    <select value={profile.homeCurrencyCode || ""} onChange={(event) => setProfile((current) => ({ ...current, homeCurrencyCode: event.target.value || null }))} className="rounded-md border border-white/30 bg-input-bg px-3 py-2">
                        <option value="">Not set</option>
                        {currencies.map((currency) => <option key={currency.code} value={currency.code}>{currency.code} — {currency.name}</option>)}
                    </select>
                </label>
                <div className="col-span-2 flex items-center gap-3 max-[900px]:col-span-1">
                    <button className="rounded-xl border border-white/45 bg-primary px-5 py-2.5 text-sm font-bold">Save profile</button>
                    {saveStatus && <span className="text-sm text-white/70" role="status">{saveStatus}</span>}
                </div>
            </form>

            <div className="mt-6 flex flex-wrap gap-6">
                <Link to="/app/Trips" className="text-sm font-bold text-teal hover:text-white">
                    Your trips
                </Link>
                <Link to="/app/Notifications" className="text-sm font-bold text-teal hover:text-white">
                    Notifications
                </Link>
            </div>
        </Shell>
    );
}
