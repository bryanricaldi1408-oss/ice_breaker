import { createSignal, onCleanup, onMount, Show } from "solid-js";
import { useLocation, useNavigate, useSearchParams } from "@solidjs/router";
import moveIcon from "./assets/move.svg";
import talkIcon from "./assets/talk.svg";
import createIcon from "./assets/create.svg";
import wildcardIcon from "./assets/wildcard.svg";
import GameBoard from "./GameBoard";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

const TEAM_COLORS = [
  "bg-red-500",
  "bg-blue-500",
  "bg-green-500",
  "bg-yellow-400",
  "bg-pink-500",
  "bg-orange-500",
  "bg-teal-500",
  "bg-indigo-500",
  "bg-lime-500",
  "bg-cyan-500",
];

const CARD_META = {
  move: { category: "MOVE", icon: moveIcon, title: "Move Challenge" },
  talk: { category: "TALK", icon: talkIcon, title: "Talk Challenge" },
  create: { category: "CREATE", icon: createIcon, title: "Create Challenge" },
  wildcard: { category: "WILDCARD", icon: wildcardIcon, title: "Wildcard Challenge" },
};

function mapActiveCard(activeTurn) {
  if (!activeTurn) return null;
  const isWildcard = activeTurn.space_type === "wildcard";

  if (isWildcard && !activeTurn.chosen_type && !activeTurn.prompt_id) {
    return {
      id: activeTurn.id,
      category: "WILDCARD",
      icon: wildcardIcon,
      title: "Wildcard Challenge!",
      prompt: "",
      isWildcardPending: true,
    };
  }

  const effectiveType = activeTurn.prompt_type || activeTurn.chosen_type || activeTurn.space_type || "move";
  const meta = CARD_META[effectiveType] || CARD_META.move;

  return {
    id: activeTurn.prompt_id || activeTurn.id,
    category: isWildcard ? `WILDCARD • ${meta.category}` : meta.category,
    icon: isWildcard ? wildcardIcon : meta.icon,
    title: isWildcard ? `Wildcard (${meta.title})` : meta.title,
    prompt: activeTurn.prompt_text || "Selesaikan tantangan bersama tim Anda!",
    isWildcardPending: false,
  };
}

function mapTeamsToPlayers(teams = []) {
  return teams.map((team, index) => ({
    id: team.id,
    name: team.name,
    position: team.position ?? 0,
    color: TEAM_COLORS[index % TEAM_COLORS.length],
    captain_id: team.captain_id,
  }));
}

function BoardGame() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const initialState = location.state || {};
  const [session, setSession] = createSignal(initialState.session || null);
  const [players, setPlayers] = createSignal(mapTeamsToPlayers(initialState.teams || []));
  const [activeCard, setActiveCard] = createSignal(mapActiveCard(initialState.active_turn));
  const [currentPlayer, setCurrentPlayer] = createSignal(0);
  const [number, setNumber] = createSignal(initialState.active_turn?.dice_value ?? null);
  const [isRolling, setIsRolling] = createSignal(false);
  const [isChoosingWildcard, setIsChoosingWildcard] = createSignal(false);
  const [error, setError] = createSignal("");

  const [boxes] = createSignal(
    Array.from({ length: 35 }, (_, i) => {
      const row = Math.floor(i / 7);
      const col = i % 7;
      const visualRow = 4 - row;

      const id =
        visualRow % 2 === 0
          ? visualRow * 7 + col + 1
          : visualRow * 7 + (7 - col);

      return { id };
    })
  );

  const getSessionId = () =>
    searchParams.session ||
    initialState.session?.id ||
    sessionStorage.getItem("icebreaker_player_session_id");

  const getParticipantId = () =>
    initialState.participant?.id ||
    sessionStorage.getItem("icebreaker_participant_id") ||
    undefined;

  const isMyTurn = () => {
    const currentTeam = players()[currentPlayer()];
    if (!currentTeam) return false;
    const pid = getParticipantId();
    if (!pid || !currentTeam.captain_id) return true;
    return currentTeam.captain_id === pid;
  };

  const applyGameData = (data) => {
    const mappedPlayers = mapTeamsToPlayers(data.teams || []);
    setSession(data.session || null);
    setPlayers(mappedPlayers);

    const currentIdx = mappedPlayers.findIndex(
      (p) => p.id === data.session?.current_team_id
    );
    setCurrentPlayer(currentIdx >= 0 ? currentIdx : 0);
    setActiveCard(mapActiveCard(data.active_turn));
    setNumber(data.active_turn?.dice_value ?? null);
  };

  const fetchGameState = async () => {
    const sessionId = getSessionId();
    if (!sessionId) {
      setError("Sesi permainan tidak ditemukan.");
      return;
    }

    try {
      const response = await fetch(`${API_URL}/api/games/${sessionId}`);
      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Gagal memuat state permainan.");
        return;
      }

      applyGameData(data);
      setError("");
    } catch (err) {
      setError("Tidak dapat terhubung ke server.");
    }
  };

  const generateNumber = async () => {
    if (activeCard() || number() !== null || isRolling()) return;

    const sessionId = getSessionId();
    if (!sessionId) return;

    setIsRolling(true);
    setError("");

    try {
      const response = await fetch(`${API_URL}/api/games/${sessionId}/roll`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ participantId: getParticipantId() }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Gagal melempar dadu.");
        return;
      }

      applyGameData(data);
    } catch (err) {
      setError("Tidak dapat terhubung ke server.");
    } finally {
      setIsRolling(false);
    }
  };

  const chooseWildcard = async (chosenType) => {
    if (isChoosingWildcard()) return;

    const sessionId = getSessionId();
    if (!sessionId) return;

    setIsChoosingWildcard(true);
    setError("");

    try {
      const response = await fetch(`${API_URL}/api/games/${sessionId}/choose-wildcard`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          participantId: getParticipantId(),
          chosenType,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Gagal memilih tipe challenge wildcard.");
        return;
      }

      applyGameData(data);
    } catch (err) {
      setError("Tidak dapat terhubung ke server.");
    } finally {
      setIsChoosingWildcard(false);
    }
  };

  onMount(() => {
    if (initialState.session) {
      applyGameData(initialState);
    }
    fetchGameState();
    const intervalId = setInterval(fetchGameState, 2000);
    onCleanup(() => clearInterval(intervalId));
  });

  return (
    <div class="mx-auto w-full max-w-6xl py-4">
      <Show when={error()}>
        <p class="mb-3 text-center text-sm font-medium text-red-600">{error()}</p>
      </Show>

      <Show when={session()?.status === "ended"}>
        <div class="mb-4 rounded-xl bg-purple-100 p-4 text-center">
          <p class="font-bold text-purple-800">Permainan telah berakhir!</p>
          <button
            onClick={() => navigate("/")}
            class="mt-2 rounded-lg bg-[#7209B7] px-4 py-2 text-sm font-semibold text-white cursor-pointer"
          >
            Kembali ke Home
          </button>
        </div>
      </Show>

      <GameBoard
        role="player"
        gameState={{
          boxes: boxes(),
          players: players(),
          currentPlayer: currentPlayer(),
          activeCard: activeCard(),
        }}
        canChooseWildcard={isMyTurn()}
        chooseWildcard={chooseWildcard}
        isChoosingWildcard={isChoosingWildcard()}
      >
        {/* Dice Section */}
        <div class="rounded-xl border-2 border-purple-500 p-4 text-center">
          <p class="mb-4 text-lg font-bold">Roll the Dice!</p>

          <div class="mb-4 flex h-20 items-center justify-center rounded-xl bg-purple-100">
            <span class="text-4xl font-bold text-purple-700">
              {number() ?? "?"}
            </span>
          </div>

          <button
            onClick={generateNumber}
            disabled={
              session()?.status !== "active" ||
              !isMyTurn() ||
              isRolling() ||
              number() !== null ||
              activeCard() !== null
            }
            class="w-full rounded-full bg-purple-600 px-5 py-3 font-bold text-white hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
          >
            {isRolling()
              ? "Rolling..."
              : isMyTurn()
              ? "Roll Dice"
              : "Waiting for Turn..."}
          </button>
        </div>
      </GameBoard>
    </div>
  );
}

export default BoardGame;
