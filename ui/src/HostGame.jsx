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

function BoardGameHost() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const initialState = location.state || {};
  const [session, setSession] = createSignal(initialState.session || null);
  const [players, setPlayers] = createSignal(mapTeamsToPlayers(initialState.teams || []));
  const [currentPlayer, setCurrentPlayer] = createSignal(0);
  const [activeCard, setActiveCard] = createSignal(mapActiveCard(initialState.active_turn));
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
    sessionStorage.getItem("icebreaker_session_id");

  const getHostToken = () =>
    initialState.session?.host_token ||
    sessionStorage.getItem("icebreaker_host_token") ||
    undefined;

  const applyGameData = (data) => {
    const mappedPlayers = mapTeamsToPlayers(data.teams || []);
    setSession(data.session || null);
    setPlayers(mappedPlayers);

    const currentIdx = mappedPlayers.findIndex(
      (p) => p.id === data.session?.current_team_id
    );
    setCurrentPlayer(currentIdx >= 0 ? currentIdx : 0);
    setActiveCard(mapActiveCard(data.active_turn));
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

  const closeCard = async () => {
    const sessionId = getSessionId();
    if (!sessionId) return;

    try {
      const response = await fetch(`${API_URL}/api/games/${sessionId}/next-turn`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ hostToken: getHostToken() }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Gagal melanjutkan ke tim berikutnya.");
        return;
      }

      applyGameData(data);
      setError("");
    } catch (err) {
      setError("Tidak dapat terhubung ke server.");
    }
  };

  const endGame = async () => {
    const confirmation = confirm("Are you sure you want to end this game?");
    if (!confirmation) return;

    const sessionId = getSessionId();
    if (sessionId) {
      try {
        await fetch(`${API_URL}/api/games/${sessionId}/end`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ hostToken: getHostToken() }),
        });
      } catch (err) {
        console.error("Failed to end game:", err);
      }
    }

    navigate("/");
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

      <GameBoard
        role="host"
        gameState={{
          boxes: boxes(),
          players: players(),
          currentPlayer: currentPlayer(),
          activeCard: activeCard(),
        }}
        closeCard={closeCard}
        endGame={endGame}
      >
        <Show when={session()}>
          <div class="rounded-xl border-2 border-purple-500 p-4 text-sm text-gray-700 space-y-1">
            <p>
              <span class="font-semibold">Room Code:</span>{" "}
              <span class="font-bold tracking-widest text-[#7209B7]">
                {session().join_code}
              </span>
            </p>
            <p>
              <span class="font-semibold">Round:</span> {session().current_round}
            </p>
          </div>
        </Show>
      </GameBoard>
    </div>
  );
}

export default BoardGameHost;
