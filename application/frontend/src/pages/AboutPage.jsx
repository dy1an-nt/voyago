import InfoPage from "../components/InfoPage.jsx";

const HIGHLIGHTS = [
    {
        title: "What is VoyaGo?",
        body: "Your new Trip Mate planning an itinerary based on your desire.",
    },
    {
        title: "Who's the Target?",
        body: "Anyone who wants to build a solid schedule with a minimal effort.",
    },
    {
        title: "Why VoyaGo?",
        body: "As unique features, we provide vaccination requirements, advisory levels, and customizable itineraries. VoyaGo allows you to budget and collaborate with other travelers, using data from the CDC and the US Department of State for you to make informed decisions aligning with your preferences and needs.",
    },
];

const TEAM = [
    {
        name: "Dylan Teopaco",
        role: "Team Lead & Backend Developer",
        photo: "/assets/Dylan.webp",
        bio: "Born and lived in the Bay Area my whole life. I love coffee and enjoy the process of making it. My current interest relating to computer science is fullstack development and AI/ML.",
    },
    {
        name: "Yuya Hamase",
        role: "Frontend Developer",
        photo: "/assets/Yuya.webp",
        bio: "Was born in Japan and moved to Canada after graduating middle school. After getting a high school diploma, moved to California and started studying CS.",
    },
    {
        name: "Rosa Melton",
        role: "Database Manager",
        photo: "/assets/Rosa.webp",
        bio: "A Bay Area native who loves to travel but loves her home even more. She has been to Ecuador and China and wishes to further expand her understanding of the world through travel.",
    },
    {
        name: "Patricia Ann Payumo",
        role: "Technical Writer & Backend DB Support",
        photo: "/assets/Patricia.webp",
        bio: "An introvert who finds peace in silence in a world that can't stop talking. She loves staying home, listening to music, playing video games, and reading books, appreciating the coziness of home and finding beauty in the quiet.",
    },
    {
        name: "Gokul Krishna R. N.",
        role: "Front End Developer",
        photo: "/assets/Gokul.webp",
        bio: "Computer Science Major doing my Bachelor's. Interested in the world of user-centric design and system architecture towards my graduation in May 2027. Loves reading science fiction novels, going to parties, perfectionist, and happy go lucky person.",
    },
];

export default function AboutPage() {
    return (
        <InfoPage active="about" title="About Us">
            <div className="grid grid-cols-3 gap-5 max-[900px]:grid-cols-1">
                {HIGHLIGHTS.map((item) => (
                    <article key={item.title} className="rounded-md border border-white/20 bg-panel p-5">
                        <h2 className="font-heading text-xl font-normal">{item.title}</h2>
                        <p className="mt-2 text-sm text-white/78">{item.body}</p>
                    </article>
                ))}
            </div>

            <h2 className="mt-12 font-heading text-3xl">Meet the Team</h2>

            <div className="mt-6 grid grid-cols-3 gap-5 max-[900px]:grid-cols-1">
                {TEAM.map((member) => (
                    <figure key={member.name} className="flex flex-col gap-3 rounded-md border border-white/20 bg-panel p-5">
                        <img
                            src={member.photo}
                            alt={member.name}
                            loading="lazy"
                            className="h-40 w-full rounded-md object-cover"
                        />
                        <figcaption>
                            <div className="font-heading text-lg">{member.name}</div>
                            <div className="text-sm font-bold text-teal">{member.role}</div>
                            <p className="mt-2 text-sm text-white/78">{member.bio}</p>
                        </figcaption>
                    </figure>
                ))}
            </div>
        </InfoPage>
    );
}
