
import { createSignal } from "solid-js";
import moveIcon from "./assets/move.svg";
import talkIcon from "./assets/talk.svg";
import createIcon from "./assets/create.svg";
import wildcardIcon from "./assets/wildcard.svg";
import GameBoard from "./GameBoard";

function BoardGame() {
  // Card challenge sementara
  const cards = [
    {
      id: 1,
      category: "MOVE",
      icon: moveIcon,
      title: "Dance Challenge",
      prompt: "Do your funniest dance for 10 seconds!"
    },
    {
      id: 2,
      category: "TALK",
      icon: talkIcon,
      title: "Fun Fact Challenge",
      prompt: "Share one interesting fact about yourself."
    },
    {
      id: 3,
      category: "CREATE",
      icon: createIcon,
      title: "Imaginary Animal Challenge",
      prompt: "Draw an imaginary animal with your team."
    },
    {
      id: 5,
      category: "TALK",
      icon: talkIcon,
      title: "Bucket List Challenge",
      prompt: "What is one thing on your bucket list?"
    }
  ];

  // Players sementara
  const [players, setPlayers] = createSignal([
    {
      id: 1,
      name: "Team Alpha",
      position: 0,
      color: "bg-red-500",
    },
    {
      id: 2,
      name: "Team Beta",
      position: 0,
      color: "bg-blue-500",
    },
    {
      id: 3,
      name: "Team Gamma",
      position: 0,
      color: "bg-green-500",
    },
  ]);

  const [activeCard, setActiveCard] = createSignal(null);
  const [currentPlayer, setCurrentPlayer] = createSignal(0);
  const [number, setNumber] = createSignal(null);

  // Generate random challenge
  const drawRandomCard = () => {
    const randomIndex = Math.floor(Math.random() * cards.length);
    setActiveCard(cards[randomIndex]);
  };

  // Roll dice and move player
  const generateNumber = () => {
    if (activeCard() || number() !== null) return;

    const dice = Math.floor(Math.random() * 6) + 1;
    setNumber(dice);

    const player = players()[currentPlayer()];
    const newPosition = Math.min(player.position + dice, 35);

    setPlayers((prev) =>
      prev.map((p, index) =>
        index === currentPlayer()
          ? { ...p, position: newPosition }
          : p
      )
    );

    drawRandomCard();
  };

  // Board state
  const [boxes, setBoxes] = createSignal(
    Array.from({ length: 35 }, (_, i) => {
      const row = Math.floor(i / 7);
      const col = i % 7;
      const visualRow = 4 - row;

      const id =
        visualRow % 2 === 0
          ? visualRow * 7 + col + 1
          : visualRow * 7 + (7 - col);

      return {
        id,
        active: false,
      };
    })
  );

  return (
    <div class="mx-auto w-full max-w-6xl">

      <GameBoard
        role="player"
        gameState={{
          boxes: boxes(),
          players: players(),
          currentPlayer: currentPlayer(),
          activeCard: activeCard()
        }}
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
            disabled={number() !== null || activeCard() !== null}
            class="w-full rounded-full bg-purple-600 px-5 py-3 font-bold text-white hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Roll Dice
          </button>
        </div>

      </GameBoard>

    </div>
  );
}

export default BoardGame;
