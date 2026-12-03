
import { For, Show } from "solid-js";
import moveIcon from "./assets/move.svg";
import talkIcon from "./assets/talk.svg";
import createIcon from "./assets/create.svg";

const WILDCARD_OPTIONS = [
  { type: "move", label: "Move", icon: moveIcon },
  { type: "talk", label: "Talk", icon: talkIcon },
  { type: "create", label: "Create", icon: createIcon },
];

function GameBoard(props) {
  const game = () => props.gameState;
  const isHost = () => props.role === "host";
  const currentTeamName = () =>
    game().players[game().currentPlayer]?.name || "the current team";

  return (
    <div class="mx-auto w-full max-w-6xl rounded-xl p-5 shadow-xl">

      {/* Header */}
      <div class="mb-6 flex items-center justify-between">
        <h1 class="text-2xl font-bold">Game Board</h1>

        <Show when={isHost()}>
          <button
            onClick={props.endGame}
            class="rounded-full bg-pink-500 px-5 py-2 text-xs font-bold text-white hover:bg-pink-600"
          >
            End Game
          </button>
        </Show>
      </div>

      {/* Main Layout */}
      <div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_260px]">

        {/* Left Panel: Game Board */}
        <div class="relative">
          <div class="grid aspect-[7/5] w-full grid-cols-7 grid-rows-5 gap-0 overflow-hidden border-2 border-slate-700">

            <For each={game().boxes}>
              {(box) => (
                <div
                  class={`flex flex-col items-center justify-center border font-bold
                    ${box.id % 2 === 0 ? "bg-[#7209B7]" : "bg-[#C6E4F9]"}`}
                >
                  <span>{box.id}</span>

                  <div class="flex flex-wrap justify-center gap-1">
                    <For each={game().players.filter(
                      (player) => player.position === box.id
                    )}>
                      {(player) => (
                        <div
                          class={`h-4 w-4 rounded-full border ${player.color}`}
                          title={player.name}
                        />
                      )}
                    </For>
                  </div>
                </div>
              )}
            </For>

          </div>

          {/* Challenge Modal for Host */}
          <Show when={game().activeCard && isHost()}>
            <div class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">

              <div class="w-full max-w-md rounded-2xl border-4 border-purple-500 bg-white p-6 shadow-2xl">

                <div class="mb-4 flex justify-center">
                  <span class="rounded-full bg-purple-100 px-3 py-1 text-sm font-bold text-purple-700">
                    {game().activeCard.category}
                  </span>
                </div>

                <div class="mb-2 flex justify-center">
                  <img
                    src={game().activeCard.icon}
                    class="mb-4 h-24 w-24 object-contain"
                  />
                </div>

                <h2 class="mb-4 text-center text-2xl font-bold text-gray-900">
                  {game().activeCard.title}
                </h2>

                <Show
                  when={!game().activeCard.isWildcardPending}
                  fallback={
                    <p class="mb-2 text-center text-base font-semibold text-purple-600">
                      Waiting for {currentTeamName()} to choose Move, Talk, or Create...
                    </p>
                  }
                >
                  <p class="mb-6 text-center text-lg text-gray-700">
                    {game().activeCard.prompt}
                  </p>

                  <button
                    onClick={props.closeCard}
                    class="w-full rounded-lg bg-purple-600 px-4 py-3 font-bold text-white hover:bg-purple-700 cursor-pointer"
                  >
                    Close and move on to the next team
                  </button>
                </Show>

              </div>
            </div>
          </Show>

          {/* Challenge Modal for Player */}
          <Show when={game().activeCard && !isHost()}>
            <div class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">

              <div class="w-full max-w-md rounded-2xl border-4 border-purple-500 bg-white p-6">

                <div class="mb-4 flex justify-center">
                  <span class="rounded-full bg-purple-100 px-3 py-1 text-sm font-bold text-purple-700">
                    {game().activeCard.category}
                  </span>
                </div>

                <div class="mb-2 flex justify-center">
                  <img
                    src={game().activeCard.icon}
                    class="mb-4 h-24 w-24 object-contain"
                  />
                </div>

                <h2 class="mb-4 text-center text-2xl font-bold">
                  {game().activeCard.title}
                </h2>

                <Show
                  when={game().activeCard.isWildcardPending}
                  fallback={
                    <>
                      <div class="text-lg text-gray-700">
                        <p>Your challenge:</p>
                        <p>{game().activeCard.prompt}</p>
                      </div>

                      <p class="mt-6 text-center text-sm font-semibold text-purple-600">
                        Waiting for host to continue...
                      </p>
                    </>
                  }
                >
                  <Show
                    when={props.canChooseWildcard}
                    fallback={
                      <p class="mt-4 text-center text-base font-semibold text-purple-600">
                        Waiting for {currentTeamName()} to choose Move, Talk, or Create...
                      </p>
                    }
                  >
                    <p class="mb-4 text-center text-base text-gray-700">
                      Choose your challenge category:
                    </p>
                    <div class="grid grid-cols-3 gap-3">
                      <For each={WILDCARD_OPTIONS}>
                        {(option) => (
                          <button
                            type="button"
                            disabled={props.isChoosingWildcard}
                            onClick={() => props.chooseWildcard?.(option.type)}
                            class="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-purple-500 bg-purple-50 p-3 font-bold text-purple-800 hover:bg-purple-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer transition"
                          >
                            <img
                              src={option.icon}
                              class="h-10 w-10 object-contain"
                              alt={option.label}
                            />
                            <span class="text-sm">{option.label}</span>
                          </button>
                        )}
                      </For>
                    </div>
                  </Show>
                </Show>

              </div>
            </div>
          </Show>

        </div>

        {/* Right Panel */}
        <div class="space-y-5">

          {/* Current Player */}
          <div class="rounded-xl border-2 border-purple-500 p-4">
            <p class="mb-2 text-sm font-semibold text-gray-500">
              CURRENT TURN
            </p>

            <div class="flex items-center gap-3">
              <div
                class={`h-5 w-5 rounded-full ${game().players[game().currentPlayer]?.color}`}
              />

              <p class="text-xl font-bold">
                {game().players[game().currentPlayer]?.name}
              </p>
            </div>
          </div>

          {/* Current Players */}
          <div class="rounded-xl border-2 border-purple-500 p-4">
            <p class="mb-3 text-lg font-bold">Current Players:</p>

            <div class="space-y-3">
              <For each={game().players}>
                {(player) => (
                  <div class="flex items-center justify-between">
                    <div class="flex items-center gap-2">
                      <div class={`h-4 w-4 rounded-full ${player.color}`} />
                      <p class="text-sm font-medium">{player.name}</p>
                    </div>
                  </div>
                )}
              </For>
            </div>
          </div>

             {props.children}

        </div>
      </div>
    </div>
  );
}

export default GameBoard;
