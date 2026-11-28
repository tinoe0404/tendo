export default function NotificationSettingsLoading() {
  return (
    <section
      aria-busy="true"
      aria-label="Loading notification settings"
      className="space-y-8"
    >
      <div className="space-y-2">
        <div className="bg-muted h-4 w-20 animate-pulse rounded" />
        <div className="bg-muted h-8 w-48 animate-pulse rounded" />
        <div className="bg-muted h-4 max-w-xl animate-pulse rounded" />
      </div>
      <div className="bg-muted h-96 animate-pulse rounded-xl" />
    </section>
  );
}
