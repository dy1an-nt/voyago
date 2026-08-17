import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import Field from "../components/Field.jsx";
import TextInput from "../components/TextInput.jsx";
import Button from "../components/Button.jsx";
import { useAuth } from "../hooks/useAuth.js";
import { getSafeReturnTarget } from "../context/AuthContext.jsx";
import { registerAccount } from "../api/client.js";

function extractErrorMessage(data, fallback) {
    if (typeof data.message === "string") return data.message;
    if (typeof data.error === "string") return data.error;
    if (data.message && typeof data.message === "object") return Object.values(data.message).join(" ");
    if (data.error && typeof data.error === "object") return Object.values(data.error).join(" ");
    return fallback;
}

const INITIAL_FORM = { name: "", username: "", email: "", password: "", confirmPassword: "" };

export default function SignUpPage() {
    const { login } = useAuth();
    const navigate = useNavigate();
    const [form, setForm] = useState(INITIAL_FORM);
    const [errors, setErrors] = useState([]);
    const [submitting, setSubmitting] = useState(false);

    function updateField(field) {
        return (event) => setForm((current) => ({ ...current, [field]: event.target.value }));
    }

    async function handleSubmit(event) {
        event.preventDefault();

        const name = form.name.trim();
        const email = form.email.trim();
        const username = form.username.trim();
        const { password, confirmPassword } = form;

        const nextErrors = [];
        if (!name || !email || !username || !password) {
            nextErrors.push("Please fill out all fields");
        }
        if (confirmPassword !== password) {
            nextErrors.push("Passwords do not match");
        }
        if (!/[A-Z]/.test(password)) {
            nextErrors.push("Password must have at least one capitalized letter");
        }
        if (!/\d/.test(password)) {
            nextErrors.push("Password must have at least one numerical character");
        }
        if (password.length < 8) {
            nextErrors.push("Password must have at least 8 characters");
        }
        if (!/^[a-zA-Z0-9_]+$/.test(username)) {
            nextErrors.push("Username must not contain special characters");
        }

        if (nextErrors.length > 0) {
            setErrors(nextErrors);
            return;
        }
        setErrors([]);

        setSubmitting(true);
        try {
            const { response, data } = await registerAccount({ name, email, username, password });
            if (!response.ok) throw new Error(extractErrorMessage(data, "Registration failed"));
            if (!data.token) throw new Error("The server did not create a login session. Please try again.");

            login(data.token, data.user || data.traveler || { name, email, username });
            navigate(getSafeReturnTarget());
        } catch (submitError) {
            setErrors([submitError.message]);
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
                    <h1 className="mt-6 text-center font-heading text-3xl">Welcome</h1>
                    <p className="mt-1 text-center font-body text-sm text-white/85">
                        Sign up to start your journey
                    </p>

                    <form className="mt-8 flex flex-col gap-5" onSubmit={handleSubmit}>
                        <Field label="Name">
                            <TextInput
                                placeholder="Enter your name"
                                value={form.name}
                                onChange={updateField("name")}
                                required
                            />
                        </Field>

                        <Field label="Username">
                            <TextInput
                                placeholder="Enter your username"
                                value={form.username}
                                onChange={updateField("username")}
                                required
                            />
                        </Field>

                        <Field label="Email">
                            <TextInput
                                type="email"
                                placeholder="Enter your email address"
                                value={form.email}
                                onChange={updateField("email")}
                                required
                            />
                        </Field>

                        <Field label="Password">
                            <TextInput
                                type="password"
                                placeholder="Enter your password"
                                value={form.password}
                                onChange={updateField("password")}
                                required
                            />
                        </Field>

                        <ul className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-white/60">
                            <li>One special character</li>
                            <li>One uppercase character</li>
                            <li>8 characters minimum</li>
                            <li>One number</li>
                        </ul>

                        <Field label="Retype Password">
                            <TextInput
                                type="password"
                                placeholder="Retype your password"
                                value={form.confirmPassword}
                                onChange={updateField("confirmPassword")}
                                required
                            />
                        </Field>

                        {errors.length > 0 && (
                            <ul className="flex flex-col gap-1 text-sm text-danger-text">
                                {errors.map((message) => (
                                    <li key={message}>- {message}</li>
                                ))}
                            </ul>
                        )}

                        <Button type="submit" variant="primary" className="w-full" disabled={submitting}>
                            {submitting ? "Signing up…" : "Sign Up"}
                        </Button>
                    </form>

                    <div className="my-6 h-px bg-white/20" />

                    <p className="text-center text-sm text-white/85">
                        Already have an account? <Link to="/app/LogIn" className="text-teal hover:text-white">Log In</Link>
                    </p>
                </section>
            </main>
        </div>
    );
}
