export default function ErrorState({ message = "Something went wrong." }) {
    return (
        <div className="flex items-start gap-3.5 rounded-md border border-[rgba(245,198,194,0.4)] bg-danger-bg px-6 py-[22px]">
            <i className="fa-solid fa-triangle-exclamation mt-0.5 text-danger-border" aria-hidden="true" />
            <p className="text-danger-text">{message}</p>
        </div>
    );
}
