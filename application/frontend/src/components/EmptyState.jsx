export default function EmptyState({ message = "Nothing here yet." }) {
    return (
        <div className="flex flex-col items-center gap-4 rounded-md border-2 border-dashed border-white/35 bg-panel-dark px-10 py-[54px] text-center">
            <p className="text-white/85">{message}</p>
        </div>
    );
}
