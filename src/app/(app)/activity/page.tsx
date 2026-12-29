import { requireAuth } from "@/lib/auth";
import { getActivity } from "@/services/queries";
import { PageHeader } from "@/components/ui";
import { ActivityLog } from "@/components/ActivityLog";

export default async function ActivityPage() {
  const ctx = await requireAuth();
  const events = await getActivity(ctx, { limit: 500 });
  return (
    <div className="space-y-6">
      <PageHeader
        title="Activity Log"
        subtitle="A timestamped record of every input, edit, deletion, and import — stored in UTC and shown in your timezone."
      />
      <ActivityLog
        timezone={ctx.household.timezone}
        rows={events.map((e) => ({
          ...e,
          occurredAt: e.occurredAt.toISOString(),
          actor: e.actor
            ? { id: e.actor.id, name: e.actor.name, avatarColor: e.actor.avatarColor }
            : null,
        }))}
      />
    </div>
  );
}
