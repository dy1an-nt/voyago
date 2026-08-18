import InfoPage from "../components/InfoPage.jsx";

const FAQS = [
    {
        question: "What is VoyaGo?",
        answer: "VoyaGo brings destination research, trip planning, itinerary management, and travel readiness tools together in one place.",
    },
    {
        question: "What types of trips can I create?",
        answer: "You can create solo trips, group trips, and shared trips. Each trip can include a destination, travel dates, budget, preferences, expenses, and itinerary items.",
    },
    {
        question: "How does the budget tracker work?",
        answer: "Enter your estimated trip budget and expenses. VoyaGo calculates how much you have spent and how much remains available.",
    },
    {
        question: "Will VoyaGo notify me about travel risks?",
        answer: "VoyaGo can display warnings related to weather, health, safety, transportation, or planned activities.",
    },
    {
        question: "Can I convert currencies?",
        answer: "Yes. The currency converter helps you compare your home currency with the currency used at your destination.",
    },
    {
        question: "Can group members split expenses?",
        answer: "Group travelers can add shared expenses, select who paid, divide the cost, and review how much each traveler owes.",
    },
    {
        question: "Can I change my itinerary later?",
        answer: "Yes. You can return to a saved trip to add, edit, or remove itinerary items as your plans change.",
    },
    {
        question: "How do I contact VoyaGo support?",
        answer: "Visit the Contact Us page or email voyago.travelplanner@gmail.com.",
    },
];

export default function FaqPage() {
    return (
        <InfoPage
            kicker="VoyaGo Help Center"
            title="Frequently Asked Questions"
            description="Find answers to common questions about trip planning, budgets, itineraries, and group travel."
        >
            <div className="flex flex-col gap-3">
                {FAQS.map((faq, index) => (
                    <details
                        key={faq.question}
                        open={index === 0}
                        className="group rounded-md border border-white/20 bg-panel p-5"
                    >
                        <summary className="cursor-pointer list-none font-heading text-lg marker:content-none">
                            <span className="flex items-center justify-between gap-3">
                                {faq.question}
                                <i
                                    className="fa-solid fa-chevron-down shrink-0 text-sm text-teal transition-transform group-open:rotate-180"
                                    aria-hidden="true"
                                />
                            </span>
                        </summary>
                        <p className="mt-3 text-sm text-white/78">{faq.answer}</p>
                    </details>
                ))}
            </div>
        </InfoPage>
    );
}
