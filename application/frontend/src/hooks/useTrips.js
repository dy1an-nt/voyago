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
        let cancelled = false;
        setState({ data: null, loading: true, error: null });

        loadTrips()
            .then((trips) => {
                if (!cancelled) setState({ data: trips, loading: false, error: null });
            })
            .catch((error) => {
                if (!cancelled) setState({ data: null, loading: false, error });
            });

        return () => {
            cancelled = true;
        };
    }, []);

    return { ...state, refetch };
}
