import { useCallback, useEffect, useState } from "react";
import { loadTrips } from "../lib/trips.js";

export function useTrips() {
    const [state, setState] = useState({ data: null, loading: true, error: null });

    const refetch = useCallback(() => {
        setState({ data: null, loading: true, error: null });
        return loadTrips()
            .then((trips) => {
                setState({ data: trips, loading: false, error: null });
            })
            .catch((error) => {
                setState({ data: null, loading: false, error });
            });
    }, []);

    useEffect(() => {
        const controller = new AbortController();
        setState({ data: null, loading: true, error: null });

        loadTrips({ signal: controller.signal })
            .then((trips) => {
                if (controller.signal.aborted) return;
                setState({ data: trips, loading: false, error: null });
            })
            .catch((error) => {
                if (error?.name === "AbortError") return;
                setState({ data: null, loading: false, error });
            });

        return () => controller.abort();
    }, []);

    return { ...state, refetch };
}
