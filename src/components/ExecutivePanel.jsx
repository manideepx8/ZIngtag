import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Check,
  CheckCircle2,
  Clock,
  Image as ImageIcon,
  MapPin,
  PackageCheck,
  Phone,
  PhoneCall,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';

const CASE_SORT_RANK = {
  pending_verification: 0,
  verified: 1,
  handed_over: 2,
};

const CASE_STATUS_META = {
  pending_verification: {
    label: 'Pending Verification',
    cls: 'border-amber-200 bg-amber-50 text-amber-800',
    dotCls: 'bg-amber-500',
  },
  verified: {
    label: 'Verified · Ready for Handover',
    cls: 'border-sky-200 bg-sky-50 text-sky-800',
    dotCls: 'bg-sky-500',
  },
  handed_over: {
    label: 'Handed Over',
    cls: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    dotCls: 'bg-emerald-500',
  },
};

function ComplaintCard({
  partyTag,
  roleLabel,
  badgeCls,
  item,
  fallbackReporter,
}) {
  if (!item) return null;
  const reporter = item.reporterName || item.finderName || fallbackReporter;
  const phone = item.reporterPhone || '';
  const locationText =
    item.locationDetail || item.location || 'Location not specified';
  const timeText = item.timestamp || 'Just now';

  return (
    <div className="h-full rounded-xl border border-zinc-200/90 bg-[#F4F4F5]/75 p-3.5 transition">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200/80 pb-2">
        <div className="flex items-center gap-1.5">
          <span className="text-[10.5px] font-semibold uppercase tracking-wide text-zinc-500">
            {partyTag}
          </span>
          <span className="text-zinc-300">·</span>
          <span
            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${badgeCls}`}
          >
            {roleLabel}
          </span>
        </div>

        {phone ? (
          <a
            href={`tel:${phone.replace(/[^\d+]/g, '')}`}
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 rounded-full border border-zinc-200/90 bg-white px-2.5 py-1 text-[10.5px] font-semibold text-zinc-900 shadow-2xs transition hover:border-zinc-400 hover:bg-zinc-50"
          >
            <Phone className="h-3 w-3 text-zinc-600" />
            <span>{phone}</span>
          </a>
        ) : (
          <span className="text-[10.5px] text-zinc-400">No phone listed</span>
        )}
      </div>

      <div className="flex items-start gap-3">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-zinc-200/90 bg-white p-1.5 shadow-2xs">
          {item.image ? (
            <img
              src={item.image}
              alt={item.title || roleLabel}
              className="h-full w-full object-contain"
            />
          ) : (
            <ImageIcon className="h-5 w-5 text-zinc-300" />
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-1.5">
          <p className="text-[13px] font-semibold leading-snug text-zinc-900">
            {item.title || 'Reported Item'}
          </p>
          <p className="text-[11.5px] leading-relaxed text-zinc-600">
            {item.description}
          </p>
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[10.5px] text-zinc-600">
            <span className="inline-flex items-center gap-1 rounded-lg border border-zinc-200/80 bg-white px-2 py-0.5 font-semibold text-zinc-800">
              <User className="h-3 w-3 text-zinc-500" />
              {reporter}
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg border border-zinc-200/80 bg-white px-2 py-0.5">
              <MapPin className="h-3 w-3 text-zinc-400" />
              {locationText}
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg border border-zinc-200/80 bg-white px-2 py-0.5">
              <Clock className="h-3 w-3 text-zinc-400" />
              {timeText}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function StepBadge({ stepNumber, done, active }) {
  return (
    <span
      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold transition ${
        done
          ? 'bg-emerald-600 text-white'
          : active
          ? 'bg-[#18181B] text-white ring-4 ring-zinc-100'
          : 'border border-zinc-300 bg-white text-zinc-400'
      }`}
    >
      {done ? <Check className="h-3.5 w-3.5" /> : stepNumber}
    </span>
  );
}

/**
 * Minimalist My Activity & Executive Desk Panel.
 * Displays executive match alerts, 2-party Found & Lost complaint comparison,
 * and the 3-step verification flow: 1. Call Parties -> 2. Verify Match -> 3. Mark Handed Over & Update.
 */
export default function ExecutivePanel({
  cases = [],
  executiveNotifications = [],
  onCallParties,
  onVerifyCase,
  onHandoverCase,
  onMarkExecNotifRead,
  onBack,
}) {
  const sortedCases = useMemo(() => {
    return [...cases].sort(
      (a, b) =>
        (CASE_SORT_RANK[a.status] ?? 1) - (CASE_SORT_RANK[b.status] ?? 1)
    );
  }, [cases]);

  const activeCases = useMemo(
    () => sortedCases.filter((c) => c.status !== 'handed_over'),
    [sortedCases]
  );

  const solvedCases = useMemo(
    () => sortedCases.filter((c) => c.status === 'handed_over'),
    [sortedCases]
  );

  const [focusedCaseId, setFocusedCaseId] = useState(() => {
    const firstUnread = executiveNotifications.find((n) => n.unread);
    return firstUnread?.caseId || sortedCases[0]?.id || null;
  });

  const caseRefs = useRef({});

  useEffect(() => {
    if (!sortedCases.length) {
      setFocusedCaseId(null);
      return;
    }
    const exists = sortedCases.some((c) => c.id === focusedCaseId);
    if (!exists) {
      const firstUnread = executiveNotifications.find((n) => n.unread);
      setFocusedCaseId(firstUnread?.caseId || sortedCases[0].id);
    }
  }, [sortedCases, executiveNotifications, focusedCaseId]);

  const unreadNotifCount = useMemo(
    () => executiveNotifications.filter((n) => n.unread).length,
    [executiveNotifications]
  );

  const counts = useMemo(
    () => ({
      pending: cases.filter((c) => c.status === 'pending_verification').length,
      verified: cases.filter((c) => c.status === 'verified').length,
      handedOver: cases.filter((c) => c.status === 'handed_over').length,
    }),
    [cases]
  );

  const handleFocusNotification = (notif) => {
    if (notif.unread) {
      onMarkExecNotifRead?.(notif.id);
    }
    if (notif.caseId) {
      setFocusedCaseId(notif.caseId);
      const targetEl = caseRefs.current[notif.caseId];
      if (targetEl?.scrollIntoView) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }
  };

  const renderCaseCard = (c) => {
    const statusMeta =
      CASE_STATUS_META[c.status] || CASE_STATUS_META.pending_verification;
    const isFocused = c.id === focusedCaseId;
    const foundReporter =
      c.foundItem?.reporterName || c.foundItem?.finderName || 'Person A';
    const lostReporter = c.lostItem?.reporterName || 'Person B';
    const isVerified = c.status === 'verified';
    const isHandedOver = c.status === 'handed_over';
    const step1Done = Boolean(c.callLogged) || isVerified || isHandedOver;
    const step2Done = isVerified || isHandedOver;
    const step3Done = isHandedOver;

    return (
      <article
        key={c.id}
        ref={(el) => {
          if (el) caseRefs.current[c.id] = el;
        }}
        onClick={() => setFocusedCaseId(c.id)}
        className={`rounded-2xl border bg-white p-4 shadow-xs transition ${
          isFocused
            ? 'border-zinc-900 ring-1 ring-zinc-900/10'
            : 'border-zinc-200/90'
        }`}
      >
        {/* Case Header */}
        <div className="mb-3.5 flex items-start justify-between gap-2.5 border-b border-zinc-100 pb-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="rounded-md border border-zinc-200/80 bg-[#F4F4F5] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-600">
                {c.id}
              </span>
              <span className="text-[10.5px] font-semibold uppercase tracking-wide text-zinc-400">
                Matched Case
              </span>
            </div>
            <h3 className="mt-1 truncate text-[14.5px] font-semibold text-zinc-900">
              {c.lostItem?.title || c.foundItem?.title || 'Matched Item'}
            </h3>
          </div>
          <span
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-semibold ${statusMeta.cls}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotCls}`} />
            {statusMeta.label}
          </span>
        </div>

        {/* 2-Party Matched Complaint Comparison */}
        <div className="grid grid-cols-1 gap-0 md:grid-cols-2 md:gap-3">
          <div className="md:order-1">
            <ComplaintCard
              partyTag="Person A"
              roleLabel="Found Request"
              badgeCls="border-emerald-200 bg-emerald-50 text-emerald-700"
              item={c.foundItem}
              fallbackReporter="Person A"
            />
          </div>

          {/* Match Confidence Pill Connector */}
          <div className="relative flex flex-col items-center py-1 md:order-3 md:col-span-2 md:py-0">
            <div className="h-2.5 w-px bg-zinc-200 md:hidden" />
            <div className="w-full rounded-xl border border-zinc-200/90 bg-white px-3 py-2.5 shadow-2xs">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-zinc-900">
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-zinc-700" />
                  AI Match Confidence
                </span>
                <span className="rounded-full bg-[#18181B] px-2.5 py-0.5 text-[10.5px] font-semibold text-white">
                  {c.confidence ?? 0}% Match
                </span>
              </div>
              {c.matchReason && (
                <p className="mt-1.5 text-[11.5px] leading-snug text-zinc-600">
                  {c.matchReason}
                </p>
              )}
            </div>
            <div className="h-2.5 w-px bg-zinc-200 md:hidden" />
          </div>

          <div className="md:order-2">
            <ComplaintCard
              partyTag="Person B"
              roleLabel="Lost Report"
              badgeCls="border-sky-200 bg-sky-50 text-sky-800"
              item={c.lostItem}
              fallbackReporter="Person B"
            />
          </div>
        </div>

        {/* Tactile 3-Step Executive Action Bar */}
        <div className="mt-4 border-t border-zinc-100 pt-3.5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Executive Verification Flow
            </span>
            <div className="flex items-center gap-1 text-[10.5px] font-semibold text-zinc-400">
              <span className={step1Done ? 'text-emerald-600' : 'text-zinc-900'}>
                1
              </span>
              <span className="text-zinc-300">→</span>
              <span
                className={
                  step2Done
                    ? 'text-emerald-600'
                    : step1Done
                    ? 'text-zinc-900'
                    : 'text-zinc-400'
                }
              >
                2
              </span>
              <span className="text-zinc-300">→</span>
              <span
                className={
                  step3Done
                    ? 'text-emerald-600'
                    : isVerified
                    ? 'text-zinc-900'
                    : 'text-zinc-400'
                }
              >
                3
              </span>
            </div>
          </div>

          <div className="space-y-2.5">
            {/* Step 1: Call Parties */}
            <div
              className={`rounded-xl border p-2.5 transition ${
                c.callLogged
                  ? 'border-emerald-200/80 bg-emerald-50/45'
                  : 'border-zinc-200/80 bg-[#F4F4F5]/75'
              }`}
            >
              <div className="flex items-center justify-between gap-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <StepBadge
                    stepNumber={1}
                    done={Boolean(c.callLogged)}
                    active={!c.callLogged && !isHandedOver}
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-zinc-900">
                      1. Call Parties
                    </p>
                    <p className="truncate text-[10.5px] text-zinc-500">
                      {c.callLogged
                        ? `Logged ${c.callTimestamp || 'now'} · ${foundReporter} & ${lostReporter}`
                        : `Confirm details with ${foundReporter} & ${lostReporter}`}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isHandedOver}
                  onClick={(e) => {
                    e.stopPropagation();
                    onCallParties?.(c.id);
                  }}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-[11px] font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer ${
                    c.callLogged
                      ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100/70'
                      : 'bg-[#18181B] text-white shadow-2xs hover:bg-[#27272A]'
                  }`}
                >
                  <PhoneCall className="h-3.5 w-3.5 shrink-0" />
                  <span>{c.callLogged ? 'Call Logged ✓' : 'Call Parties'}</span>
                </button>
              </div>
            </div>

            {/* Step 2: Verify Match */}
            <div
              className={`rounded-xl border p-2.5 transition ${
                step2Done
                  ? 'border-emerald-200/80 bg-emerald-50/45'
                  : 'border-zinc-200/80 bg-[#F4F4F5]/75'
              }`}
            >
              <div className="flex items-center justify-between gap-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <StepBadge
                    stepNumber={2}
                    done={step2Done}
                    active={!step2Done}
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-zinc-900">
                      2. Verify Match
                    </p>
                    <p className="truncate text-[10.5px] text-zinc-500">
                      {step2Done
                        ? `Parties notified${c.verifiedAt ? ` · ${c.verifiedAt}` : ''}`
                        : 'Generate pickup code & notify both parties'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isVerified || isHandedOver}
                  onClick={(e) => {
                    e.stopPropagation();
                    onVerifyCase?.(c.id);
                  }}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-[11px] font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed cursor-pointer ${
                    step2Done
                      ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'bg-[#18181B] text-white shadow-2xs hover:bg-[#27272A]'
                  }`}
                >
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                  <span>{step2Done ? 'Match Verified' : 'Verify Match'}</span>
                </button>
              </div>

              {step2Done && c.handoffCode && (
                <div className="mt-2 flex items-center justify-between rounded-lg border border-zinc-200/90 bg-white px-2.5 py-1.5">
                  <span className="text-[10.5px] font-semibold text-zinc-600">
                    Issued Handoff Code
                  </span>
                  <span className="font-mono text-xs font-bold tracking-wider text-zinc-900">
                    {c.handoffCode}
                  </span>
                </div>
              )}
            </div>

            {/* Step 3: Mark Handed Over & Update */}
            <div
              className={`rounded-xl border p-2.5 transition ${
                isHandedOver
                  ? 'border-emerald-200 bg-emerald-50/75'
                  : isVerified
                  ? 'border-zinc-300 bg-[#F4F4F5]/90'
                  : 'border-zinc-200/80 bg-[#F4F4F5]/55'
              }`}
            >
              <div className="mb-2 flex items-center gap-2.5">
                <StepBadge
                  stepNumber={3}
                  done={isHandedOver}
                  active={isVerified}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-zinc-900">
                    3. Mark Handed Over &amp; Update
                  </p>
                  <p className="text-[10.5px] text-zinc-500">
                    {isHandedOver
                      ? `Completed & synced at ${c.handedOverAt || 'Completed'}`
                      : isVerified
                      ? 'Ready to finalize physical handover and close case'
                      : 'Complete Step 2 (Verify Match) to unlock handover'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={!isVerified}
                onClick={(e) => {
                  e.stopPropagation();
                  onHandoverCase?.(c.id);
                }}
                className={`flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-semibold transition active:scale-[0.99] ${
                  isVerified
                    ? 'bg-[#18181B] text-white shadow-2xs hover:bg-[#27272A] cursor-pointer'
                    : isHandedOver
                    ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 cursor-not-allowed'
                    : 'border border-zinc-200 bg-[#F4F4F5] text-zinc-400 cursor-not-allowed'
                }`}
              >
                {isHandedOver ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                ) : (
                  <PackageCheck className="h-4 w-4 shrink-0" />
                )}
                <span>
                  {isHandedOver
                    ? 'Handed Over & Updated'
                    : 'Mark Handed Over & Update'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="w-full space-y-3.5 md:mx-auto md:max-w-3xl">
      {/* Header Card: My Activity & Executive Desk */}
      <section className="rounded-2xl border border-zinc-200/90 bg-white p-4 shadow-xs">
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onBack}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-zinc-200/90 bg-[#F4F4F5] text-zinc-700 transition hover:bg-zinc-200/70 active:scale-95 cursor-pointer"
              aria-label="Back to main view"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#18181B] text-white">
              <ShieldCheck className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-[15.5px] font-semibold tracking-tight text-zinc-900">
                My Activity &amp; Executive Desk
              </h2>
              <p className="text-[11px] leading-snug text-zinc-500">
                Verify matched reports, call parties &amp; confirm handoff
              </p>
            </div>
          </div>

          {unreadNotifCount > 0 && (
            <span className="shrink-0 rounded-full bg-[#18181B] px-2.5 py-0.5 text-[10px] font-semibold text-white shadow-2xs">
              {unreadNotifCount} new
            </span>
          )}
        </div>

        {/* Summary Metric Pills */}
        <div className="mt-3.5 grid grid-cols-3 gap-2 border-t border-zinc-100 pt-3">
          <div className="flex items-center justify-between rounded-xl border border-amber-200/90 bg-amber-50/70 px-2.5 py-2">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wide text-amber-800/80">
                Pending
              </p>
              <p className="text-[15px] font-bold leading-tight text-amber-800">
                {counts.pending}
              </p>
            </div>
            <span className="h-2 w-2 rounded-full bg-amber-500" />
          </div>

          <div className="flex items-center justify-between rounded-xl border border-sky-200/90 bg-sky-50/70 px-2.5 py-2">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wide text-sky-800/80">
                Verified
              </p>
              <p className="text-[15px] font-bold leading-tight text-sky-800">
                {counts.verified}
              </p>
            </div>
            <span className="h-2 w-2 rounded-full bg-sky-500" />
          </div>

          <div className="flex items-center justify-between rounded-xl border border-emerald-200/90 bg-emerald-50/70 px-2.5 py-2">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-800/80">
                Handed Over
              </p>
              <p className="text-[15px] font-bold leading-tight text-emerald-700">
                {counts.handedOver}
              </p>
            </div>
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
          </div>
        </div>
      </section>

      {/* 1. Executive Notification Alerts */}
      <section className="rounded-2xl border border-zinc-200/90 bg-white p-4 shadow-xs">
        <div className="mb-3 flex items-center justify-between gap-2 border-b border-zinc-100 pb-2.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-zinc-200/80 bg-[#F4F4F5] text-zinc-900">
              <Bell className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-[13px] font-semibold text-zinc-900">
                Executive Notification Alerts
              </h3>
              <p className="text-[11px] text-zinc-500">
                Tap an alert to focus &amp; inspect the matched case
              </p>
            </div>
          </div>
          {unreadNotifCount > 0 && (
            <span className="shrink-0 rounded-full bg-[#18181B] px-2.5 py-0.5 text-[10px] font-semibold text-white">
              {unreadNotifCount} unread
            </span>
          )}
        </div>

        {executiveNotifications.length === 0 ? (
          <p className="rounded-xl border border-dashed border-zinc-200 bg-[#F4F4F5]/75 p-3.5 text-center text-[11.5px] text-zinc-500">
            No executive match alerts yet. Alerts appear automatically when Lost &amp; Found reports match.
          </p>
        ) : (
          <div className="space-y-2">
            {executiveNotifications.map((notif) => {
              const isFocused = notif.caseId && notif.caseId === focusedCaseId;
              return (
                <button
                  key={notif.id}
                  type="button"
                  onClick={() => handleFocusNotification(notif)}
                  className={`w-full rounded-xl border p-3 text-left transition cursor-pointer ${
                    notif.unread
                      ? 'border-zinc-300 bg-[#F4F4F5]'
                      : 'border-zinc-200/80 bg-white hover:bg-zinc-50'
                  } ${
                    isFocused
                      ? 'border-zinc-900 ring-1 ring-zinc-900/15 shadow-2xs'
                      : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {notif.unread && (
                        <span
                          className="h-2 w-2 shrink-0 rounded-full bg-[#18181B]"
                          aria-label="Unread alert"
                        />
                      )}
                      <span className="text-xs font-semibold text-zinc-900">
                        {notif.title}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {isFocused && (
                        <span className="rounded-full bg-[#18181B] px-2 py-0.5 text-[9.5px] font-semibold text-white">
                          Focused
                        </span>
                      )}
                      <span className="text-[10px] font-medium text-zinc-400">
                        {notif.timestamp}
                      </span>
                    </div>
                  </div>
                  <p className="mt-1.5 text-[11.5px] leading-snug text-zinc-600">
                    {notif.message}
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* 2. Matched Cases + 3. Tactile 3-Step Executive Action Bar */}
      <section className="space-y-3.5">
        {sortedCases.length === 0 ? (
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-6 text-center shadow-xs">
            <div className="mx-auto mb-2.5 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F4F4F5] text-zinc-900">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <p className="text-[13px] font-semibold text-zinc-900">
              No matched cases to verify
            </p>
            <p className="mt-1 text-[11.5px] text-zinc-500">
              When AI detects a match between a Found and Lost report, the case will appear here.
            </p>
          </div>
        ) : (
          <>
            {activeCases.map((c) => renderCaseCard(c))}

            {solvedCases.length > 0 && (
              <div className="space-y-3.5">
                <div
                  className={`flex items-center gap-2.5 ${
                    activeCases.length > 0 ? 'pt-2' : 'pt-0.5'
                  }`}
                >
                  <div className="h-px flex-1 bg-zinc-200/80" />
                  <span className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-zinc-400">
                    <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                    Solved &amp; Handed Over
                  </span>
                  <span className="rounded-full border border-emerald-200/80 bg-emerald-50 px-1.5 py-0.5 text-[9.5px] font-semibold text-emerald-700">
                    {solvedCases.length}
                  </span>
                  <div className="h-px flex-1 bg-zinc-200/80" />
                </div>
                {solvedCases.map((c) => renderCaseCard(c))}
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
