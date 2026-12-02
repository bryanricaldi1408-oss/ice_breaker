
import { createSignal, For, Show } from "solid-js";
import { useNavigate } from "@solidjs/router";
import moveIcon from "./assets/move.svg";
import talkIcon from "./assets/talk.svg";
import createIcon from "./assets/create.svg";
import wildcardIcon from "./assets/wildcard.svg";
import GameBoard from "./GameBoard";

function BoardGameHost() {
  // card challenge sementara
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

  // players sementara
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

  const navigate = useNavigate();

  const [currentPlayer, setCurrentPlayer] = createSignal(0);
  const [number, setNumber] = createSignal(null);
  const [activeCard, setActiveCard] = createSignal(null);

  // Generate board boxes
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

  // Tutup kartu pop up challenge
  const closeCard = () => {
    setActiveCard(null);
    setNumber(null);
    setCurrentPlayer((prev) => (prev + 1) % players().length);
  };

  // End game
  const endGame = () => {
    const confirmation = confirm(
      "Are you sure you want to end this game?"
    );

    if (confirmation) {
      navigate("/");
    }
  };

  return (
      <GameBoard
        role="host"
        gameState={{
          boxes: boxes(),
          players: players(),
          currentPlayer: currentPlayer(),
          activeCard: activeCard()
        }}
        closeCard={closeCard}
        endGame={endGame}
      />
  );
}
export default BoardGameHost;
