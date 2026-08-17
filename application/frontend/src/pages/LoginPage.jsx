import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import Field from "../components/Field.jsx";
import TextInput from "../components/TextInput.jsx";
import Button from "../components/Button.jsx";
import { useAuth } from "../hooks/useAuth.js";
import { getSafeReturnTarget } from "../context/AuthContext.jsx";
import { loginAccount } from "../api/client.js";

function extractErrorMessage(data, fallback) {
    if (typeof data.message === "string") return data.message;
    if (typeof data.error === "string") return data.error;
    if (data.message && typeof data.message === "object") return Object.values(data.message).join(" ");
    if (data.error && typeof data.error === "object") return Object.values(data.error).join(" ");
    return fallback;
}

export default function LoginPage() {
    const { login } = useAuth();
    const navigate = useNavigate();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    async function handleSubmit(event) {
        event.preventDefault();
        setError("");

        const trimmedEmail = email.trim();
        if (!trimmedEmail || !password) {
            setError("Please fill out all fields");
            return;
        }

        setSubmitting(true);
        try {
            const { response, data } = await loginAccount({ email: trimmedEmail, password });
            if (!response.ok) throw new Error(extractErrorMessage(data, "Login failed"));
            if (!data.token) throw new Error("The server did not create a login session. Please try again.");

            login(data.token, data.user || data.traveler || { email: trimmedEmail });
            navigate(getSafeReturnTarget());
        } catch (submitError) {
            setError(submitError.message);
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <div className="min-h-screen bg-[#0b1728] text-white">
            <Navbar />
            <main className="flex min-h-[calc(100vh-90px)] items-center justify-center px-6 py-10">
                <section className="w-full max-w-md rounded-lg border border-glass-border bg-glass-bg p-8 shadow-[0_25px_55px_rgba(0,0,0,0.28)]">
                    <img src="/public/assets/Voyago-logo-hero.png" alt="VoyaGo Logo" className="mx-auto h-14 w-auto" />
                    <h1 className="mt-6 text-center font-heading text-3xl">Welcome Back</h1>
                    <p className="mt-1 text-center font-body text-sm text-white/85">
                        Log in to continue your journey
                    </p>

                    <form className="mt-8 flex flex-col gap-5" onSubmit={handleSubmit}>
                        <Field label="Email">
                            <TextInput
                                type="email"
                                placeholder="Enter your email address"
                                value={email}
                                onChange={(event) => setEmail(event.target.value)}
                                required
                            />
                        </Field>

                        <Field label="Password">
                            <TextInput
                                type="password"
                                placeholder="Enter your password"
                                value={password}
                                onChange={(event) => setPassword(event.target.value)}
                                required
                            />
                        </Field>

                        {error && <p className="text-sm text-danger-text">{error}</p>}

                        <Button type="submit" variant="primary" className="w-full" disabled={submitting}>
                            {submitting ? "Logging in…" : "Log In"}
                        </Button>
                    </form>

                    <div className="my-6 h-px bg-white/20" />

                    <p className="text-center text-sm text-white/85">
                        Don't have an account? <Link to="/app/SignUp" className="text-teal hover:text-white">Create Account</Link>
                    </p>
                </section>
            </main>
        </div>
    );
}
