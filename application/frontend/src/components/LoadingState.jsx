export default function LoadingState({ message = "Loading…" }) {
    return (
        <div className="flex flex-col items-center gap-4 rounded-md border border-white/20 bg-panel px-10 py-[70px] text-center">
            <div className="h-11 w-11 animate-spin rounded-full border-4 border-teal/25 border-t-teal" />
            <p className="text-white/85">{message}</p>
        </div>
    );
}
