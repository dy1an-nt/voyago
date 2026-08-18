import PublicNavbar from "./PublicNavbar.jsx";

// Shared chrome for the informational pages: public header, a kicker/title/
// description block, then the page's own content.
export default function InfoPage({ active, kicker, title, description, children }) {
    return (
        <div className="min-h-screen bg-[#0b1728] text-white">
            <PublicNavbar active={active} />

            <main className="flex justify-center px-10 py-12 max-[900px]:px-4">
                <div className="w-full max-w-4xl">
                    <header>
                        {kicker && <p className="text-sm font-bold uppercase tracking-wide text-teal">{kicker}</p>}
                        <h1 className="mt-2 font-heading text-4xl">{title}</h1>
                        {description && <p className="mt-3 max-w-2xl text-white/78">{description}</p>}
                    </header>

                    <div className="mt-8">{children}</div>
                </div>
            </main>
        </div>
    );
}
