import { Outlet, Route, Routes } from "react-router-dom";
import LandingPage from "./pages/LandingPage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import SignUpPage from "./pages/SignUpPage.jsx";
import HomePage from "./pages/HomePage.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import TripsPage from "./pages/TripsPage.jsx";
import TripTypesPage from "./pages/TripTypesPage.jsx";
import DestinationPage from "./pages/DestinationPage.jsx";
import BudgetPage from "./pages/BudgetPage.jsx";
import InterestPage from "./pages/InterestPage.jsx";
import OthersPage from "./pages/OthersPage.jsx";
import ItineraryPage from "./pages/ItineraryPage.jsx";
import ExpensesPage from "./pages/ExpensesPage.jsx";
import CurrencyPage from "./pages/CurrencyPage.jsx";
import CurrencySelectionPage from "./pages/CurrencySelectionPage.jsx";
import ConversionResultsPage from "./pages/ConversionResultsPage.jsx";
import NotificationsPage from "./pages/NotificationsPage.jsx";
import ProfilePage from "./pages/ProfilePage.jsx";
import AboutPage from "./pages/AboutPage.jsx";
import FaqPage from "./pages/FaqPage.jsx";
import FeaturesPage from "./pages/FeaturesPage.jsx";
import HowItWorksPage from "./pages/HowItWorksPage.jsx";
import PrivacyPolicyPage from "./pages/PrivacyPolicyPage.jsx";
import TermsOfUsePage from "./pages/TermsOfUsePage.jsx";
import NotFoundPage from "./pages/NotFoundPage.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import { WizardProvider } from "./context/WizardContext.jsx";

export default function App() {
    return (
        <Routes>
            <Route path="/" element={<LandingPage />} />
            {/* /app/* avoids colliding with legacy *.html files: Vite's dev
                htmlFallbackMiddleware tries "$uri.html" (case-insensitively)
                before falling back to index.html, so a bare "/LogIn" would
                resolve straight to the legacy LogIn.html. Revisit at cutover
                once the legacy files are deleted. */}
            <Route path="/app/LogIn" element={<LoginPage />} />
            <Route path="/app/SignUp" element={<SignUpPage />} />
            <Route path="/app/Home" element={<HomePage />} />
            <Route path="/app/Dashboard" element={<DashboardPage />} />
            <Route path="/app/Trips" element={<TripsPage />} />
            <Route path="/app/TripTypes" element={<TripTypesPage />} />
            <Route
                element={
                    <WizardProvider>
                        <Outlet />
                    </WizardProvider>
                }
            >
                <Route path="/app/Destination" element={<DestinationPage />} />
                <Route path="/app/Budget" element={<BudgetPage />} />
                <Route path="/app/Interest" element={<InterestPage />} />
                <Route path="/app/Others" element={<OthersPage />} />
            </Route>
            <Route
                path="/app/Itinerary"
                element={
                    <ProtectedRoute>
                        <ItineraryPage />
                    </ProtectedRoute>
                }
            />
            <Route
                path="/app/Expenses"
                element={
                    <ProtectedRoute>
                        <ExpensesPage />
                    </ProtectedRoute>
                }
            />
            {/* The standalone converter uses only public currency endpoints,
                the way Currency.html did — no session required. */}
            <Route path="/app/Currency" element={<CurrencyPage />} />
            <Route
                path="/app/CurrencySelection"
                element={
                    <ProtectedRoute>
                        <CurrencySelectionPage />
                    </ProtectedRoute>
                }
            />
            <Route
                path="/app/ConversionResults"
                element={
                    <ProtectedRoute>
                        <ConversionResultsPage />
                    </ProtectedRoute>
                }
            />
            <Route
                path="/app/Notifications"
                element={
                    <ProtectedRoute>
                        <NotificationsPage />
                    </ProtectedRoute>
                }
            />
            <Route
                path="/app/Profile"
                element={
                    <ProtectedRoute>
                        <ProfilePage />
                    </ProtectedRoute>
                }
            />
            {/* Informational pages stay public: the landing page and the
                footer link to them before anyone has signed in. */}
            <Route path="/app/About" element={<AboutPage />} />
            <Route path="/app/FAQ" element={<FaqPage />} />
            <Route path="/app/Features" element={<FeaturesPage />} />
            <Route path="/app/HowItWorks" element={<HowItWorksPage />} />
            <Route path="/app/PrivacyPolicy" element={<PrivacyPolicyPage />} />
            <Route path="/app/TermsOfUse" element={<TermsOfUsePage />} />
            <Route path="*" element={<NotFoundPage />} />
        </Routes>
    );
}
