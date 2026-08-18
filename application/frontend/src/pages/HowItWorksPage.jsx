import { Link } from "react-router-dom";
import InfoPage from "../components/InfoPage.jsx";

const STEPS = [
    {
        title: "Search for a Destination",
        body: "Explore possible destinations and review information such as safety, health, local currency, activities, and travel requirements.",
    },
    {
        title: "Create Your Trip",
        body: "Enter the trip name, destination, travel dates, estimated budget, trip type, and travel preferences. VoyaGo saves the trip in the Planning stage.",
    },
    {
        title: "Build Your Itinerary",
        body: "Add accommodations, attractions, transportation, shops, food stops, and other activities. Organize each item by date and time.",
    },
    {
        title: "Manage Your Budget",
        body: "Add estimated or completed expenses, monitor your remaining budget, convert currencies, and divide shared costs between group members.",
    },
    {
        title: "Review and Share",
        body: "Review your complete travel plan, make final changes, invite group members, and share itinerary details before the trip.",
    },
];

export default function HowItWorksPage() {
    return (
        <InfoPage
            active="how-it-works"
            kicker="Simple Travel Planning"
            title="How VoyaGo Works"
            description="Move from a travel idea to a complete itinerary using a few simple planning steps."
        >
            <ol className="flex flex-col gap-4">
                {STEPS.map((step, index) => (
                    <li key={step.title} className="flex gap-4 rounded-md border border-white/20 bg-panel p-5">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary font-heading text-lg">
                            {index + 1}
                        </span>
                        <div>
                            <h2 className="font-heading text-xl font-normal">{step.title}</h2>
                            <p className="mt-1 text-sm text-white/78">{step.body}</p>
                        </div>
                    </li>
                ))}
            </ol>

            <div className="mt-8 flex items-center justify-between gap-6 rounded-md border border-white/20 bg-panel p-6 max-[900px]:flex-col max-[900px]:items-start">
                <div>
                    <h2 className="font-heading text-2xl font-normal">Begin planning your journey</h2>
                    <p className="mt-1 text-sm text-white/78">
                        Save your destination, budget, itinerary, and travel details in one place.
                    </p>
                </div>
                <Link
                    to="/app/SignUp"
                    className="shrink-0 rounded-xl border border-white/45 bg-primary px-5 py-2.5 text-sm font-bold"
                >
                    <i className="fa-solid fa-plane" aria-hidden="true" /> Start Planning
                </Link>
            </div>
        </InfoPage>
    );
}
