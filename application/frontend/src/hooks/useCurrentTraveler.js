import { useEffect, useState } from "react";
import { fetchCurrentTraveler } from "../api/client.js";

const INITIAL = { traveler: null, loading: true, error: null, sessionExpired: false };

export function useCurrentTraveler() {
    const [state, setState] = useState(INITIAL);

    useEffect(() => {
        if (!localStorage.getItem("token")) {
            setState({ ...INITIAL, loading: false, sessionExpired: true, error: "Log in to view your profile." });
            return undefined;
        }

        const controller = new AbortController();

        fetchCurrentTraveler({ signal: controller.signal })
            .then((traveler) => {
                if (controller.signal.aborted) return;
                setState({ traveler, loading: false, error: null, sessionExpired: false });
            })
            .catch((error) => {
                if (error?.name === "AbortError") return;
                setState({
                    ...INITIAL,
                    loading: false,
                    sessionExpired: error?.status === 401,
                    error: error.message || "Your profile could not be loaded.",
                });
            });

        return () => controller.abort();
    }, []);

    return state;
}
