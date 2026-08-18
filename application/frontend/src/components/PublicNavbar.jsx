import { Link } from "react-router-dom";

// The marketing/informational header shared by the landing page and every
// Info page. Kept separate from AppNavbar, which is the signed-in navigation.
const LINKS = [
    { key: "features", label: "Features", icon: "fa-bars-staggered", to: "/app/Features" },
    { key: "how-it-works", label: "How It Works", icon: "fa-screwdriver-wrench", to: "/app/HowItWorks" },
    { key: "destinations", label: "Destinations", icon: "fa-umbrella-beach", to: "/app/Destination" },
    { key: "about", label: "About Us", icon: "fa-phone", to: "/app/About" },
];

export default function PublicNavbar({ active }) {
    return (
        <nav className="flex h-[90px] w-full items-center gap-7 bg-nav-bg px-7 max-[900px]:h-auto max-[900px]:min-h-[64px] max-[900px]:flex-wrap max-[900px]:gap-3.5 max-[900px]:px-4 max-[900px]:py-2.5">
            <Link to="/" className="shrink-0">
                <img src="/assets/Voyago-logo-hero.png" alt="VoyaGo" className="h-14 w-auto" />
            </Link>

            <div className="ml-14 flex items-center gap-7 max-[900px]:ml-0 max-[900px]:hidden">
                {LINKS.map((link) => (
                    <Link
                        key={link.key}
                        to={link.to}
                        aria-current={active === link.key ? "page" : undefined}
                        className={`flex items-center gap-2 text-sm font-bold ${active === link.key ? "text-teal" : "text-white hover:text-teal"}`}
                    >
                        <i className={`fa-solid ${link.icon}`} aria-hidden="true" /> {link.label}
                    </Link>
                ))}
            </div>

            <div className="ml-auto flex items-center gap-4">
                <Link to="/app/LogIn" className="text-sm font-bold text-white hover:text-teal">Log In</Link>
                <Link
                    to="/app/SignUp"
                    className="rounded-xl border border-white/45 bg-primary px-5 py-2.5 text-sm font-bold text-white shadow-[inset_0_1px_8px_rgba(255,255,255,0.35)] hover:brightness-110"
                >
                    Sign Up
                </Link>
            </div>
        </nav>
    );
}
