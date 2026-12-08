import { useEffect, useState } from "react";
import { BookOpen, Globe2, Sprout, UserCircle2, X } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { apiFetch, refreshAccessTokenSingleFlight } from "./api/client";
import { ME_QUERY_KEY, useMe } from "./api/hooks";
import type { Category, Creation, DailyQuestion } from "./domain/types";
import { FEATURE_FLAGS } from "./theme/tokens";
import { useSessionStore } from "./stores/session";
import { useUiStore } from "./stores/ui";
import { AuthFlow } from "./screens/AuthFlow";
import { OnboardingFlow } from "./screens/OnboardingFlow";
import { HomeScreen } from "./screens/HomeScreen";
import { CaptureScreen } from "./screens/CaptureScreen";
import { ArchiveScreen } from "./screens/ArchiveScreen";
import { ChatScreen } from "./screens/ChatScreen";
import { InviteScreen } from "./screens/InviteScreen";
import { CreateScreen, PlayerScreen } from "./screens/CreateAndPlayerScreens";
import { ProfileSheets } from "./components/sheets/ProfileSheets";
import { CelebrationOverlay } from "./components/ui/CelebrationOverlay";
import { Card, ErrorBanner, GhostButton, PrimaryButton } from "./components/ui";

type MainTab = "home" | "archive" | "browse";
type SubView =
  | { name: "none" }
  | { name: "capture"; dailyQuestion: DailyQuestion | null }
  | { name: "chat" }
  | { name: "invite" }
  | { name: "create" }
  | { name: "player"; creationId: string };

interface InvitePreview {
  code: string;
  tree_name: string;
  role: string;
  invited_by: string;
}

export default function App() {
  const qc = useQueryClient();
  const accessToken = useSessionStore((s) => s.accessToken);
  const bootstrapped = useSessionStore((s) => s.bootstrapped);
  const setBootstrapped = useSessionStore((s) => s.setBootstrapped);

  const toast = useUiStore((s) => s.toast);
  const showToast = useUiStore((s) => s.showToast);
  const clearToast = useUiStore((s) => s.clearToast);

  const [activeTab, setActiveTab] = useState<MainTab>("home");
  const [subView, setSubView] = useState<SubView>({ name: "none" });
  const [archiveCategory, setArchiveCategory] = useState<"All" | Category>("All");
  const [profileOpen, setProfileOpen] = useState(false);

  const [pendingInvite, setPendingInvite] = useState<InvitePreview | null>(null);
  const [acceptingInvite, setAcceptingInvite] = useState(false);
  const [onboardingActive, setOnboardingActive] = useState(false);

  const { data: me, isLoading, isFetching, error, refetch } = useMe();

  useEffect(() => {
    if (!accessToken) {
      setOnboardingActive(false);
    } else if (me && !me.tree) {
      setOnboardingActive(true);
    }
  }, [accessToken, me]);

  // Bootstrap session via HttpOnly rotating refresh cookie & inspect ?join=CODE
  useEffect(() => {
    let mounted = true;

    async function init() {
      const params = new URLSearchParams(window.location.search);
      const joinCode = params.get("join")?.trim();
      if (joinCode) {
        try {
          const preview = await apiFetch<{
            tree_name: string;
            role: string;
            invited_by: string;
          }>(`/api/invites/${encodeURIComponent(joinCode)}`);
          if (mounted) {
            setPendingInvite({ code: joinCode, ...preview });
          }
        } catch {
          // Ignore invalid/expired join code
        }
      }

      await refreshAccessTokenSingleFlight();
      if (mounted) setBootstrapped(true);
    }

    void init();
    return () => {
      mounted = false;
    };
  }, [setBootstrapped]);

  // Keep user timezone offset synced to server for accurate watering streaks (§4.4)
  useEffect(() => {
    if (!accessToken || !me) return;
    const browserTzOffset = -new Date().getTimezoneOffset();
    if (me.user.tz_offset !== browserTzOffset) {
      void apiFetch("/api/me/device", {
        method: "PUT",
        body: JSON.stringify({ tz_offset: browserTzOffset }),
      }).catch(() => {});
    }
  }, [accessToken, me]);

  // Auto-dismiss toasts after 4s
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(clearToast, 4000);
    return () => window.clearTimeout(t);
  }, [toast, clearToast]);

  async function acceptPendingInvite() {
    if (!pendingInvite) return;
    setAcceptingInvite(true);
    try {
      await apiFetch(`/api/invites/${encodeURIComponent(pendingInvite.code)}/accept`, {
        method: "POST",
      });
      setPendingInvite(null);
      window.history.replaceState({}, "", window.location.pathname);
      showToast("You joined the family tree!", "success");
      await qc.invalidateQueries({ queryKey: ME_QUERY_KEY });
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not accept invite.", "error");
    } finally {
      setAcceptingInvite(false);
    }
  }

  // Gate 1: Bootstrapping
  if (!bootstrapped) {
    return (
      <main className="min-h-screen flex items-center justify-center px-5">
        <div className="text-center space-y-3">
          <div className="mx-auto h-12 w-12 rounded-full bg-[#2A9D8F]/30 border border-[#3DBFB0] animate-orb-pulse" />
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#7AAABB]">
            Opening Family Forest…
          </p>
        </div>
      </main>
    );
  }

  // Gate 2: Signed out → Auth Flow (Welcome → Phone → OTP)
  if (!accessToken) {
    return <AuthFlow invitePreview={pendingInvite} />;
  }

  // Gate 3: Loading `me`
  if (isLoading && !me) {
    return (
      <main className="min-h-screen flex items-center justify-center px-5">
        <div className="text-center space-y-3">
          <div className="mx-auto h-12 w-12 rounded-full bg-[#2A9D8F]/30 border border-[#3DBFB0] animate-orb-pulse" />
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#7AAABB]">
            Loading your tree…
          </p>
        </div>
      </main>
    );
  }

  if (error || !me) {
    return (
      <main className="min-h-screen flex items-center justify-center px-5">
        <Card className="max-w-md w-full space-y-4">
          <ErrorBanner
            message={error instanceof Error ? error.message : "Could not load your account."}
            onRetry={() => void refetch()}
          />
        </Card>
      </main>
    );
  }

  // Pending invite banner for signed-in user before onboarding
  if (pendingInvite && !me.tree) {
    return (
      <main className="min-h-screen flex items-center justify-center px-5">
        <Card selected className="max-w-md w-full space-y-5">
          <div className="space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#E9C46A]">
              Family Invitation
            </div>
            <h1 className="font-display text-2xl font-bold text-[#FDF6E3]">
              Join {pendingInvite.tree_name}&apos;s Tree
            </h1>
            <p className="text-sm text-[#C8D8E0]">
              {pendingInvite.invited_by} invited you as a{" "}
              <span className="capitalize font-semibold">{pendingInvite.role}</span>.
            </p>
          </div>
          <div className="flex flex-col gap-2.5">
            <PrimaryButton
              label={acceptingInvite ? "Joining tree..." : "Accept invitation"}
              disabled={acceptingInvite}
              onClick={() => void acceptPendingInvite()}
              className="w-full"
            />
            <GhostButton
              label="Plant my own tree instead"
              onClick={() => setPendingInvite(null)}
              className="w-full"
            />
          </div>
        </Card>
      </main>
    );
  }

  // Gate 4: Signed in, no tree (or completing Step 5 Sprout celebration) → 5-step Onboarding Flow
  if (!me.tree || onboardingActive) {
    return (
      <OnboardingFlow
        onEnterForest={() => {
          setOnboardingActive(false);
          setActiveTab("home");
          setSubView({ name: "none" });
          void refetch();
        }}
      />
    );
  }

  function openCategoryArchive(category: Category) {
    setArchiveCategory(category);
    setSubView({ name: "none" });
    setActiveTab("archive");
  }

  function openPlayer(creation: Creation) {
    setSubView({ name: "player", creationId: creation.id });
  }

  const navTabs: Array<{
    id: MainTab | "me";
    label: string;
    icon: typeof Sprout;
  }> = [
    { id: "home", label: "My Tree", icon: Sprout },
    { id: "archive", label: "Archive", icon: BookOpen },
    ...(FEATURE_FLAGS.publicFiguresEnabled
      ? [{ id: "browse" as const, label: "Browse", icon: Globe2 }]
      : []),
    { id: "me", label: "Me", icon: UserCircle2 },
  ];

  function handleNavPress(id: MainTab | "me") {
    if (id === "me") {
      // PRD v2.0 §6.2 & §7: Me tab opens Profile Glass Sheet over current screen, not a route
      setProfileOpen(true);
      return;
    }
    setSubView({ name: "none" });
    setActiveTab(id);
  }

  return (
    <div className="min-h-screen flex flex-col pb-24 md:pb-10">
      <CelebrationOverlay />

      {/* Toast */}
      {toast ? (
        <div
          role="status"
          className="fixed bottom-24 md:bottom-6 right-4 z-50 flex items-center gap-3 rounded-[14px] bg-[#253F52] border border-[#3DBFB0]/50 px-4 py-3 text-sm text-[#FDF6E3] shadow-2xl"
        >
          <span>{toast.message}</span>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={clearToast}
            className="text-[#7AAABB] hover:text-[#FDF6E3] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      {/* Top Desktop Navigation Header */}
      <header className="sticky top-0 z-30 bg-[#173040] border-b border-[#2D4F64]/80">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => {
              setSubView({ name: "none" });
              setActiveTab("home");
            }}
            className="flex items-center gap-2.5 text-left cursor-pointer"
          >
            <span
              className="flex h-9 w-9 items-center justify-center rounded-full text-[#132633]"
              style={{
                background:
                  "radial-gradient(circle at 30% 30%, #FDF6E3 0%, #E9C46A 50%, #2A9D8F 100%)",
              }}
            >
              <Sprout className="h-5 w-5" />
            </span>
            <div>
              <div className="font-display text-lg font-bold text-[#FDF6E3] leading-none">
                Family Forest
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[#7AAABB] mt-0.5">
                Cryogenics for stories
              </div>
            </div>
          </button>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1">
            {navTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive =
                tab.id === "me"
                  ? profileOpen
                  : !profileOpen && subView.name === "none" && activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleNavPress(tab.id)}
                  className={`relative inline-flex h-16 items-center gap-2 px-4 text-sm font-semibold transition cursor-pointer ${
                    isActive ? "text-[#FDF6E3]" : "text-[#7AAABB] hover:text-[#FDF6E3]"
                  }`}
                >
                  {isActive ? (
                    <span className="absolute inset-x-3 top-0 h-[3px] rounded-b-full bg-[#2A9D8F]" />
                  ) : null}
                  <Icon
                    className={`h-4 w-4 transition-transform ${
                      isActive ? "-translate-y-0.5 text-[#3DBFB0]" : ""
                    }`}
                  />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 pt-5 sm:pt-7">
        {subView.name === "capture" ? (
          <CaptureScreen
            me={me}
            dailyQuestion={subView.dailyQuestion}
            onBack={() => setSubView({ name: "none" })}
            onSeeTree={() => {
              setSubView({ name: "none" });
              setActiveTab("home");
            }}
          />
        ) : subView.name === "chat" ? (
          <ChatScreen
            me={me}
            onBack={() => setSubView({ name: "none" })}
            onOpenCreate={() => setSubView({ name: "create" })}
          />
        ) : subView.name === "invite" ? (
          <InviteScreen me={me} onBack={() => setSubView({ name: "none" })} />
        ) : subView.name === "create" ? (
          <CreateScreen
            me={me}
            onBack={() => {
              setSubView({ name: "none" });
              setActiveTab("archive");
            }}
            onOpenPlayer={openPlayer}
          />
        ) : subView.name === "player" ? (
          <PlayerScreen
            me={me}
            creationId={subView.creationId}
            onBack={() => {
              setSubView({ name: "none" });
              setActiveTab("archive");
            }}
          />
        ) : activeTab === "home" ? (
          <HomeScreen
            me={me}
            refreshing={isFetching}
            onRefresh={() => void refetch()}
            onSelectCategory={openCategoryArchive}
            onOpenChat={() => setSubView({ name: "chat" })}
            onOpenCapture={(dailyQuestion) =>
              setSubView({ name: "capture", dailyQuestion: dailyQuestion ?? null })
            }
            onOpenInvite={() => setSubView({ name: "invite" })}
          />
        ) : activeTab === "archive" ? (
          <ArchiveScreen
            me={me}
            activeCategory={archiveCategory}
            onChangeCategory={setArchiveCategory}
            onOpenCreate={() => setSubView({ name: "create" })}
            onOpenPlayer={openPlayer}
          />
        ) : null}
      </main>

      {/* Mobile Bottom Tab Bar (§3: active indicator 3px top bar in teal + lifted icon) */}
      <nav
        aria-label="Mobile tab bar"
        className="md:hidden fixed inset-x-0 bottom-0 z-30 bg-[#173040] border-t border-[#2D4F64] px-2 pb-[env(safe-area-inset-bottom)]"
      >
        <div
          className="grid h-16"
          style={{ gridTemplateColumns: `repeat(${navTabs.length}, minmax(0, 1fr))` }}
        >
          {navTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive =
              tab.id === "me"
                ? profileOpen
                : !profileOpen && subView.name === "none" && activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleNavPress(tab.id)}
                className={`relative flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition cursor-pointer ${
                  isActive ? "text-[#FDF6E3]" : "text-[#7AAABB]"
                }`}
              >
                {isActive ? (
                  <span className="absolute top-0 inset-x-5 h-[3px] rounded-b-full bg-[#2A9D8F]" />
                ) : null}
                <Icon
                  className={`h-5 w-5 transition-transform ${
                    isActive ? "-translate-y-0.5 text-[#3DBFB0]" : ""
                  }`}
                />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Stacked Profile Glass Sheets (opened by Me tab over active screen) */}
      <ProfileSheets open={profileOpen} me={me} onClose={() => setProfileOpen(false)} />
    </div>
  );
}
