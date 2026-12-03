import { createSignal, For, onCleanup, onMount, Show } from "solid-js";
import { useLocation, useNavigate, useSearchParams } from "@solidjs/router";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

const DisplayCode = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();

    const initialState = location.state || {};
    const [session, setSession] = createSignal(initialState.session || null);
    const [teams, setTeams] = createSignal(
        (initialState.teams || []).map((team) => ({
            ...team,
            is_joined: Boolean(team.is_joined ?? team.captain_id),
            leader: team.leader ?? null,
        }))
    );
    const [error, setError] = createSignal("");
    const [isLoading, setIsLoading] = createSignal(!initialState.session);
    const [isStarting, setIsStarting] = createSignal(false);

    const joinedTeamsCount = () => teams().filter((team) => team.is_joined).length;

    const getSessionId = () =>
        searchParams.session ||
        initialState.session?.id ||
        sessionStorage.getItem("icebreaker_session_id");

    const fetchGameLobby = async () => {
        const sessionId = getSessionId();
        if (!sessionId) {
            setError("Sesi permainan tidak ditemukan. Silakan buat game terlebih dahulu.");
            setIsLoading(false);
            return;
        }

        try {
            const response = await fetch(`${API_URL}/api/games/${sessionId}`);
            const data = await response.json();

            if (!response.ok) {
                setError(data.error || "Gagal memuat data lobby.");
                return;
            }

            setSession(data.session);
            setTeams(data.teams || []);
            setError("");
        } catch (err) {
            setError("Tidak dapat terhubung ke server.");
        } finally {
            setIsLoading(false);
        }
    };

    const handleStartGame = async () => {
        const sessionId = getSessionId();
        if (!sessionId) {
            setError("Sesi permainan tidak ditemukan.");
            return;
        }

        setError("");
        setIsStarting(true);

        try {
            const hostToken = sessionStorage.getItem("icebreaker_host_token") || undefined;
            const response = await fetch(`${API_URL}/api/games/${sessionId}/start`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ hostToken }),
            });

            const data = await response.json();

            if (!response.ok) {
                setError(data.error || "Gagal memulai permainan.");
                return;
            }

            navigate(`/host-game-host?session=${sessionId}`, { state: data });
        } catch (err) {
            setError("Tidak dapat terhubung ke server.");
        } finally {
            setIsStarting(false);
        }
    };

    onMount(() => {
        fetchGameLobby();
        const intervalId = setInterval(fetchGameLobby, 3000);
        onCleanup(() => clearInterval(intervalId));
    });

    return (
        <>
            <div class="font-[Plus Jakarta Sans] flex flex-col justify-center items-center h-screen gap-4">
                <h2 class="text-4xl font-semibold text-[#7209B7]">Gather your team!</h2>
                <p class="text-base font-semibold">Scan the QR code or enter the room code to join as team leader</p>

                <Show when={error()}>
                    <p class="text-red-600 text-sm font-medium">{error()}</p>
                </Show>

                {/* teams and QR code */}
                <div class="justify-items-center flex gap-5">
                    {/* teams */}
                    <div class="overflow-y-auto box-border h-64 border border-[#F72585] rounded-lg px-3">
                        <table class="border-separate border-spacing-y-4">
                            <thead>
                                <tr>
                                    <th class="pe-50 text-left">
                                        <span class="text-3xl font-medium">Teams</span>
                                    </th>
                                    <th class="ps-8 text-right">
                                        <span class="bg-[#F72585] text-white p-1 rounded-md font-medium py-0.5 px-2">
                                            {joinedTeamsCount()} / {teams().length} teams joined
                                        </span>
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                <Show
                                    when={!isLoading() && teams().length > 0}
                                    fallback={
                                        <tr>
                                            <td colSpan="2" class="text-gray-500 text-sm">
                                                {isLoading() ? "Loading teams..." : "Belum ada tim."}
                                            </td>
                                        </tr>
                                    }
                                >
                                    <For each={teams()}>
                                        {(team) => {
                                            const isJoined = () => Boolean(team.is_joined || team.captain_id);
                                            const leaderLabel = () => {
                                                if (!isJoined()) return "Waiting for Team Leader";
                                                return team.leader?.display_name
                                                    ? `Team Leader: ${team.leader.display_name}`
                                                    : "Team Leader joined";
                                            };

                                            return (
                                                <tr>
                                                    <td>
                                                        <span class="font-medium">{team.name}</span>
                                                        <br />
                                                        <span class="text-sm text-gray-600">
                                                            {leaderLabel()}
                                                        </span>
                                                    </td>
                                                    <td class="grid justify-items-end">
                                                        <span
                                                            class={`py-0.5 px-5 rounded-md text-white ${
                                                                isJoined() ? "bg-[#F72585]" : "bg-gray-400"
                                                            }`}
                                                        >
                                                            {isJoined() ? "Joined" : "Waiting"}
                                                        </span>
                                                    </td>
                                                </tr>
                                            );
                                        }}
                                    </For>
                                </Show>
                            </tbody>
                        </table>
                    </div>

                    {/* QR Code */}
                    <div class="flex flex-col items-center gap-5">
                        <div class="bg-black h-40 w-40 text-white flex items-center justify-center">
                            QR
                        </div>
                        <div class="flex flex-col items-center">
                            <p class="text-xl">
                                Room Code:
                            </p>
                            <p class="font-bold text-2xl tracking-widest">
                                {session()?.join_code || "------"}
                            </p>
                        </div>
                    </div>
                </div>

                <button
                    onClick={handleStartGame}
                    disabled={isStarting() || isLoading()}
                    class="font-jakarta-sans font-bold bg-[#7209B7] hover:bg-[#8a21cf] p-2 m-5 text-white rounded-2xl w-175 disabled:opacity-60 cursor-pointer"
                >
                    {isStarting() ? "Starting Game..." : "Start Game"}
                </button>
            </div>
        </>
    );
};

export default DisplayCode;
