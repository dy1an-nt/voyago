import { Link } from "react-router-dom";
import UserMenu from "./UserMenu.jsx";

const LINKS = [
    { key: "home", label: "Home", icon: "fa-house", href: "/app/Home", isReactRoute: true },
    { key: "dashboard", label: "Dashboard", icon: "fa-table-cells", href: "/app/Dashboard", isReactRoute: true },
    { key: "trips", label: "Trips", icon: "fa-umbrella-beach", href: "/app/Trips", isReactRoute: true },
    { key: "currency", label: "Currency", icon: "fa-dollar-sign", href: "/app/Currency", isReactRoute: true },
];

// Sends the navbar search box to the (still-legacy) destination search page,
// carrying the typed query as ?q= — mirrors src/features/siteSearch.js.
function handleSearchKeyDown(event) {
    if (event.key !== "Enter") return;
    const query = event.currentTarget.value.trim();
    window.location.href = query ? `/app/Destination?q=${encodeURIComponent(query)}` : "/app/Destination";
}

export default function AppNavbar({ active }) {
    return (
        <nav className="flex h-[90px] w-full items-center gap-7 bg-nav-bg px-7 max-[900px]:h-auto max-[900px]:min-h-[64px] max-[900px]:flex-wrap max-[900px]:gap-3.5 max-[900px]:px-4 max-[900px]:py-2.5">
            <Link to="/app/Home" className="shrink-0">
                <img src="/assets/Voyago-logo-hero.png" alt="VoyaGo" className="h-14 w-auto" />
            </Link>

            <div className="flex h-[42px] w-[420px] items-center gap-3 rounded-sm border border-white/45 bg-white/5 px-3.5 max-[900px]:hidden">
                <i className="fa-solid fa-magnifying-glass text-white/70" aria-hidden="true" />
                <input
                    type="search"
                    placeholder="Search destinations..."
                    aria-label="Search VoyaGo"
                    onKeyDown={handleSearchKeyDown}
                    className="flex-1 border-none bg-transparent text-sm text-white outline-none placeholder:text-white/65"
                />
            </div>

            <div className="ml-auto flex items-center gap-6 max-[900px]:ml-0 max-[900px]:gap-3.5">
                {LINKS.map((link) =>
                    link.isReactRoute ? (
                        <Link
                            key={link.key}
                            to={link.href}
                            className={`flex items-center gap-2 text-sm font-bold ${active === link.key ? "text-teal" : "text-white hover:text-teal"}`}
                        >
                            <i className={`fa-solid ${link.icon}`} aria-hidden="true" /> {link.label}
                        </Link>
                    ) : (
                        <a
                            key={link.key}
                            href={link.href}
                            className={`flex items-center gap-2 text-sm font-bold ${active === link.key ? "text-teal" : "text-white hover:text-teal"}`}
                        >
                            <i className={`fa-solid ${link.icon}`} aria-hidden="true" /> {link.label}
                        </a>
                    ),
                )}
                <UserMenu withLabel />
            </div>
        </nav>
    );
}
