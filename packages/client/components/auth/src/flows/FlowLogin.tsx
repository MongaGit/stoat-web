import {
  Match,
  Show,
  Switch,
  createResource,
  createSignal,
  onMount,
} from "solid-js";

import { Trans } from "@lingui/solid/macro";

import { useClientLifecycle } from "@revolt/client";
import { State, TransitionType } from "@revolt/client/Controller";
import { fetchOidcInfo, startOidcLogin } from "@revolt/client/oidc";
import { useError } from "@revolt/i18n";
import { useInstance } from "@revolt/instance";
import { useModals } from "@revolt/modal";
import { A, Navigate, useLocation, useNavigate } from "@revolt/routing";
import { useState } from "@revolt/state";
import { Button, Column, Row, Symbol, Text } from "@revolt/ui";

import { FlowTitle } from "./Flow";
import { Fields, Form } from "./Form";

/**
 * Google "G" logo, in its official colours
 */
function GoogleLogo() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

/**
 * Flow for logging into an account
 */
export default function FlowLogin() {
  const state = useState();
  const modals = useModals();
  const error = useError();
  const instance = useInstance();
  const location = useLocation();
  const navigate = useNavigate();
  const {
    lifecycle,
    isLoggedIn,
    isError,
    login,
    loginWithOidcTicket,
    selectUsername,
    logout,
  } = useClientLifecycle();

  const [oidc] = createResource(() => fetchOidcInfo(instance.apiUrl));
  const [oidcError, setOidcError] = createSignal<string>();

  // volta do login central: `?oidc_ticket=` ou `?oidc_error=`
  onMount(async () => {
    const params = new URLSearchParams(location.search);
    const ticket = params.get("oidc_ticket");
    const erro = params.get("oidc_error");
    if (!ticket && !erro) return;

    // tira o ticket da barra de endereço e do histórico
    navigate(location.pathname, { replace: true });

    if (erro) {
      setOidcError(erro);
    } else if (ticket) {
      try {
        await loginWithOidcTicket(ticket);
      } catch {
        setOidcError("expired");
      }
    }
  });

  /**
   * Explain why the central login was refused
   */
  const oidcErrorText = () => {
    switch (oidcError()) {
      case "forbidden":
        return (
          <Trans>
            Your account doesn't have access to Stoat yet. Ask an admin to add
            you.
          </Trans>
        );
      case "email_in_use":
        return <Trans>This email is already linked to another login.</Trans>;
      case "no_email":
      case "email_unverified":
        return <Trans>Your login provider didn't confirm your email.</Trans>;
      case "disabled":
        return <Trans>This account is disabled.</Trans>;
      case "expired":
        return <Trans>The login took too long. Please try again.</Trans>;
      default:
        return <Trans>Couldn't log you in. Please try again.</Trans>;
    }
  };

  /**
   * Log into account
   * @param data Form Data
   */
  async function performLogin(data: FormData) {
    const email = data.get("email") as string;
    const password = data.get("password") as string;

    if (!email || !password) return false;
    return login({ email, password }, modals);
  }

  /**
   * Select a new username
   * @param data Form Data
   */
  async function select(data: FormData) {
    const username = data.get("username") as string;
    await selectUsername(username);
  }

  const invalSession = () =>
    (lifecycle.permanentError as { type: string })?.type === "InvalidSession";

  return (
    <>
      <Switch
        fallback={
          <>
            <FlowTitle
              subtitle={
                <Trans>Log in to pick up right where you left off.</Trans>
              }
            >
              <Trans>Welcome back</Trans>
            </FlowTitle>
            <Show when={oidcError()}>
              <Text class="label" size="large">
                {oidcErrorText()}
              </Text>
            </Show>
            <Show when={oidc() && !oidc()!.only}>
              <Form onSubmit={performLogin}>
                <Fields fields={["email", "password"]} />
                <Column gap="sm" align class="auth-help-links">
                  <A href="/login/reset">
                    <Button variant="text">
                      <Trans>Forgot password?</Trans>
                    </Button>
                  </A>
                  <A href="/login/resend">
                    <Button variant="text">
                      <Trans>Resend verification</Trans>
                    </Button>
                  </A>
                </Column>
                <Button type="submit" size="md">
                  <Trans>Log in</Trans>
                </Button>
              </Form>
            </Show>
            <Show when={oidc()?.enabled}>
              <Column gap="md" align class="auth-sso">
                <Show when={!oidc()!.only}>
                  <div class="auth-sso-divider">
                    <Trans>or</Trans>
                  </div>
                </Show>
                <div class="auth-sso-google">
                  <Button
                    variant="outlined"
                    size="md"
                    onPress={() => startOidcLogin(instance.apiUrl)}
                  >
                    <GoogleLogo />
                    <Trans>Continue with Google</Trans>
                  </Button>
                </div>
                <div class="auth-sso-other">
                  <Button
                    variant="text"
                    onPress={() => startOidcLogin(instance.apiUrl, "keycloak")}
                  >
                    <Trans>Other login options</Trans>
                  </Button>
                </div>
              </Column>
            </Show>
          </>
        }
      >
        <Match when={isLoggedIn()}>
          <Navigate href={state.auth.popNextPath()} />
        </Match>
        <Match when={isError()}>
          <FlowTitle subtitle={error(lifecycle.permanentError)}>
            <Show
              when={invalSession()}
              fallback={<Trans>Something went wrong</Trans>}
            >
              <Trans>You've been logged out</Trans>
            </Show>
          </FlowTitle>

          <Show
            when={!invalSession()}
            fallback={
              <Button variant="filled" onPress={logout}>
                <Trans>Log in</Trans>
              </Button>
            }
          >
            <Button
              variant="filled"
              onPress={() =>
                lifecycle.transition({ type: TransitionType.Dismiss })
              }
            >
              <Trans>Try again</Trans>
            </Button>
            <Button variant="text" onPress={logout}>
              <Trans>Delete session</Trans>
            </Button>
          </Show>
        </Match>
        <Match when={lifecycle.state() === State.LoggingIn}>
          {/* the shared bubble shows the loading state */}
          <FlowTitle>
            <Trans>Logging you in…</Trans>
          </FlowTitle>
        </Match>
        <Match when={lifecycle.state() === State.Onboarding}>
          <FlowTitle>
            <Trans>Choose a username</Trans>
          </FlowTitle>

          <Text>
            <Trans>
              Pick a username that you want people to be able to find you by.
              This can be changed later in your user settings.
            </Trans>
          </Text>

          <Form onSubmit={select}>
            <Fields fields={["username"]} />
            <Row align justify>
              <Button
                variant="text"
                onPress={() =>
                  lifecycle.transition({
                    type: TransitionType.Cancel,
                  })
                }
              >
                <Symbol size={18}>arrow_back</Symbol> <Trans>Cancel</Trans>
              </Button>
              <Button type="submit" size="md">
                <Trans>Confirm</Trans>
              </Button>
            </Row>
          </Form>
        </Match>
      </Switch>
    </>
  );
}
