import { Link } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "../hooks/useAuth.js";

function initialsFor(user) {
    const displayName = user?.name || user?.username || user?.email || "Traveler";
    return displayName
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0])
        .join("")
        .toUpperCase();
}

// withLabel shows the "Guest"/initials text + chevron used by the logged-in
// app navbar (Home, Dashboard, ...); the marketing navbar only ever renders
// this once already-authenticated, so it stays icon-only there.
export default function UserMenu({ withLabel = false }) {
    const { user, logout } = useAuth();
    const [open, setOpen] = useState(false);
    const menuRef = useRef(null);

    useEffect(() => {
        function onClick(event) {
            if (open && menuRef.current && !menuRef.current.contains(event.target)) setOpen(false);
        }
        function onKeyDown(event) {
            if (event.key === "Escape") setOpen(false);
        }
        document.addEventListener("click", onClick);
        document.addEventListener("keydown", onKeyDown);
        return () => {
            document.removeEventListener("click", onClick);
            document.removeEventListener("keydown", onKeyDown);
        };
    }, [open]);

    return (
        <div ref={menuRef} className="relative flex items-center">
            <button
                type="button"
                aria-expanded={open}
                onClick={() => setOpen((value) => !value)}
                className="flex items-center gap-2.5 bg-transparent text-white"
            >
                <span className="flex h-[34px] w-[34px] items-center justify-center rounded-full bg-[#a8adb1] text-sm font-bold">
                    {withLabel || !user ? <i className="fa-solid fa-user" aria-hidden="true" /> : initialsFor(user)}
                </span>
                {withLabel && (
                    <>
                        <span>{user ? initialsFor(user) : "Guest"}</span>
                        <i className="fa-solid fa-chevron-down text-xs" aria-hidden="true" />
                    </>
                )}
            </button>
            {open && (
                <div className="absolute right-0 top-[calc(100%+10px)] flex w-52 flex-col gap-1 rounded-md border border-glass-border bg-nav-bg p-2 shadow-lg">
                    <Link to="/app/Profile" className="rounded px-3 py-2 text-sm font-bold text-white hover:bg-white/10">
                        My Profile
                    </Link>
                    <Link to="/app/Notifications" className="rounded px-3 py-2 text-sm font-bold text-white hover:bg-white/10">
                        Notifications
                    </Link>
                    <button
                        type="button"
                        onClick={() => {
                            logout();
                            setOpen(false);
                        }}
                        className="rounded px-3 py-2 text-left text-sm font-bold text-danger-text hover:bg-white/10"
                    >
                        Log Out
                    </button>
                </div>
            )}
        </div>
    );
}
