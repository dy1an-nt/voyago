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
            <Route path="*" element={<NotFoundPage />} />
        </Routes>
    );
}
