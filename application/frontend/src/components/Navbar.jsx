import { Link } from "react-router-dom";
import UserMenu from "./UserMenu.jsx";
import { useAuth } from "../hooks/useAuth.js";

export default function Navbar() {
    const { token } = useAuth();

    return (
        <nav className="flex h-[90px] w-full items-center gap-7 bg-nav-bg px-7 max-[900px]:h-auto max-[900px]:min-h-[64px] max-[900px]:flex-wrap max-[900px]:gap-3.5 max-[900px]:px-4 max-[900px]:py-2.5">
            <Link to="/" className="shrink-0">
                <img src="/public/assets/Voyago-logo-hero.png" alt="VoyaGo" className="h-14 w-auto" />
            </Link>
            <div className="ml-auto flex items-center gap-6 max-[900px]:ml-0 max-[900px]:gap-3.5">
                {token ? (
                    <UserMenu />
                ) : (
                    <>
                        <Link to="/app/LogIn" className="text-sm font-bold text-white hover:text-teal">
                            Log In
                        </Link>
                        <Link to="/app/SignUp" className="text-sm font-bold text-white hover:text-teal">
                            Sign Up
                        </Link>
                    </>
                )}
            </div>
        </nav>
    );
}
