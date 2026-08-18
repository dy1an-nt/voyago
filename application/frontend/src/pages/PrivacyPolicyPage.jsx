import InfoPage from "../components/InfoPage.jsx";
import LegalLayout from "../components/LegalLayout.jsx";

const SECTIONS = [
    {
        id: "information",
        navLabel: "Information We Collect",
        title: "Information We Collect",
        paragraphs: [
            "VoyaGo may collect account information such as your name, email address, and username when you create an account.",
            "VoyaGo may also store information you enter while planning a trip, including destinations, travel dates, budgets, preferences, itinerary items, and shared expenses.",
        ],
    },
    {
        id: "usage",
        navLabel: "How Information Is Used",
        title: "How Information Is Used",
        paragraphs: [
            "Information is used to provide account features, save trip plans, display itinerary details, track budgets, and support group travel tools.",
            "Information may also be used to improve VoyaGo's usability, reliability, and travel-planning features.",
        ],
    },
    {
        id: "sharing",
        navLabel: "Information Sharing",
        title: "Information Sharing",
        paragraphs: [
            "VoyaGo does not sell personal information. Trip information is shared with other users only when you choose to invite them to a shared or group trip.",
        ],
    },
    {
        id: "security",
        navLabel: "Data Security",
        title: "Data Security",
        paragraphs: [
            "Reasonable technical and organizational measures are used to protect account and trip information. However, no online system can guarantee complete security.",
        ],
    },
    {
        id: "choices",
        navLabel: "Your Choices",
        title: "Your Choices",
        paragraphs: [
            "You may update your account information and trip details through VoyaGo. You may also request help regarding your information by contacting support.",
        ],
    },
    {
        id: "changes",
        navLabel: "Policy Changes",
        title: "Changes to This Policy",
        paragraphs: [
            "This Privacy Policy may be updated when VoyaGo features or data practices change. Updated information will be posted on this page.",
        ],
    },
    {
        id: "contact",
        navLabel: "Contact Us",
        title: "Contact Us",
        paragraphs: ["Questions about this Privacy Policy can be sent to voyago.travelplanner@gmail.com."],
    },
];

export default function PrivacyPolicyPage() {
    return (
        <InfoPage
            kicker="Legal Information"
            title="Privacy Policy"
            description="This page explains how VoyaGo may use, store, and protect information provided while using the travel planner."
        >
            <LegalLayout sections={SECTIONS} />
        </InfoPage>
    );
}
