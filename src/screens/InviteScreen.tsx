import { useState } from "react";
import { ArrowLeft, Copy, Check, Share2, Trash2, UserPlus } from "lucide-react";
import { useCreateInvite, useRemoveMember } from "../api/hooks";
import type { Me } from "../domain/types";
import {
  AvatarOrb,
  Card,
  Chip,
  ErrorBanner,
  Field,
  GhostButton,
  PrimaryButton,
} from "../components/ui";

export function InviteScreen({
  me,
  onBack,
}: {
  me: Me;
  onBack: () => void;
}) {
  const createInvite = useCreateInvite();
  const removeMember = useRemoveMember();

  const [contact, setContact] = useState("");
  const [role, setRole] = useState<"contributor" | "viewer">("contributor");
  const [latestInvite, setLatestInvite] = useState<{
    code: string;
    deep_link: string;
    web_link: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!me.tree) return null;

  async function handleCreateInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!me.tree) return;
    setError(null);
    if (!contact.trim()) {
      setError("Enter a family member's phone number or email.");
      return;
    }
    try {
      const res = await createInvite.mutateAsync({
        treeId: me.tree.id,
        contact: contact.trim(),
        role,
      });
      setLatestInvite(res);
      setContact("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create invite.");
    }
  }

  function fullJoinUrl(webLink: string): string {
    return `${window.location.origin}${webLink}`;
  }

  async function copyLink(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Could not copy automatically. Select and copy the link below.");
    }
  }

  async function shareInvite(url: string) {
    const shareText = `Join ${me.tree?.subject_name}'s Tree on Family Forest to share and preserve stories together: ${url}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${me.tree?.subject_name}'s Tree`,
          text: shareText,
          url,
        });
        return;
      } catch {
        // Fall back to clipboard if user cancels native share
      }
    }
    await copyLink(url);
  }

  return (
    <div className="max-w-2xl mx-auto space-y-5 animate-screen-enter">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex h-11 items-center gap-1.5 text-xs font-semibold text-[#7AAABB] hover:text-[#FDF6E3] cursor-pointer"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to My Tree</span>
      </button>

      <div>
        <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#E9C46A]">
          Family circle
        </div>
        <h1 className="font-display text-[26px] font-bold text-[#FDF6E3] mt-0.5">
          Invite family to {me.tree.subject_name}&apos;s Tree
        </h1>
        <p className="text-sm text-[#7AAABB] mt-1">
          Contributors can add stories and photos; Viewers can read, listen, and chat with the tree.
        </p>
      </div>

      {/* Invite Form */}
      <Card>
        <form onSubmit={handleCreateInvite} className="space-y-4">
          {error ? <ErrorBanner message={error} /> : null}

          <Field
            label="Phone number or email"
            value={contact}
            onChange={setContact}
            placeholder="+254712345678 or wanjiku@family.ke"
          />

          <div className="space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#7AAABB]">
              Role
            </div>
            <div className="flex gap-2">
              <Chip
                label="Contributor"
                active={role === "contributor"}
                onClick={() => setRole("contributor")}
              />
              <Chip
                label="Viewer"
                active={role === "viewer"}
                onClick={() => setRole("viewer")}
              />
            </div>
          </div>

          <PrimaryButton
            type="submit"
            label={createInvite.isPending ? "Creating invite..." : "Create invite link"}
            disabled={createInvite.isPending || !contact.trim()}
            icon={<UserPlus className="h-4 w-4" />}
            className="w-full"
          />
        </form>
      </Card>

      {/* Generated Share Card */}
      {latestInvite ? (
        <Card selected className="space-y-3">
          <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#E9C46A]">
            Invite ready · expires in 7 days
          </div>
          <div className="rounded-[12px] bg-[#1A3040] border border-[#2D4F64] px-3.5 py-2.5 text-xs text-[#FDF6E3] break-all space-y-1">
            <div>{fullJoinUrl(latestInvite.web_link)}</div>
            <div className="text-[#7AAABB]">App deep link: {latestInvite.deep_link}</div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <PrimaryButton
              label="Send via WhatsApp / SMS"
              onClick={() => void shareInvite(fullJoinUrl(latestInvite.web_link))}
              icon={<Share2 className="h-4 w-4" />}
            />
            <GhostButton
              label={copied ? "Link copied" : "Copy invite link"}
              onClick={() => void copyLink(fullJoinUrl(latestInvite.web_link))}
              icon={copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            />
          </div>
        </Card>
      ) : null}

      {/* Member List */}
      <Card className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#E9C46A]">
            Members ({me.members.length})
          </div>
          <span className="text-xs text-[#7AAABB]">Live contribution share</span>
        </div>

        <div className="divide-y divide-white/10">
          {me.members.map((member) => (
            <div key={member.id} className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1">
              <div className="flex items-center gap-3 min-w-0">
                <AvatarOrb name={member.name} size="sm" />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#FDF6E3] truncate">
                    {member.name}
                  </div>
                  <div className="text-xs text-[#7AAABB] capitalize">
                    {member.role} · {member.pending ? "Invite pending" : `${member.share_pct}% of stories`}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {member.pending ? (
                  <Chip label="Pending" tone="warning" />
                ) : (
                  <Chip label={`${member.share_pct}%`} active={member.role === "owner"} />
                )}
                {member.role !== "owner" ? (
                  <button
                    type="button"
                    aria-label={`Remove ${member.name}`}
                    onClick={() => {
                      if (me.tree) {
                        void removeMember.mutateAsync({
                          treeId: me.tree.id,
                          memberId: member.id,
                        });
                      }
                    }}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#E76F51]/15 text-[#E76F51] hover:bg-[#E76F51]/25 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
