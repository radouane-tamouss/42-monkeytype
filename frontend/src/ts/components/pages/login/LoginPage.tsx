import { JSXElement } from "solid-js";

import { startFtLogin } from "../../../auth/ft-login";
import { Button } from "../../common/Button";
import { H3 } from "../../common/Headers";

export function LoginPage(): JSXElement {
  return (
    <div class="grid h-full place-content-center justify-items-center gap-4">
      <H3 text="42 students only" fa={{ icon: "fa-sign-in-alt" }} class="p-0" />
      <Button
        text="sign in with 42"
        fa={{ icon: "fa-sign-in-alt" }}
        onClick={() => startFtLogin()}
      />
    </div>
  );
}
