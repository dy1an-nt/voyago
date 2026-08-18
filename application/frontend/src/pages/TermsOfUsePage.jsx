import InfoPage from "../components/InfoPage.jsx";
import LegalLayout from "../components/LegalLayout.jsx";

const SECTIONS = [
    {
        id: "acceptance",
        navLabel: "Acceptance of Terms",
        title: "Acceptance of Terms",
        paragraphs: [
            "By accessing or using VoyaGo, you agree to follow these Terms of Use and any applicable laws or regulations.",
        ],
    },
    {
        id: "accounts",
        navLabel: "User Accounts",
        title: "User Accounts",
        paragraphs: [
            "You are responsible for providing accurate account information and protecting your login credentials.",
            "You are responsible for activity performed through your account unless you promptly report unauthorized access.",
        ],
    },
    {
        id: "usage",
        navLabel: "Acceptable Use",
        title: "Acceptable Use",
        paragraphs: [
            "VoyaGo must not be used to interfere with the platform, access another user's account, upload harmful material, or perform unlawful activities.",
        ],
    },
    {
        id: "travel",
        navLabel: "Travel Information",
        title: "Travel Information",
        paragraphs: [
            "Destination details, budgets, warnings, exchange rates, and travel recommendations are provided for planning purposes.",
            "Travelers should confirm important information with official government, transportation, health, and travel providers before making decisions.",
        ],
    },
    {
        id: "content",
        navLabel: "User Content",
        title: "User Content",
        paragraphs: [
            "You are responsible for itinerary details, notes, expenses, and other information you add to VoyaGo.",
            "Do not upload content that violates another person's rights or contains unlawful material.",
        ],
    },
    {
        id: "availability",
        navLabel: "Service Availability",
        title: "Service Availability",
        paragraphs: [
            "VoyaGo may be updated, temporarily unavailable, or changed as features are improved and maintained.",
        ],
    },
    {
        id: "termination",
        navLabel: "Account Termination",
        title: "Account Termination",
        paragraphs: [
            "Access may be limited or terminated when an account violates these terms, causes harm to other users, or interferes with the platform.",
        ],
    },
    {
        id: "contact",
        navLabel: "Contact Us",
        title: "Contact Us",
        paragraphs: ["Questions about these Terms of Use can be sent to voyago.travelplanner@gmail.com."],
    },
];

export default function TermsOfUsePage() {
    return (
        <InfoPage
            kicker="Legal Information"
            title="Terms of Use"
            description="These terms describe the conditions for accessing and using the VoyaGo travel-planning platform."
        >
            <LegalLayout sections={SECTIONS} />
        </InfoPage>
    );
}
