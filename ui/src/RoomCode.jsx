import { createSignal, Show } from "solid-js";
import { useNavigate } from "@solidjs/router";
import bgRoomCode from "./assets/bg-purple-circle.png";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

const RoomCode = () => {
    const [joinCode, setJoinCode] = createSignal("");
    const [error, setError] = createSignal("");
    const [isSubmitting, setIsSubmitting] = createSignal(false);
    const navigate = useNavigate();

    const handleSubmit = async (e) => {
        e.preventDefault();
        const code = joinCode().trim().toUpperCase();
        if (!code) {
            setError("Kode room wajib diisi.");
            return;
        }

        setError("");
        setIsSubmitting(true);

        try {
            const response = await fetch(`${API_URL}/api/games/join`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ joinCode: code }),
            });

            const data = await response.json();

            if (!response.ok) {
                setError(data.error || "Gagal masuk ke room.");
                return;
            }

            if (data.session?.id) {
                sessionStorage.setItem("icebreaker_player_session_id", data.session.id);
            }
            if (data.participant?.id) {
                sessionStorage.setItem("icebreaker_participant_id", data.participant.id);
            }

            navigate(`/waiting-room?session=${data.session.id}`, { state: data });
        } catch (err) {
            setError("Tidak dapat terhubung ke server.");
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <>
            <div
                style={{ "background-image": `url(${bgRoomCode})` }}
                class="bg-cover bg-center bg-no-repeat h-screen w-screen overflow-hidden flex flex-col items-center justify-center bg-fixed"
            >
                <p class="text-white font-mono text-3xl font-bold">IceBreaker</p>
                <form
                    onSubmit={handleSubmit}
                    class="bg-white rounded-2xl w-120 max-w-[90%] p-6 m-7 flex flex-col gap-3 items-center justify-center"
                >
                    <input
                        type="text"
                        maxLength={6}
                        value={joinCode()}
                        onInput={(e) => setJoinCode(e.currentTarget.value.toUpperCase())}
                        class="border border-gray-400 w-[87%] py-3 rounded-md text-center text-xl font-jakarta-sans font-extrabold uppercase tracking-widest"
                        placeholder="Enter room code"
                        required
                    />
                    <Show when={error()}>
                        <p class="text-red-600 text-sm font-medium text-center">{error()}</p>
                    </Show>
                    <button
                        type="submit"
                        disabled={isSubmitting()}
                        class="w-[87%] text-white bg-[#7209B7] rounded-md py-3 font-semibold hover:bg-[#a12cef] disabled:opacity-60 cursor-pointer"
                    >
                        {isSubmitting() ? "Joining..." : "Enter"}
                    </button>
                </form>
            </div>
        </>
    );
};

export default RoomCode;
