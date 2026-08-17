import { Link } from "react-router-dom";
import AppNavbar from "../components/AppNavbar.jsx";

const TRIP_TYPES = [
    {
        key: "solo",
        icon: "fa-user",
        iconVariant: "fa-regular",
        title: "Solo Trips",
        body: "Travel on your own terms.",
        cta: "Plan Solo Trip",
        to: "/app/Destination",
    },
    {
        key: "group",
        icon: "fa-user-group",
        iconVariant: "fa-solid",
        title: "Group Trips",
        body: "Travel together, make memories.",
        cta: "Plan Group Trip",
        to: "/app/Destination",
    },
    {
        key: "shared",
        icon: "fa-share-nodes",
        iconVariant: "fa-solid",
        title: "Shared Trips",
        body: "View and join trips shared with you.",
        cta: "View Shared Trips",
        href: "/SharedTrip.html",
    },
];

export default function TripTypesPage() {
    return (
        <div className="min-h-screen bg-[#0b1728] text-white">
            <AppNavbar active="trips" />

            <main className="flex justify-center px-10 py-8 max-[900px]:px-4">
                <section className="w-full max-w-6xl rounded-lg border border-glass-border bg-glass-bg p-7 shadow-[0_25px_55px_rgba(0,0,0,0.28)]">
                    <p className="mb-4 text-sm font-bold text-white/85">
                        Trips <span className="mx-2 text-white/50">&gt;</span>
                    </p>
                    <h1 className="font-heading text-4xl">My Trips</h1>
                    <p className="mt-2 text-white/78">Choose the type of trip that fits your travel style.</p>

                    <h2 className="mt-8 text-center font-heading text-2xl font-normal">Choose a Trip Type</h2>

                    <div className="mt-6 grid grid-cols-3 gap-5 max-[900px]:grid-cols-1">
                        {TRIP_TYPES.map((type) => (
                            <article key={type.key} className="flex flex-col gap-4 rounded-md border border-white/20 bg-panel p-6">
                                <div className="flex items-center gap-3">
                                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-panel-dark text-teal">
                                        <i className={`${type.iconVariant} ${type.icon}`} aria-hidden="true" />
                                    </span>
                                    <div>
                                        <h3 className="font-heading text-xl font-normal">{type.title}</h3>
                                        <p className="text-sm text-white/78">{type.body}</p>
                                    </div>
                                </div>

                                {type.to ? (
                                    <Link
                                        to={type.to}
                                        className="mt-auto rounded-xl border border-white/45 bg-primary px-5 py-2.5 text-center text-sm font-bold shadow-[inset_0_1px_8px_rgba(255,255,255,0.35)] hover:brightness-110"
                                    >
                                        {type.cta}
                                    </Link>
                                ) : (
                                    <a
                                        href={type.href}
                                        className="mt-auto rounded-xl border border-white/45 bg-primary px-5 py-2.5 text-center text-sm font-bold shadow-[inset_0_1px_8px_rgba(255,255,255,0.35)] hover:brightness-110"
                                    >
                                        {type.cta}
                                    </a>
                                )}
                            </article>
                        ))}
                    </div>
                </section>
            </main>
        </div>
    );
}
