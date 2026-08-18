import { Link } from "react-router-dom";
import PublicNavbar from "../components/PublicNavbar.jsx";

const FEATURES = [
    { icon: "fa-plane", title: "Plan Trips", body: "Create and organize itineraries with ease." },
    { icon: "fa-shield-halved", title: "Stay Safe", body: "Get safety alerts, health tips, and travel advisories." },
    { icon: "fa-piggy-bank", title: "Track Budget", body: "Manage expenses and convert currencies live." },
    { icon: "fa-globe", title: "Explore More", body: "Discover top destinations and travel inspiration." },
];

export default function LandingPage() {
    return (
        <div className="min-h-screen bg-[#0b1728] text-white">
            <PublicNavbar />

            <main>
                <section className="bg-[linear-gradient(rgba(5,20,40,0.25),rgba(5,20,40,0.5)),url('/assets/mountains-bg.jpg')] bg-cover bg-center bg-no-repeat px-10 py-16 max-[900px]:px-5">
                    <div className="mx-auto flex max-w-6xl flex-col items-start gap-6">
                        <p className="font-body text-sm font-bold uppercase tracking-wide text-teal">
                            Plan Smarter, Travel Safer, Experience More.
                        </p>
                        <h1 className="font-heading text-5xl leading-tight max-[900px]:text-4xl">
                            Your All-in-One <br />
                            <span className="text-teal">Travel Planning</span> <br />
                            and Tracking Companion
                        </h1>
                        <p className="max-w-xl font-body text-lg text-white/85">
                            VoyaGo brings destination research, trip planning, and travel readiness tools
                            together in one place.
                        </p>
                        <Link
                            to="/app/SignUp"
                            className="flex items-center gap-2.5 rounded-xl border border-white/45 bg-primary px-6 py-3.5 text-[15px] font-bold shadow-[inset_0_1px_8px_rgba(255,255,255,0.35)] hover:brightness-110"
                        >
                            <i className="fa-solid fa-plane" /> Sign up for Free
                        </Link>
                    </div>

                    <div className="mx-auto mt-16 flex max-w-6xl items-center gap-4">
                        <span className="h-px flex-1 bg-white/25" />
                        <h2 className="font-heading text-2xl font-normal whitespace-nowrap">
                            Everything You Need For Your Journey
                        </h2>
                        <span className="h-px flex-1 bg-white/25" />
                    </div>

                    <div className="mx-auto mt-10 grid max-w-6xl grid-cols-4 gap-5 max-[900px]:grid-cols-1">
                        {FEATURES.map((feature) => (
                            <article
                                key={feature.title}
                                className="flex flex-col items-start gap-3 rounded-md border border-white/20 bg-panel p-6"
                            >
                                <i className={`fa-solid ${feature.icon} text-2xl text-teal`} />
                                <h3 className="font-heading text-lg font-normal">{feature.title}</h3>
                                <p className="text-sm text-white/78">{feature.body}</p>
                            </article>
                        ))}
                    </div>
                </section>
            </main>

            <footer className="grid grid-cols-4 gap-8 border-t border-white/10 bg-nav-bg px-10 py-12 max-[900px]:grid-cols-1 max-[900px]:px-5">
                <div className="flex flex-col gap-3">
                    <img src="/assets/Voyago-logo-hero.png" alt="VoyaGo" className="h-10 w-auto" />
                    <p className="text-sm text-white/78">
                        Build your journey with confidence. Create trips, explore destinations, manage
                        expenses, and receive travel guidance tailored to your plans.
                    </p>
                </div>

                <div className="flex flex-col gap-2">
                    <h3 className="font-bold text-white">Company</h3>
                    <Link to="/app/About" className="text-sm text-white/78 hover:text-teal">About Us</Link>
                </div>

                <div className="flex flex-col gap-2">
                    <h3 className="font-bold text-white">Support</h3>
                    <Link to="/app/PrivacyPolicy" className="text-sm text-white/78 hover:text-teal">Privacy Policy</Link>
                    <Link to="/app/TermsOfUse" className="text-sm text-white/78 hover:text-teal">Terms of Use</Link>
                </div>

                <div className="flex flex-col gap-2">
                    <h3 className="font-bold text-white">Follow Us</h3>
                    <div className="flex gap-4 text-lg">
                        <a href="https://www.instagram.com/voyago.travelplanner/" className="hover:text-teal">
                            <i className="fa-brands fa-instagram" />
                        </a>
                        <a href="https://x.com/VoyaGo_Travel" className="hover:text-teal">
                            <i className="fa-brands fa-x-twitter" />
                        </a>
                        <a href="https://www.youtube.com/@VoyaGo-CSC698" className="hover:text-teal">
                            <i className="fa-brands fa-youtube" />
                        </a>
                    </div>
                </div>
            </footer>
        </div>
    );
}
