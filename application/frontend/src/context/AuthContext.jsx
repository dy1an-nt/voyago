import { createContext, useCallback, useState } from "react";

export const AuthContext = createContext(null);

function readStoredUser() {
    try {
        return JSON.parse(localStorage.getItem("currentUser") || "null");
    } catch {
        return null;
    }
}

// Only allows same-app route targets (single leading slash, no protocol-relative
// "//host") so ?returnTo= can't be used to redirect off-site after login.
export function getSafeReturnTarget() {
    const target = new URLSearchParams(window.location.search).get("returnTo");
    return target && /^\/(?!\/)[A-Za-z0-9_/-]+(?:\?[^#]*)?$/.test(target) ? target : "/app/Home";
}

export function AuthProvider({ children }) {
    const [token, setToken] = useState(() => localStorage.getItem("token"));
    const [user, setUser] = useState(() => (localStorage.getItem("token") ? readStoredUser() : null));

    const login = useCallback((nextToken, nextUser) => {
        localStorage.setItem("token", nextToken);
        localStorage.setItem("currentUser", JSON.stringify(nextUser));
        setToken(nextToken);
        setUser(nextUser);
    }, []);

    const logout = useCallback(() => {
        localStorage.removeItem("token");
        localStorage.removeItem("currentUser");
        setToken(null);
        setUser(null);
    }, []);

    return (
        <AuthContext.Provider value={{ token, user, login, logout }}>
            {children}
        </AuthContext.Provider>
    );
}
