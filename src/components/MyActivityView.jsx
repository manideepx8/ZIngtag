import {
  ArrowRight,
  Bell,
  CheckCircle2,
  Clock,
  Image as ImageIcon,
  Lock,
  LogOut,
  MapPin,
  PackageCheck,
  PackagePlus,
  Search,
  ShieldCheck,
  Sparkles,
  Ticket,
  User,
} from 'lucide-react';

const LOST_STATUS_META = {
  potential_match: {
    label: 'Potential Match',
    cls: 'border-blue-200/90 bg-blue-50 text-blue-700',
    dot: 'bg-blue-600',
  },
  searching: {
    label: 'Scanning',
    cls: 'border-amber-200/90 bg-amber-50 text-amber-800',
    dot: 'bg-amber-500',
  },
  recovered: {
    label: 'Recovery Confirmed',
    cls: 'border-emerald-200/90 bg-emerald-50 text-emerald-700',
    dot: 'bg-emerald-500',
  },
};

const LOST_EXEC_META = {
  pending_verification: {
    label: 'Exec: Pending Verification',
    cls: 'border-amber-200/80 bg-amber-50 text-amber-800',
  },
  verified: {
    label: 'Exec: Verified',
    cls: 'border-sky-200/80 bg-sky-50 text-sky-800',
  },
  handed_over: {
    label: 'Exec: Handed Over',
    cls: 'border-emerald-200/80 bg-emerald-50 text-emerald-700',
  },
};

const FOUND_STATUS_META = {
  none: {
    label: 'Waiting for match',
    cls: 'border-zinc-200/90 bg-[#F4F4F5] text-zinc-700',
    dot: 'bg-zinc-400',
  },
  pending_verification: {
    label: 'Matched · Pending Executive Verification',
    cls: 'border-amber-200/90 bg-amber-50 text-amber-800',
    dot: 'bg-amber-500',
  },
  verified: {
    label: 'Executive Verified',
    cls: 'border-sky-200/90 bg-sky-50 text-sky-800',
    dot: 'bg-sky-500',
  },
  handed_over: {
    label: 'Handed Over',
    cls: 'border-emerald-200/90 bg-emerald-50 text-emerald-700',
    dot: 'bg-emerald-500',
  },
};

function getTimelineIcon(type) {
  switch (type) {
    case 'match':
      return Sparkles;
    case 'verify':
    case 'verified':
    case 'executive':
      return ShieldCheck;
    case 'handover':
    case 'recovery':
      return PackageCheck;
    case 'report':
      return PackagePlus;
    default:
      return Bell;
  }
}

export default function MyActivityView({
  currentUser,
  myLostItems = [],
  myFoundItems = [],
  myActivityLog = [],
  onOpenReport,
  onInspectLostItem,
  onSignOut,
}) {
  const username = currentUser?.username || 'user';
  const displayName = currentUser?.displayName;
  const hasAnyActivity =
    myLostItems.length > 0 || myFoundItems.length > 0 || myActivityLog.length > 0;

  return (
    <div className="w-full space-y-3.5 animate-soft-enter md:mx-auto md:max-w-3xl">
      {/* User-Scoped Header Card */}
      <section className="rounded-2xl border border-zinc-200/90 bg-white p-4 shadow-xs">
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#18181B] text-white">
              <User className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <h2 className="truncate font-mono text-[14.5px] font-bold tracking-tight text-zinc-900">
                  @{username}
                </h2>
                {displayName && displayName !== username && (
                  <span className="truncate text-[11.5px] font-medium text-zinc-500">
                    · {displayName}
                  </span>
                )}
              </div>
              <span className="mt-1 inline-flex items-center gap-1 rounded-full border border-zinc-200/90 bg-[#F4F4F5] px-2 py-0.5 text-[10px] font-semibold text-zinc-700">
                <Lock className="h-2.5 w-2.5 text-zinc-600" />
                Your personal activity only
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onSignOut?.()}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-zinc-200/90 bg-[#F4F4F5] px-2.5 py-2 text-[11px] font-semibold text-zinc-800 transition hover:border-zinc-300 hover:bg-zinc-200/70 active:scale-[0.98] cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign out</span>
          </button>
        </div>

        {/* Summary Pills */}
        <div className="mt-3.5 grid grid-cols-3 gap-2 border-t border-zinc-100 pt-3">
          <div className="rounded-xl border border-zinc-200/80 bg-[#FAFAFA] px-2.5 py-2">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">
              My Lost
            </p>
            <p className="mt-0.5 text-[15px] font-bold leading-tight text-zinc-900">
              {myLostItems.length}
            </p>
          </div>

          <div className="rounded-xl border border-zinc-200/80 bg-[#FAFAFA] px-2.5 py-2">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">
              My Found
            </p>
            <p className="mt-0.5 text-[15px] font-bold leading-tight text-zinc-900">
              {myFoundItems.length}
            </p>
          </div>

          <div className="rounded-xl border border-zinc-200/80 bg-[#FAFAFA] px-2.5 py-2">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">
              Updates
            </p>
            <p className="mt-0.5 text-[15px] font-bold leading-tight text-zinc-900">
              {myActivityLog.length}
            </p>
          </div>
        </div>
      </section>

      {/* Clean Brand-New / Zero-Activity Empty State */}
      {!hasAnyActivity ? (
        <section className="rounded-2xl border border-zinc-200/90 bg-white px-5 py-8 text-center shadow-xs">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-zinc-200/90 bg-[#F4F4F5] text-zinc-900">
            <Search className="h-5 w-5" />
          </div>
          <h3 className="text-[14.5px] font-bold text-zinc-900">
            No activity yet for @{username}
          </h3>
          <p className="mx-auto mt-1.5 max-w-[280px] text-[11.5px] leading-relaxed text-zinc-500">
            Your lost reports, found reports, AI match updates, and handoff codes will appear here once you submit an item.
          </p>
          <button
            type="button"
            onClick={() => onOpenReport?.('found')}
            className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#18181B] px-4 py-2.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-[#27272A] active:scale-[0.98] cursor-pointer"
          >
            <PackagePlus className="h-3.5 w-3.5" />
            <span>Report an item</span>
          </button>
        </section>
      ) : (
        <>
          {/* 1. My Lost Items & Updates */}
          <section className="rounded-2xl border border-zinc-200/90 bg-white p-4 shadow-xs">
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-zinc-100 pb-2.5">
              <div>
                <h3 className="text-[13.5px] font-bold text-zinc-900">
                  My Lost Items &amp; Updates
                </h3>
                <p className="text-[11px] text-zinc-500">
                  Items you reported missing and their verification progress
                </p>
              </div>
              <span className="rounded-full bg-[#F4F4F5] px-2.5 py-0.5 text-[10.5px] font-bold text-zinc-700">
                {myLostItems.length}
              </span>
            </div>

            {myLostItems.length === 0 ? (
              <div className="rounded-xl border border-dashed border-zinc-200 bg-[#FAFAFA] px-4 py-5 text-center">
                <p className="text-xs font-semibold text-zinc-800">
                  No lost items reported by @{username}
                </p>
                <p className="mt-1 text-[11px] text-zinc-500">
                  Missing something? Submit a lost report so AI can scan for matches.
                </p>
                <button
                  type="button"
                  onClick={() => onOpenReport?.('lost')}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#18181B] px-3.5 py-2 text-[11px] font-semibold text-white transition hover:bg-[#27272A] active:scale-[0.98] cursor-pointer"
                >
                  <PackagePlus className="h-3.5 w-3.5" />
                  <span>Report a lost item</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {myLostItems.map((item) => {
                  const statusMeta =
                    LOST_STATUS_META[item.status] || LOST_STATUS_META.searching;
                  const execMeta = LOST_EXEC_META[item.executiveStatus];
                  const isMatched =
                    item.status === 'potential_match' || Boolean(item.matchedFoundId);
                  const showHandoffCode =
                    Boolean(item.handoffCode) &&
                    (item.executiveStatus === 'verified' ||
                      item.executiveStatus === 'handed_over' ||
                      item.status === 'recovered');

                  return (
                    <article
                      key={item.id}
                      className="rounded-xl border border-zinc-200/90 bg-[#FAFAFA] p-3"
                    >
                      <div className="flex items-start gap-3">
                        <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-zinc-200/90 bg-white p-1.5">
                          {item.image ? (
                            <img
                              src={item.image}
                              alt={item.title}
                              className="h-full w-full object-contain"
                            />
                          ) : (
                            <ImageIcon className="h-5 w-5 text-zinc-300" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <h4 className="text-[13px] font-bold leading-snug text-zinc-900">
                              {item.title}
                            </h4>
                            <span
                              className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusMeta.cls}`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${statusMeta.dot}`}
                              />
                              {statusMeta.label}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {execMeta && (
                              <span
                                className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${execMeta.cls}`}
                              >
                                {execMeta.label}
                              </span>
                            )}
                            {item.location && (
                              <span className="inline-flex items-center gap-1 rounded-lg border border-zinc-200/80 bg-white px-2 py-0.5 text-[10px] text-zinc-600">
                                <MapPin className="h-2.5 w-2.5 text-zinc-400" />
                                {item.location}
                              </span>
                            )}
                            {item.timestamp && (
                              <span className="inline-flex items-center gap-1 rounded-lg border border-zinc-200/80 bg-white px-2 py-0.5 text-[10px] text-zinc-600">
                                <Clock className="h-2.5 w-2.5 text-zinc-400" />
                                {item.timestamp}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {showHandoffCode && (
                        <div className="mt-2.5 flex items-center justify-between rounded-lg border border-emerald-200/90 bg-emerald-50/70 px-2.5 py-1.5">
                          <span className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold text-emerald-800">
                            <Ticket className="h-3.5 w-3.5 text-emerald-700" />
                            Handoff Code
                          </span>
                          <span className="font-mono text-xs font-bold tracking-wider text-zinc-900">
                            {item.handoffCode}
                          </span>
                        </div>
                      )}

                      {isMatched && onInspectLostItem && (
                        <div className="mt-2.5 flex justify-end border-t border-zinc-200/70 pt-2">
                          <button
                            type="button"
                            onClick={() => onInspectLostItem(item)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#18181B] px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-[#27272A] active:scale-[0.98] cursor-pointer"
                          >
                            <span>
                              {item.status === 'recovered'
                                ? 'View in Browse'
                                : 'Inspect & Verify in Browse'}
                            </span>
                            <ArrowRight className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* 2. My Found Items & Updates */}
          <section className="rounded-2xl border border-zinc-200/90 bg-white p-4 shadow-xs">
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-zinc-100 pb-2.5">
              <div>
                <h3 className="text-[13.5px] font-bold text-zinc-900">
                  My Found Items &amp; Updates
                </h3>
                <p className="text-[11px] text-zinc-500">
                  Items you turned in and their current handover status
                </p>
              </div>
              <span className="rounded-full bg-[#F4F4F5] px-2.5 py-0.5 text-[10.5px] font-bold text-zinc-700">
                {myFoundItems.length}
              </span>
            </div>

            {myFoundItems.length === 0 ? (
              <div className="rounded-xl border border-dashed border-zinc-200 bg-[#FAFAFA] px-4 py-5 text-center">
                <p className="text-xs font-semibold text-zinc-800">
                  No found items reported by @{username}
                </p>
                <p className="mt-1 text-[11px] text-zinc-500">
                  Found something on campus? Log it here to notify the owner.
                </p>
                <button
                  type="button"
                  onClick={() => onOpenReport?.('found')}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#18181B] px-3.5 py-2 text-[11px] font-semibold text-white transition hover:bg-[#27272A] active:scale-[0.98] cursor-pointer"
                >
                  <PackagePlus className="h-3.5 w-3.5" />
                  <span>Report a found item</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {myFoundItems.map((item) => {
                  const foundStatus =
                    FOUND_STATUS_META[item.executiveStatus] ||
                    FOUND_STATUS_META.none;

                  return (
                    <article
                      key={item.id}
                      className="rounded-xl border border-zinc-200/90 bg-[#FAFAFA] p-3"
                    >
                      <div className="flex items-start gap-3">
                        <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-zinc-200/90 bg-white p-1.5">
                          {item.image ? (
                            <img
                              src={item.image}
                              alt={item.title}
                              className="h-full w-full object-contain"
                            />
                          ) : (
                            <ImageIcon className="h-5 w-5 text-zinc-300" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1 space-y-1.5">
                          <h4 className="text-[13px] font-bold leading-snug text-zinc-900">
                            {item.title}
                          </h4>
                          {item.description && (
                            <p className="text-[11px] leading-snug text-zinc-600">
                              {item.description}
                            </p>
                          )}

                          <div className="flex flex-wrap items-center gap-1.5">
                            {item.location && (
                              <span className="inline-flex items-center gap-1 rounded-lg border border-zinc-200/80 bg-white px-2 py-0.5 text-[10px] text-zinc-600">
                                <MapPin className="h-2.5 w-2.5 text-zinc-400" />
                                {item.location}
                              </span>
                            )}
                            {item.timestamp && (
                              <span className="inline-flex items-center gap-1 rounded-lg border border-zinc-200/80 bg-white px-2 py-0.5 text-[10px] text-zinc-600">
                                <Clock className="h-2.5 w-2.5 text-zinc-400" />
                                {item.timestamp}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200/70 pt-2">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${foundStatus.cls}`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${foundStatus.dot}`}
                          />
                          {foundStatus.label}
                        </span>

                        {item.executiveStatus === 'handed_over' && (
                          <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {item.handedOverAt ? `Synced ${item.handedOverAt}` : 'Closed'}
                          </span>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* 3. My Activity Timeline */}
          <section className="rounded-2xl border border-zinc-200/90 bg-white p-4 shadow-xs">
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-zinc-100 pb-2.5">
              <div>
                <h3 className="text-[13.5px] font-bold text-zinc-900">
                  My Activity Timeline
                </h3>
                <p className="text-[11px] text-zinc-500">
                  Chronological updates for @{username} only
                </p>
              </div>
              <span className="rounded-full bg-[#F4F4F5] px-2.5 py-0.5 text-[10.5px] font-bold text-zinc-700">
                {myActivityLog.length}
              </span>
            </div>

            {myActivityLog.length === 0 ? (
              <p className="rounded-xl border border-dashed border-zinc-200 bg-[#FAFAFA] px-3.5 py-4 text-center text-[11px] text-zinc-500">
                No timeline updates recorded yet for @{username}.
              </p>
            ) : (
              <div className="space-y-2">
                {myActivityLog.map((entry, idx) => {
                  const Icon = getTimelineIcon(entry.type);
                  const bodyText =
                    entry.message || entry.description || entry.text || '';

                  return (
                    <div
                      key={entry.id || `activity-${idx}`}
                      className={`flex items-start gap-2.5 rounded-xl border p-3 ${
                        entry.unread
                          ? 'border-zinc-300 bg-[#F4F4F5]'
                          : 'border-zinc-200/80 bg-[#FAFAFA]'
                      }`}
                    >
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-zinc-200/80 bg-white text-zinc-800">
                        <Icon className="h-3.5 w-3.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-semibold text-zinc-900">
                            {entry.title || 'Activity Update'}
                          </p>
                          <span className="shrink-0 text-[10px] font-medium text-zinc-400">
                            {entry.timestamp || 'Just now'}
                          </span>
                        </div>
                        {bodyText && (
                          <p className="mt-1 text-[11px] leading-snug text-zinc-600">
                            {bodyText}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
