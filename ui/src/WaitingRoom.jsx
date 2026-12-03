import { createEffect, createSignal, For, onCleanup, onMount, Show } from "solid-js";
import { useLocation, useNavigate, useSearchParams } from "@solidjs/router";
import bgImage from "./assets/bg-purple-circle.png";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

const WaitingRoom = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();

    const initialState = location.state || {};
    const [session, setSession] = createSignal(initialState.session || null);
    const [teams, setTeams] = createSignal(initialState.teams || []);
    const [participant, setParticipant] = createSignal(initialState.participant || null);
    const [selectedTeamId, setSelectedTeamId] = createSignal(
        initialState.participant?.team_id || null
    );
    const [selectingTeamId, setSelectingTeamId] = createSignal(null);
    const [error, setError] = createSignal("");
    const [isLoading, setIsLoading] = createSignal(!initialState.session);

    const getSessionId = () =>
        searchParams.session ||
        initialState.session?.id ||
        sessionStorage.getItem("icebreaker_player_session_id");

    const getParticipantId = () =>
        participant()?.id ||
        initialState.participant?.id ||
        sessionStorage.getItem("icebreaker_participant_id");

    const selectedTeam = () =>
        teams().find(
            (team) =>
                team.id === selectedTeamId() ||
                (getParticipantId() && team.captain_id === getParticipantId())
        );

    const fetchLobby = async () => {
        const sessionId = getSessionId();
        if (!sessionId) {
            setError("Sesi tidak ditemukan. Silakan masukkan room code kembali.");
            setIsLoading(false);
            return;
        }

        try {
            const response = await fetch(`${API_URL}/api/games/${sessionId}`);
            const data = await response.json();

            if (!response.ok) {
                setError(data.error || "Gagal memuat data room.");
                return;
            }

            setSession(data.session);
            setTeams(data.teams || []);

            if (data.session?.status === "active") {
                navigate(`/player-game?session=${data.session.id}`, { state: data });
                return;
            }

            const pid = getParticipantId();
            if (pid) {
                const myTeam = (data.teams || []).find((team) => team.captain_id === pid);
                setSelectedTeamId(myTeam ? myTeam.id : null);
            }

            setError("");
        } catch (err) {
            setError("Tidak dapat terhubung ke server.");
        } finally {
            setIsLoading(false);
        }
    };

    const handleSelectTeam = async (teamId) => {
        const sessionId = getSessionId();
        const participantId = getParticipantId();

        if (!sessionId || !participantId) {
            setError("Sesi team leader tidak valid. Silakan masuk ulang lewat Room Code.");
            return;
        }

        setError("");
        setSelectingTeamId(teamId);

        try {
            const response = await fetch(`${API_URL}/api/games/${sessionId}/select-team`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ participantId, teamId }),
            });

            const data = await response.json();

            if (!response.ok) {
                setError(data.error || "Gagal memilih tim.");
                await fetchLobby();
                return;
            }

            setSession(data.session);
            setTeams(data.teams || []);

            if (data.session?.status === "active") {
                navigate(`/player-game?session=${data.session.id}`, { state: data });
                return;
            }
            setParticipant(data.participant);
            setSelectedTeamId(data.participant?.team_id || teamId);
        } catch (err) {
            setError("Tidak dapat terhubung ke server.");
        } finally {
            setSelectingTeamId(null);
        }
    };

    createEffect(() => {
        document.body.style.margin = "0";
        document.body.style.backgroundImage = `url(${bgImage})`;
        document.body.style.backgroundSize = "cover";
        document.body.style.backgroundPosition = "center";
        document.body.style.backgroundRepeat = "no-repeat";
        document.body.style.backgroundAttachment = "fixed";
    });

    onCleanup(() => {
        document.body.style.backgroundImage = "";
    });

    onMount(() => {
        fetchLobby();
        const intervalId = setInterval(fetchLobby, 3000);
        onCleanup(() => clearInterval(intervalId));
    });

    return (
        <>
            <div class="font-[Space_Mono] flex flex-col justify-center items-center min-h-dvh py-8 px-4 gap-5">
                <p class="text-white font-bold text-2xl">
                    IceBreaker
                </p>

                <div class="bg-white w-full max-w-lg p-8 rounded-2xl font-[Plus Jakarta Sans] flex flex-col items-center gap-6 shadow-lg">
                    <div class="flex items-center gap-6">
                        <div class="bg-black h-28 w-28 text-white flex items-center justify-center rounded-lg">
                            QR
                        </div>
                        <div>
                            <p class="text-lg text-gray-600">
                                Room Code
                            </p>
                            <p class="text-3xl font-bold tracking-widest text-[#7209B7]">
                                {session()?.join_code || "------"}
                            </p>
                        </div>
                    </div>

                    <div class="w-full border-t border-gray-200 pt-4">
                        <p class="text-lg font-bold text-[#7209B7] text-center mb-1">
                            Pilih Team Anda (Team Leader)
                        </p>
                        <p class="text-xs text-gray-500 text-center mb-4">
                            Setiap tim hanya dapat diisi oleh 1 orang team leader
                        </p>

                        <Show when={error()}>
                            <p class="text-red-600 text-sm font-medium text-center mb-3">{error()}</p>
                        </Show>

                        <Show
                            when={!isLoading() && teams().length > 0}
                            fallback={
                                <p class="text-center text-gray-500 text-sm">
                                    {isLoading() ? "Loading teams..." : "Belum ada tim tersedia."}
                                </p>
                            }
                        >
                            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full">
                                <For each={teams()}>
                                    {(team) => {
                                        const isMine = () =>
                                            team.id === selectedTeamId() ||
                                            (getParticipantId() && team.captain_id === getParticipantId());
                                        const isTakenByOther = () =>
                                            Boolean(team.is_joined || team.captain_id) && !isMine();
                                        const isBusy = () => selectingTeamId() === team.id;

                                        return (
                                            <button
                                                type="button"
                                                disabled={isTakenByOther() || isBusy()}
                                                onClick={() => handleSelectTeam(team.id)}
                                                class={`w-full px-4 py-3 rounded-xl font-semibold flex items-center justify-between transition ${
                                                    isMine()
                                                        ? "bg-[#F72585] text-white cursor-default"
                                                        : isTakenByOther()
                                                        ? "bg-gray-200 text-gray-500 cursor-not-allowed"
                                                        : "bg-[#7209B7] hover:bg-[#8a21cf] text-white cursor-pointer"
                                                }`}
                                            >
                                                <span class="truncate">{team.name}</span>
                                                <span class="text-xs px-2 py-0.5 rounded bg-black/15 ml-2 shrink-0">
                                                    {isBusy()
                                                        ? "Saving..."
                                                        : isMine()
                                                        ? "Your Team"
                                                        : isTakenByOther()
                                                        ? "Taken"
                                                        : "Join"}
                                                </span>
                                            </button>
                                        );
                                    }}
                                </For>
                            </div>
                        </Show>
                    </div>

                    <Show when={!getSessionId()}>
                        <button
                            type="button"
                            onClick={() => navigate("/room-code")}
                            class="text-sm text-[#7209B7] underline cursor-pointer"
                        >
                            Kembali ke Room Code
                        </button>
                    </Show>
                </div>

                <p class="text-white font-bold text-lg text-center">
                    {selectedTeam()
                        ? `Joined ${selectedTeam().name} — Waiting for host to start...`
                        : "Select an available team above..."}
                </p>
            </div>
        </>
    );
};

export default WaitingRoom;
