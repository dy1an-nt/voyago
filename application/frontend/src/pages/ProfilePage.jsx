import { Link } from "react-router-dom";
import AppNavbar from "../components/AppNavbar.jsx";
import LoadingState from "../components/LoadingState.jsx";
import ErrorState from "../components/ErrorState.jsx";
import { useCurrentTraveler } from "../hooks/useCurrentTraveler.js";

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

// Read-only by design: /travelers/me is a GET with no PATCH counterpart, so
// there is nothing to save these back to yet. Rendered as plain text rather
// than disabled inputs, which the old page used to fake a form that could
// never submit.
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

    if (error || !traveler) {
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
                    <h2 className="font-heading text-2xl font-normal">{traveler.name || traveler.username}</h2>
                    <p className="text-sm text-white/70">{memberSince(traveler.createdAt)}</p>
                </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-5 rounded-md border border-white/20 bg-panel p-5 max-[900px]:grid-cols-1">
                <Field label="Full Name" value={traveler.name} />
                <Field label="Email" value={traveler.email} />
                <Field label="Home Location" value={traveler.homeCountryName} />
                <Field label="Preferred Currency" value={traveler.homeCurrencyCode} />
            </div>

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
