import { useEffect, useState } from "react";
import { createTripGroup, fetchCurrentTraveler, fetchTripGroup, updateGroupApproval } from "../api/client.js";

export default function GroupConsensusPanel({ tripId }) {
    const [group, setGroup] = useState(null);
    const [missing, setMissing] = useState(false);
    const [groupName, setGroupName] = useState("");
    const [status, setStatus] = useState("");
    const [travelerId, setTravelerId] = useState(null);

    useEffect(() => {
        const controller = new AbortController();
        fetchTripGroup(tripId, { signal: controller.signal })
            .then(setGroup)
            .catch((error) => {
                if (error?.status === 404) setMissing(true);
                else if (error?.name !== "AbortError") setStatus(error.message);
            });
        fetchCurrentTraveler({ signal: controller.signal })
            .then((traveler) => setTravelerId(traveler.travelerId))
            .catch(() => {});
        return () => controller.abort();
    }, [tripId]);

    async function handleCreate(event) {
        event.preventDefault();
        try {
            const created = await createTripGroup(tripId, groupName.trim());
            setGroup(created);
            setMissing(false);
        } catch (error) {
            setStatus(error.message);
        }
    }

    async function handleApproval(approved) {
        try {
            setGroup(await updateGroupApproval(tripId, approved));
        } catch (error) {
            setStatus(error.message);
        }
    }

    if (missing) {
        return (
            <section aria-labelledby="group-title">
                <h2 id="group-title" className="font-heading text-2xl font-normal">Group consensus</h2>
                <form onSubmit={handleCreate} className="mt-3 flex gap-3 max-[600px]:flex-col">
                    <input required value={groupName} onChange={(event) => setGroupName(event.target.value)} placeholder="Group name" className="flex-1 rounded-md border border-white/30 bg-input-bg px-3 py-2" />
                    <button className="rounded-xl border border-white/45 bg-primary px-4 py-2 text-sm font-bold">Create group</button>
                </form>
                {status && <p className="mt-2 text-sm text-danger-text">{status}</p>}
            </section>
        );
    }
    if (!group) return status ? <p className="text-sm text-danger-text">{status}</p> : null;

    const currentMember = group.members.find((member) => Number(member.travelerId) === Number(travelerId));

    return (
        <section aria-labelledby="group-title">
            <h2 id="group-title" className="font-heading text-2xl font-normal">{group.groupName} consensus</h2>
            <p className="mt-1 text-sm text-white/70">{group.consensus.approvedCount} of {group.consensus.memberCount} members approved.</p>
            <div className="mt-3 flex flex-wrap gap-2">
                {group.members.map((member) => <span key={member.groupTravelerId} className={`rounded-full px-3 py-1 text-xs ${member.itineraryApprovedAt ? "bg-good-bg text-good-text" : "bg-warn-bg text-warn-text"}`}>{member.name || member.username}: {member.itineraryApprovedAt ? "Approved" : "Pending"}</span>)}
            </div>
            <button type="button" onClick={() => handleApproval(!currentMember?.itineraryApprovedAt)} className="mt-3 rounded-xl border border-white/45 bg-primary px-4 py-2 text-sm font-bold">
                {currentMember?.itineraryApprovedAt ? "Withdraw approval" : "Approve itinerary"}
            </button>
            {status && <p className="mt-2 text-sm text-danger-text">{status}</p>}
        </section>
    );
}
