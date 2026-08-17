import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../hooks/useAuth.js";

export default function ProtectedRoute({ children }) {
    const { token } = useAuth();
    const location = useLocation();

    if (!token) {
        const returnTo = encodeURIComponent(location.pathname + location.search);
        return <Navigate to={`/app/LogIn?returnTo=${returnTo}`} replace />;
    }

    return children;
}
