import joinIcon from "./assets/join.svg";
import makeIcon from "./assets/edit.svg";
import { A } from "@solidjs/router";

export const Header = () => {
  return (
    <>
      <div class="bg-[#7209B7] w-screen flex items-center gap-12 p-4">
        <A href="/" class="text-[#C6E4F9] font-mono font-extrabold text-2xl">IceBreaker</A>
          <ul class="flex gap-8">
            <li>
              <A href="/room-code" class="flex gap-2 items-center">
                <img
                  src={joinIcon}
                  class="w-4 h-4 object-contain"
                />
                <p class="text-white">Join</p>
              </A>
            </li>

            <li>
              <A href="/create-game" class="flex gap-2 items-center">
                <img
                  src={makeIcon}
                  class="w-4 h-4 object-contain"
                />
                <p class="text-white">Make</p>
              </A>
            </li>
          </ul>

      </div>
    </>
  )
}
