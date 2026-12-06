import {
  showDeleteAccountModal,
  showResetAccountModal,
  showRevokeAllTokensModal,
} from "../../modals/account-settings/ReauthConfirmModals";
import { Section } from "./utils";

export function DangerZoneTab() {
  return (
    <>
      <RevokeAllTokens />
      <ResetAccount />
      <DeleteAccount />
    </>
  );
}

function RevokeAllTokens() {
  return (
    <Section
      title="revoke all tokens"
      fa={{ icon: "fa-user-slash" }}
      description=<>
        Revokes all tokens connected to your account. Do this if you think
        someone else has access to your account.
        <br />
        <span class="text-error">This will log you out of all devices.</span>
      </>
      button={{
        text: "revoke all tokens",
        class:
          "[--themable-button-bg:var(--error-color)] [--themable-button-text:var(--bg-color)]",
        onClick: () => showRevokeAllTokensModal(),
      }}
    />
  );
}

function ResetAccount() {
  return (
    <Section
      title="reset account"
      fa={{ icon: "fa-redo-alt" }}
      description=<>
        Completely resets your account to a blank state.
        <br />
        <span class="text-error">You can&apos;t undo this action!</span>
      </>
      button={{
        text: "reset account",
        class:
          "[--themable-button-bg:var(--error-color)] [--themable-button-text:var(--bg-color)]",
        onClick: () => showResetAccountModal(),
      }}
    />
  );
}

function DeleteAccount() {
  return (
    <Section
      title="delete account"
      fa={{ icon: "fa-trash" }}
      description=<>
        Deletes your account and all data connected to it.
        <br />
        <span class="text-error">You can&apos;t undo this action!</span>
      </>
      button={{
        text: "delete account",
        class:
          "[--themable-button-bg:var(--error-color)] [--themable-button-text:var(--bg-color)]",
        onClick: () => showDeleteAccountModal(),
      }}
    />
  );
}
