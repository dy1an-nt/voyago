// Sidebar index plus numbered sections. The index uses plain in-page hash
// anchors: they target ids on the current route, so the browser handles the
// jump and React Router never sees a navigation.
export default function LegalLayout({ sections }) {
    return (
        <div className="flex gap-8 max-[900px]:flex-col">
            <aside className="w-56 shrink-0 max-[900px]:w-full">
                <h2 className="text-xs font-bold uppercase tracking-wide text-text-muted">On This Page</h2>
                <ul className="mt-3 flex flex-col gap-2">
                    {sections.map((section) => (
                        <li key={section.id}>
                            <a href={`#${section.id}`} className="text-sm text-white/78 hover:text-teal">
                                {section.navLabel}
                            </a>
                        </li>
                    ))}
                </ul>
            </aside>

            <div className="flex min-w-0 flex-1 flex-col gap-4">
                {sections.map((section, index) => (
                    <section
                        key={section.id}
                        id={section.id}
                        className="scroll-mt-6 rounded-md border border-white/20 bg-panel p-5"
                    >
                        <h2 className="font-heading text-xl font-normal">
                            {index + 1}. {section.title}
                        </h2>
                        {section.paragraphs.map((paragraph) => (
                            <p key={paragraph} className="mt-2 text-sm text-white/78">
                                {paragraph}
                            </p>
                        ))}
                    </section>
                ))}
            </div>
        </div>
    );
}
