import { Link } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import Button from "../components/Button.jsx";

export default function NotFoundPage() {
    return (
        <div className="min-h-screen bg-[#0b1728]">
            <Navbar />
            <div className="flex min-h-[calc(100vh-90px)] flex-col items-center justify-center gap-4 px-6 text-center text-white">
                <h1 className="font-heading text-4xl">Page not found</h1>
                <p className="text-white/78">The page you're looking for doesn't exist.</p>
                <Link to="/">
                    <Button variant="primary">Back to Home</Button>
                </Link>
            </div>
        </div>
    );
}
