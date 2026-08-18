import { useEffect, useState } from "react";

// The map proxy answers 500 whenever GEOCODING_API_KEY is unset, and a failed
// <img> renders as a broken element with the provider credit still sitting
// under it - crediting a map the traveler cannot see. The attribution is tied
// to a successful load for that reason, and the failure degrades to a written
// message like every other unavailable panel in the app.
export default function StaticMap({ src, alt, imageClassName = "", captionClassName = "" }) {
    const [failed, setFailed] = useState(false);

    // A new destination, or new markers, deserves a fresh attempt.
    useEffect(() => setFailed(false), [src]);

    if (failed) {
        return <span className={`block ${captionClassName}`}>Map unavailable right now.</span>;
    }

    return (
        <>
            <img src={src} alt={alt} onError={() => setFailed(true)} className={imageClassName} />
            <span className={`block ${captionClassName}`}>
                Powered by{" "}
                <a href="https://www.geoapify.com/" target="_blank" rel="noopener noreferrer" className="text-teal">
                    Geoapify
                </a>
                {" · "}
                <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="text-teal">
                    © OpenStreetMap contributors
                </a>
            </span>
        </>
    );
}
