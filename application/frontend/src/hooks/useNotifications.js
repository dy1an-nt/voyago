import { useCallback, useEffect, useState } from "react";
import { fetchNotifications, markAllNotificationsRead, markNotificationRead } from "../api/client.js";

const INITIAL = { notifications: [], loading: true, error: null, sessionExpired: false };

// GET /notifications answers { results, unreadCount }; the count is derived
// from the same list the page renders, so it is recomputed locally after a
// read rather than refetched — the two can never disagree that way.
export function useNotifications() {
    const [state, setState] = useState(INITIAL);

    const load = useCallback((signal) => {
        if (!localStorage.getItem("token")) {
            setState({ ...INITIAL, loading: false, sessionExpired: true, error: "Please log in to view your notifications." });
            return;
        }
        setState((current) => ({ ...current, loading: true, error: null }));

        fetchNotifications({ signal })
            .then((data) => {
                if (signal?.aborted) return;
                setState({
                    notifications: Array.isArray(data?.results) ? data.results : [],
                    loading: false,
                    error: null,
                    sessionExpired: false,
                });
            })
            .catch((error) => {
                if (error?.name === "AbortError") return;
                setState({
                    ...INITIAL,
                    loading: false,
                    sessionExpired: error?.status === 401,
                    error: error.message || "Your notifications could not be loaded.",
                });
            });
    }, []);

    useEffect(() => {
        const controller = new AbortController();
        load(controller.signal);
        return () => controller.abort();
    }, [load]);

    // The PATCH returns the updated row, so the list is reconciled from the
    // server's version rather than a guess about what changed.
    const markRead = useCallback(async (notificationId) => {
        const updated = await markNotificationRead(notificationId);
        setState((current) => ({
            ...current,
            notifications: current.notifications.map((notification) =>
                notification.notificationId === notificationId ? { ...notification, ...updated } : notification,
            ),
        }));
    }, []);

    const markAllRead = useCallback(async () => {
        await markAllNotificationsRead();
        setState((current) => ({
            ...current,
            notifications: current.notifications.map((notification) => ({ ...notification, isRead: true })),
        }));
    }, []);

    const unreadCount = state.notifications.filter((notification) => !notification.isRead).length;

    return { ...state, unreadCount, markRead, markAllRead, refetch: () => load() };
}
