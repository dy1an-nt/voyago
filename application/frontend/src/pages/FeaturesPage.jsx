import { Link } from "react-router-dom";
import InfoPage from "../components/InfoPage.jsx";

const FEATURES = [
    {
        key: "planning",
        icon: "fa-route",
        title: "Trip Planning & Itinerary Builder",
        body: "Create an organized travel plan and keep your activities, transportation, accommodations, attractions, and food stops together.",
        points: [
            "Create solo, group, or shared trips",
            "Add and modify itinerary items",
            "Organize activities by date and time",
            "Return later to continue planning",
        ],
        link: { to: "/app/HowItWorks", label: "See how it works" },
    },
    {
        key: "destinations",
        icon: "fa-earth-americas",
        title: "Destination Search",
        body: "Research destinations before choosing where to travel and review important information that may affect your trip.",
        points: [
            "Explore destination details",
            "Review health and safety information",
            "View local currency information",
            "Compare possible destinations",
        ],
        link: { to: "/app/Destination", label: "Search destinations" },
    },
    {
        key: "budget",
        icon: "fa-wallet",
        title: "Budget & Group Expense Splitting",
        body: "Keep track of your travel budget and make shared expenses easier to understand for every group member.",
        points: [
            "Set an estimated trip budget",
            "Add individual and shared expenses",
            "Divide costs between travelers",
            "View spent and remaining amounts",
        ],
        link: { to: "/app/SignUp", label: "Start planning" },
    },
];

export default function FeaturesPage() {
    return (
        <InfoPage
            active="features"
            kicker="Explore VoyaGo"
            title="Travel Planning Features"
            description="Research destinations, build itineraries, manage your budget, and divide group expenses using one platform."
        >
            <div className="grid grid-cols-3 gap-5 max-[900px]:grid-cols-1">
                {FEATURES.map((feature) => (
                    <article key={feature.key} className="flex flex-col gap-3 rounded-md border border-white/20 bg-panel p-5">
                        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-panel-dark text-teal">
                            <i className={`fa-solid ${feature.icon}`} aria-hidden="true" />
                        </span>
                        <h2 className="font-heading text-xl font-normal">{feature.title}</h2>
                        <p className="text-sm text-white/78">{feature.body}</p>
                        <ul className="flex flex-col gap-1.5 text-sm text-white/85">
                            {feature.points.map((point) => (
                                <li key={point} className="flex items-start gap-2">
                                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-teal" /> {point}
                                </li>
                            ))}
                        </ul>
                        <Link to={feature.link.to} className="mt-auto pt-2 text-sm font-bold text-teal hover:text-white">
                            {feature.link.label} <i className="fa-solid fa-arrow-right" aria-hidden="true" />
                        </Link>
                    </article>
                ))}
            </div>

            <div className="mt-8 flex items-center justify-between gap-6 rounded-md border border-white/20 bg-panel p-6 max-[900px]:flex-col max-[900px]:items-start">
                <div>
                    <h2 className="font-heading text-2xl font-normal">Ready to organize your next trip?</h2>
                    <p className="mt-1 text-sm text-white/78">Create a VoyaGo account and begin building your travel plan.</p>
                </div>
                <Link
                    to="/app/SignUp"
                    className="shrink-0 rounded-xl border border-white/45 bg-primary px-5 py-2.5 text-sm font-bold"
                >
                    <i className="fa-solid fa-plane" aria-hidden="true" /> Create an Account
                </Link>
            </div>
        </InfoPage>
    );
}
