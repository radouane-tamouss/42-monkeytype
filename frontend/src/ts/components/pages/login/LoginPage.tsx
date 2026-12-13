import { JSXElement } from "solid-js";

import { startFtLogin } from "../../../auth/ft-login";
import { Button } from "../../common/Button";
import { FtMark } from "../../common/FtMark";

export function LoginPage(): JSXElement {
  return (
    <div class="grid h-full place-content-center justify-items-center">
      <div class="grid w-96 max-w-full justify-items-center gap-4 rounded-xl bg-sub-alt p-8 text-center">
        <FtMark class="h-16 text-main" />
        <div class="text-2xl text-text">42 students only</div>
        <div class="text-sub">
          Sign in with your 42 Intra account to start typing, save results, and
          join the leaderboards.
        </div>
        <Button
          text="sign in with 42"
          fa={{ icon: "fa-sign-in-alt" }}
          active={true}
          class="w-full p-3"
          onClick={() => startFtLogin()}
        />
        <Button
          variant="text"
          to="/play"
          text="or play free typing games, no account needed"
          fa={{ icon: "fa-gamepad" }}
        />
      </div>
    </div>
  );
}
