import {
  For,
  JSX,
  Match,
  Show,
  Switch,
  createMemo,
  createSignal,
} from "solid-js";

import { Trans, useLingui } from "@lingui/solid/macro";
import type { User } from "@stoat/lib";
import { cva } from "styled-system/css";
import { styled } from "styled-system/jsx";

import { UserContextMenu } from "@revolt/app";
import { useClient } from "@revolt/client";
import { useModals } from "@revolt/modal";
import { useNavigate } from "@revolt/routing";
import { Avatar, Header, UserStatus, main } from "@revolt/ui";
import { Symbol } from "@revolt/ui/components/utils/Symbol";

import { HeaderIcon } from "./common/CommonHeader";

/** Tabs of the friends page */
type Page = "online" | "all" | "pending" | "blocked";

/**
 * Friends page: tabs in the header, a search box and one row per person with
 * the actions that make sense for that relationship right on the row.
 */
export function Friends() {
  const { t } = useLingui();
  const client = useClient();
  const { openModal } = useModals();

  const [page, setPage] = createSignal<Page>("online");
  const [search, setSearch] = createSignal("");

  /**
   * Every relationship, sorted by display name
   */
  const lists = createMemo(() => {
    const byName = (a: User, b: User) =>
      a.displayName.localeCompare(b.displayName);
    const list = client()!.users.toList();
    const of = (relationship: User["relationship"]) =>
      list.filter((user) => user.relationship === relationship).sort(byName);

    const friends = of("Friend");
    return {
      friends,
      online: friends.filter((user) => user.online),
      incoming: of("Incoming"),
      outgoing: of("Outgoing"),
      blocked: of("Blocked"),
    };
  });

  /**
   * Apply the search box to a list
   */
  const filtered = (users: User[]) => {
    const query = search().trim().toLowerCase();
    if (!query) return users;
    return users.filter(
      (user) =>
        user.displayName.toLowerCase().includes(query) ||
        user.username.toLowerCase().includes(query),
    );
  };

  const pending = () => lists().incoming.length;

  const addFriend = () => openModal({ type: "add_friend", client: client() });

  /**
   * One header tab
   */
  const Tab = (props: { value: Page; children: JSX.Element }) => (
    <TabButton
      type="button"
      role="tab"
      aria-selected={page() === props.value}
      data-active={page() === props.value}
      onClick={() => setPage(props.value)}
    >
      {props.children}
    </TabButton>
  );

  return (
    <Base>
      <Header placement="primary">
        <HeaderIcon>
          <Symbol>group</Symbol>
        </HeaderIcon>
        <Title>
          <Trans>Friends</Trans>
        </Title>
        <Divider />
        <Tabs role="tablist">
          <Tab value="online">
            <Trans>Online</Trans>
          </Tab>
          <Tab value="all">
            <Trans>All</Trans>
          </Tab>
          <Tab value="pending">
            <Trans>Pending</Trans>
            <Show when={pending()}>
              <Count>{pending() > 99 ? "99+" : pending()}</Count>
            </Show>
          </Tab>
          <Tab value="blocked">
            <Trans>Blocked</Trans>
          </Tab>
        </Tabs>
        <AddButton type="button" onClick={addFriend}>
          <Symbol size={18}>person_add</Symbol>
          <span>
            <Trans>Add Friend</Trans>
          </span>
        </AddButton>
      </Header>

      <main class={main()}>
        <div class={body()} use:scrollable>
          <Inner>
            <SearchBox>
              <Symbol size={20}>search</Symbol>
              <input
                type="search"
                placeholder={t`Search`}
                value={search()}
                onInput={(e) => setSearch(e.currentTarget.value)}
              />
            </SearchBox>

            <Switch>
              <Match when={page() === "online"}>
                <Section
                  title={t`Online`}
                  users={filtered(lists().online)}
                  empty={
                    <Empty
                      icon="waving_hand"
                      title={t`Nobody's around right now`}
                      text={t`Friends who are online will show up here.`}
                    />
                  }
                />
              </Match>
              <Match when={page() === "all"}>
                <Section
                  title={t`All friends`}
                  users={filtered(lists().friends)}
                  empty={
                    <Empty
                      icon="diversity_3"
                      title={t`No friends yet`}
                      text={t`Add someone by their username to get started.`}
                      action={addFriend}
                    />
                  }
                />
              </Match>
              <Match when={page() === "pending"}>
                <Show
                  when={
                    filtered(lists().incoming).length ||
                    filtered(lists().outgoing).length
                  }
                  fallback={
                    <Empty
                      icon="mark_email_read"
                      title={t`No pending requests`}
                      text={t`Friend requests you send or receive show up here.`}
                    />
                  }
                >
                  <Section
                    title={t`Received`}
                    users={filtered(lists().incoming)}
                  />
                  <Section title={t`Sent`} users={filtered(lists().outgoing)} />
                </Show>
              </Match>
              <Match when={page() === "blocked"}>
                <Section
                  title={t`Blocked`}
                  users={filtered(lists().blocked)}
                  empty={
                    <Empty
                      icon="shield_person"
                      title={t`Nobody blocked`}
                      text={t`People you block won't be able to message you.`}
                    />
                  }
                />
              </Match>
            </Switch>
          </Inner>
        </div>
      </main>
    </Base>
  );
}

/**
 * Titled list of people, or the empty state if there is nobody
 */
function Section(props: { title: string; users: User[]; empty?: JSX.Element }) {
  return (
    <Show when={props.users.length} fallback={props.empty}>
      <SectionTitle>
        {props.title} — {props.users.length}
      </SectionTitle>
      <div role="list">
        <For each={props.users}>{(user) => <Row user={user} />}</For>
      </div>
    </Show>
  );
}

/**
 * One person, with the actions for their relationship
 */
function Row(props: { user: User }) {
  const { t } = useLingui();
  const { openModal } = useModals();
  const navigate = useNavigate();

  const isFriend = () => props.user.relationship === "Friend";

  const subtitle = () => {
    switch (props.user.relationship) {
      case "Incoming":
        return t`Incoming friend request`;
      case "Outgoing":
        return t`Outgoing friend request`;
      case "Blocked":
        return t`Blocked`;
    }

    return (
      props.user.statusMessage((s) =>
        s === "Online"
          ? t`Online`
          : s === "Busy"
            ? t`Busy`
            : s === "Focus"
              ? t`Focus`
              : s === "Idle"
                ? t`Idle`
                : t`Offline`,
      ) ?? (props.user.online ? t`Online` : t`Offline`)
    );
  };

  const message = () =>
    props.user.openDM().then((channel) => navigate(channel.path));

  /**
   * Row action that doesn't also open the profile
   */
  const act = (fn: () => unknown) => (e: MouseEvent) => {
    e.stopPropagation();
    fn();
  };

  return (
    <div
      class={row()}
      role="listitem"
      tabIndex={0}
      onClick={() => openModal({ type: "user_profile", user: props.user })}
      use:floating={{
        contextMenu: () => <UserContextMenu user={props.user} />,
      }}
    >
      <Avatar
        size={40}
        src={props.user.animatedAvatarURL}
        holepunch={isFriend() ? "bottom-right" : "none"}
        overlay={
          <Show when={isFriend()}>
            <UserStatus.Graphic status={props.user.presence} />
          </Show>
        }
      />
      <Info>
        <Name>
          <span class="display">{props.user.displayName}</span>
          <span class="tag">
            {props.user.username}#{props.user.discriminator}
          </span>
        </Name>
        <Subtitle>{subtitle()}</Subtitle>
      </Info>
      <Actions>
        <Switch>
          <Match when={isFriend()}>
            <Action
              type="button"
              aria-label={t`Message`}
              title={t`Message`}
              onClick={act(message)}
            >
              <Symbol size={20}>chat_bubble</Symbol>
            </Action>
            <Action
              type="button"
              aria-label={t`Remove Friend`}
              title={t`Remove Friend`}
              data-danger
              onClick={act(() => props.user.removeFriend())}
            >
              <Symbol size={20}>person_remove</Symbol>
            </Action>
          </Match>
          <Match when={props.user.relationship === "Incoming"}>
            <Action
              type="button"
              aria-label={t`Accept`}
              title={t`Accept`}
              data-good
              onClick={act(() => props.user.addFriend())}
            >
              <Symbol size={20}>check</Symbol>
            </Action>
            <Action
              type="button"
              aria-label={t`Ignore`}
              title={t`Ignore`}
              data-danger
              onClick={act(() => props.user.removeFriend())}
            >
              <Symbol size={20}>close</Symbol>
            </Action>
          </Match>
          <Match when={props.user.relationship === "Outgoing"}>
            <Action
              type="button"
              aria-label={t`Cancel`}
              title={t`Cancel`}
              data-danger
              onClick={act(() => props.user.removeFriend())}
            >
              <Symbol size={20}>close</Symbol>
            </Action>
          </Match>
          <Match when={props.user.relationship === "Blocked"}>
            <Action
              type="button"
              aria-label={t`Unblock`}
              title={t`Unblock`}
              onClick={act(() => props.user.unblockUser())}
            >
              <Symbol size={20}>lock_open</Symbol>
            </Action>
          </Match>
        </Switch>
      </Actions>
    </div>
  );
}

/**
 * Empty state with a big icon
 */
function Empty(props: {
  icon: string;
  title: string;
  text: string;
  action?: () => void;
}) {
  return (
    <EmptyBase>
      <div class="icon">
        <Symbol size={40}>{props.icon}</Symbol>
      </div>
      <strong>{props.title}</strong>
      <span>{props.text}</span>
      <Show when={props.action}>
        <AddButton type="button" onClick={() => props.action!()}>
          <Symbol size={18}>person_add</Symbol>
          <span>
            <Trans>Add Friend</Trans>
          </span>
        </AddButton>
      </Show>
    </EmptyBase>
  );
}

const Base = styled("div", {
  base: {
    width: "100%",
    minWidth: 0,
    display: "flex",
    flexDirection: "column",
  },
});

const Title = styled("span", {
  base: {
    fontWeight: 600,
    flexShrink: 0,
  },
});

const Divider = styled("div", {
  base: {
    width: "1px",
    height: "24px",
    flexShrink: 0,
    background: "var(--md-sys-color-outline-variant)",
    _phone: { display: "none" },
  },
});

const Tabs = styled("div", {
  base: {
    display: "flex",
    gap: "4px",
    minWidth: 0,
    overflowX: "auto",
    scrollbarWidth: "none",
  },
});

const TabButton = styled("button", {
  base: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    flexShrink: 0,
    height: "32px",
    paddingInline: "12px",
    border: "none",
    borderRadius: "var(--borderRadius-md)",
    background: "transparent",
    color: "var(--md-sys-color-on-surface-variant)",
    font: "inherit",
    fontWeight: 500,
    cursor: "pointer",
    transition: "var(--transitions-fast) all",

    _hover: {
      background: "var(--md-sys-color-surface-container-high)",
      color: "var(--md-sys-color-on-surface)",
    },

    "&[data-active=true]": {
      background: "var(--md-sys-color-secondary-container)",
      color: "var(--md-sys-color-on-secondary-container)",
    },
  },
});

const Count = styled("span", {
  base: {
    minWidth: "18px",
    height: "18px",
    paddingInline: "5px",
    borderRadius: "999px",
    display: "grid",
    placeItems: "center",
    fontSize: "11px",
    fontWeight: 700,
    background: "var(--md-sys-color-error)",
    color: "var(--md-sys-color-on-error)",
  },
});

const AddButton = styled("button", {
  base: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    flexShrink: 0,
    marginInlineStart: "auto",
    height: "32px",
    paddingInline: "14px",
    border: "none",
    borderRadius: "999px",
    background: "var(--md-sys-color-primary)",
    color: "var(--md-sys-color-on-primary)",
    font: "inherit",
    fontWeight: 600,
    cursor: "pointer",
    transition: "var(--transitions-fast) filter",

    _hover: { filter: "brightness(1.1)" },

    _phone: {
      "& span": { display: "none" },
      paddingInline: "8px",
    },
  },
});

const body = cva({
  base: {
    height: "100%",
    minHeight: 0,
  },
});

const Inner = styled("div", {
  base: {
    maxWidth: "860px",
    marginInline: "auto",
    paddingBlock: "var(--gap-lg)",
    paddingInline: "var(--gap-xl, 24px)",
    _phone: { paddingInline: "var(--gap-md)" },
  },
});

const SearchBox = styled("label", {
  base: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    height: "40px",
    paddingInline: "12px",
    marginBottom: "var(--gap-lg)",
    borderRadius: "var(--borderRadius-md)",
    background: "var(--md-sys-color-surface-container-high)",
    color: "var(--md-sys-color-on-surface-variant)",

    "& input": {
      flex: 1,
      minWidth: 0,
      border: "none",
      outline: "none",
      background: "transparent",
      color: "var(--md-sys-color-on-surface)",
      font: "inherit",
      fontSize: "0.95rem",
    },

    "&:focus-within": {
      outline: "2px solid var(--md-sys-color-primary)",
    },
  },
});

const SectionTitle = styled("div", {
  base: {
    marginBlock: "var(--gap-md) 6px",
    paddingInline: "10px",
    fontSize: "12px",
    fontWeight: 600,
    letterSpacing: "0.04em",
    textTransform: "uppercase",
    color: "var(--md-sys-color-on-surface-variant)",
  },
});

const row = cva({
  base: {
    position: "relative",
    display: "flex",
    alignItems: "center",
    gap: "12px",
    height: "62px",
    paddingInline: "10px",
    borderRadius: "var(--borderRadius-lg)",
    cursor: "pointer",
    transition: "var(--transitions-fast) background",

    // separador entre linhas, some ao passar o mouse
    "&::before": {
      content: '""',
      position: "absolute",
      top: 0,
      insetInline: "10px",
      height: "1px",
      background: "var(--md-sys-color-outline-variant)",
      opacity: 0.6,
    },
    "&:first-child::before, &:hover::before, &:hover + div::before": {
      opacity: 0,
    },

    "&:hover, &:focus-visible": {
      background: "var(--md-sys-color-surface-container-high)",
      outline: "none",
    },
    "&:hover .tag, &:focus-visible .tag": { opacity: 1 },
  },
});

const Info = styled("div", {
  base: {
    flex: 1,
    minWidth: 0,
    display: "flex",
    flexDirection: "column",
    gap: "2px",
  },
});

const Name = styled("div", {
  base: {
    display: "flex",
    alignItems: "baseline",
    gap: "6px",
    minWidth: 0,
    whiteSpace: "nowrap",

    "& .display": {
      fontWeight: 600,
      color: "var(--md-sys-color-on-surface)",
      overflow: "hidden",
      textOverflow: "ellipsis",
    },

    "& .tag": {
      fontSize: "0.85em",
      color: "var(--md-sys-color-on-surface-variant)",
      opacity: 0,
      transition: "var(--transitions-fast) opacity",
      overflow: "hidden",
      textOverflow: "ellipsis",
    },
  },
});

const Subtitle = styled("div", {
  base: {
    fontSize: "0.85rem",
    color: "var(--md-sys-color-on-surface-variant)",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
});

const Actions = styled("div", {
  base: {
    display: "flex",
    gap: "8px",
    flexShrink: 0,
  },
});

const Action = styled("button", {
  base: {
    width: "36px",
    height: "36px",
    display: "grid",
    placeItems: "center",
    border: "none",
    borderRadius: "999px",
    background: "var(--md-sys-color-surface-container-highest)",
    color: "var(--md-sys-color-on-surface-variant)",
    cursor: "pointer",
    transition: "var(--transitions-fast) all",

    _hover: { color: "var(--md-sys-color-on-surface)" },
    "&[data-good]:hover": { color: "#3ba55d" },
    "&[data-danger]:hover": { color: "var(--md-sys-color-error)" },
  },
});

const EmptyBase = styled("div", {
  base: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "8px",
    paddingBlock: "72px",
    textAlign: "center",
    color: "var(--md-sys-color-on-surface-variant)",

    "& .icon": {
      width: "88px",
      height: "88px",
      marginBottom: "8px",
      display: "grid",
      placeItems: "center",
      borderRadius: "999px",
      background: "var(--md-sys-color-surface-container-high)",
      color: "var(--md-sys-color-primary)",
    },

    "& strong": {
      fontSize: "1.1rem",
      color: "var(--md-sys-color-on-surface)",
    },

    "& span": { maxWidth: "320px" },

    "& button": { marginInlineStart: 0, marginTop: "12px" },
  },
});
