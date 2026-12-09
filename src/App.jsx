import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Bell,
  Check,
  CheckCircle2,
  Clock,
  HelpCircle,
  Image as ImageIcon,
  LayoutGrid,
  Loader2,
  LogIn,
  LogOut,
  MapPin,
  PackagePlus,
  PhoneCall,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Ticket,
  User,
  X,
} from 'lucide-react';
import {
  CATEGORIES,
  EXECUTIVE_STATUSES,
  INITIAL_ACCOUNTS,
  INITIAL_EXECUTIVE_CASES,
  INITIAL_EXECUTIVE_NOTIFICATIONS,
  INITIAL_FOUND_ITEMS,
  INITIAL_LOST_ITEMS,
  INITIAL_NOTIFICATIONS,
  createExecutiveCase,
  createExecutiveNotification,
} from './data/seedData';
import {
  detectMatchesWithAI,
  evaluateOwnershipAnswers,
  generateVerificationQuestions,
} from './services/geminiDetective';
import {
  createFoundItem,
  createLostItem,
  fetchBootstrap,
  handoverExecutiveCase,
  logExecutiveCall,
  loginAccount,
  markNotificationsRead,
  registerAccount,
  syncMatches,
  verifyExecutiveCase,
  verifyLostItemOwnership,
} from './services/apiClient';
import AuthView from './components/AuthView';
import ExecutivePanel from './components/ExecutivePanel';
import MyActivityView from './components/MyActivityView';
import ReportItemForm from './components/ReportItemForm';
import brandLogo from './assets/brand-logo.jpg';

const STATUS_BADGE = {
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

const HOW_IT_WORKS_STEPS = [
  {
    step: 1,
    title: 'Report Lost or Found',
    desc: 'Submit lost or found details, photos, location, and private ownership clues through one streamlined form.',
    icon: PackagePlus,
  },
  {
    step: 2,
    title: 'Local Pre-filter & Gemini AI Match',
    desc: 'Category, time, and location filters narrow candidates locally before Gemini AI scores visual and text similarity.',
    icon: Sparkles,
  },
  {
    step: 3,
    title: 'Executive Alert & Verification Call',
    desc: 'The Executive Desk reviews the paired reports, verifies ownership details with both parties, and issues a pickup code.',
    icon: PhoneCall,
  },
  {
    step: 4,
    title: 'Confirmed Handover & Status Update',
    desc: 'Present the handoff code at the desk to complete pickup and sync confirmed recovery across every view.',
    icon: ShieldCheck,
  },
];

const isLostItemSolved = (item) =>
  item?.status === 'recovered' ||
  item?.executiveStatus === EXECUTIVE_STATUSES.HANDED_OVER;

const getLostItemSortRank = (item) => {
  if (isLostItemSolved(item)) return 2;
  if (item?.status === 'potential_match') return 0;
  return 1;
};

const formatNowTime = () =>
  new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

const INITIAL_ACTIVITY_LOGS = [
  {
    id: 'act-init-b-match',
    ownerUsername: 'person_b',
    type: 'match',
    title: 'Potential Match Found!',
    message:
      '96% match detected for Sony WH-1000XM5 Headphones (Black) near Campus Library, 2nd floor.',
    timestamp: 'Just now',
    itemId: 'lost-1',
    unread: true,
  },
  {
    id: 'act-init-b-report',
    ownerUsername: 'person_b',
    type: 'report',
    title: 'Lost Report Submitted',
    message:
      'Reported Sony WH-1000XM5 Headphones (Black) missing near Campus Library, 2nd floor.',
    timestamp: 'Today, 10:15 AM',
    itemId: 'lost-1',
    unread: false,
  },
  {
    id: 'act-init-a-match',
    ownerUsername: 'person_a',
    type: 'match',
    title: 'Found Item Matched!',
    message:
      'Your found report (Black Over-Ear Sony Headphones) matched a missing item report (96%). Pending Executive verification.',
    timestamp: 'Just now',
    itemId: 'found-1',
    unread: true,
  },
  {
    id: 'act-init-a-report',
    ownerUsername: 'person_a',
    type: 'report',
    title: 'Found Report Submitted',
    message:
      'Logged Black Over-Ear Sony Headphones found at Campus Library, 2nd floor.',
    timestamp: 'Today, 11:30 AM',
    itemId: 'found-1',
    unread: false,
  },
];

const SEED_USER_NOTIFICATIONS = [
  ...INITIAL_NOTIFICATIONS,
  {
    id: 'notif-init-person-a',
    ownerUsername: 'person_a',
    lostItemId: 'lost-1',
    foundItemId: 'found-1',
    title: 'Found Item Matched!',
    message:
      'Your found Black Over-Ear Sony Headphones matched a missing report (96%). Pending Executive verification.',
    timestamp: 'Just now',
    unread: true,
    type: 'match',
  },
];

export default function App() {
  const [accounts, setAccounts] = useState(INITIAL_ACCOUNTS);
  const [currentUser, setCurrentUser] = useState(null);

  const [lostItems, setLostItems] = useState(INITIAL_LOST_ITEMS);
  const [foundItems, setFoundItems] = useState(INITIAL_FOUND_ITEMS);
  const [notifications, setNotifications] = useState(SEED_USER_NOTIFICATIONS);
  const [activityLogs, setActivityLogs] = useState(INITIAL_ACTIVITY_LOGS);
  const [executiveCases, setExecutiveCases] = useState(INITIAL_EXECUTIVE_CASES);
  const [executiveNotifications, setExecutiveNotifications] = useState(
    INITIAL_EXECUTIVE_NOTIFICATIONS
  );

  const [apiKey, setApiKey] = useState('');
  const [demoMode, setDemoMode] = useState(true);
  const [searchBarOpen, setSearchBarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showApiKeyFooter, setShowApiKeyFooter] = useState(false);

  const [activeView, setActiveView] = useState('browse'); // 'how_it_works' | 'browse' | 'report' | 'activity' | 'auth'
  const [pendingRedirect, setPendingRedirect] = useState(null); // null | { view: 'report', reportType: 'lost' | 'found' } | { view: 'activity' } | { view: 'browse' }
  const [reportInitialType, setReportInitialType] = useState('found'); // 'lost' | 'found'
  const [bellOpen, setBellOpen] = useState(false);
  const [selectedLostId, setSelectedLostId] = useState(null);
  const [showVerification, setShowVerification] = useState(false);
  const [pendingScrollToVerification, setPendingScrollToVerification] =
    useState(false);

  const [questions, setQuestions] = useState(
    INITIAL_LOST_ITEMS[0].privateDetails.defaultQuestions
  );
  const [answers, setAnswers] = useState(['', '']);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [verificationResult, setVerificationResult] = useState(null);

  const [submittingReport, setSubmittingReport] = useState(false);
  const [authError, setAuthError] = useState('');

  const bellRef = useRef(null);
  const searchInputRef = useRef(null);
  const verificationPanelRef = useRef(null);
  const dbSyncedRef = useRef(false);

  const isExecutive = currentUser?.role === 'executive';

  const myLostItems = useMemo(() => {
    if (!currentUser || isExecutive) return [];
    return lostItems.filter(
      (item) => item.ownerUsername === currentUser.username
    );
  }, [lostItems, currentUser, isExecutive]);

  const myFoundItems = useMemo(() => {
    if (!currentUser || isExecutive) return [];
    return foundItems.filter(
      (item) => item.ownerUsername === currentUser.username
    );
  }, [foundItems, currentUser, isExecutive]);

  const myActivityLog = useMemo(() => {
    if (!currentUser || isExecutive) return [];
    return activityLogs.filter(
      (entry) => entry.ownerUsername === currentUser.username
    );
  }, [activityLogs, currentUser, isExecutive]);

  const myNotifications = useMemo(() => {
    if (!currentUser || isExecutive) return [];
    return notifications.filter(
      (n) => n.ownerUsername === currentUser.username
    );
  }, [notifications, currentUser, isExecutive]);

  const unreadUserCount = useMemo(
    () => myNotifications.filter((n) => n.unread).length,
    [myNotifications]
  );

  const unreadExecCount = useMemo(
    () => executiveNotifications.filter((n) => n.unread).length,
    [executiveNotifications]
  );

  const totalUnreadBellCount = isExecutive ? unreadExecCount : unreadUserCount;

  const pendingExecCount = useMemo(
    () =>
      executiveCases.filter((c) => c.status !== EXECUTIVE_STATUSES.HANDED_OVER)
        .length,
    [executiveCases]
  );

  const selectedLostItem = useMemo(
    () => lostItems.find((item) => item.id === selectedLostId) || null,
    [lostItems, selectedLostId]
  );

  const matchedFoundItem = useMemo(() => {
    if (!selectedLostItem?.matchedFoundId) return null;
    return foundItems.find((f) => f.id === selectedLostItem.matchedFoundId) || null;
  }, [selectedLostItem, foundItems]);

  const filteredLostItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const matched = !query
      ? lostItems
      : lostItems.filter((item) =>
          [
            item.title,
            item.description,
            item.category,
            item.location,
            item.reporterName,
          ].some((field) => field && String(field).toLowerCase().includes(query))
        );
    return [...matched].sort(
      (a, b) => getLostItemSortRank(a) - getLostItemSortRank(b)
    );
  }, [lostItems, searchQuery]);

  const activeLostItems = useMemo(
    () => filteredLostItems.filter((item) => !isLostItemSolved(item)),
    [filteredLostItems]
  );

  const solvedLostItems = useMemo(
    () => filteredLostItems.filter((item) => isLostItemSolved(item)),
    [filteredLostItems]
  );

  useEffect(() => {
    if (searchBarOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [searchBarOpen]);

  useEffect(() => {
    const handleOutside = (e) => {
      if (bellOpen && bellRef.current && !bellRef.current.contains(e.target)) {
        setBellOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [bellOpen]);

  const navigateAfterAuth = () => {
    const target = pendingRedirect;
    setPendingRedirect(null);
    if (target?.view === 'report') {
      setReportInitialType(target.reportType === 'lost' ? 'lost' : 'found');
      setActiveView('report');
    } else if (target?.view === 'activity') {
      setActiveView('activity');
    } else {
      setActiveView('browse');
    }
  };

  const upsertAccountCache = (user, password) => {
    if (!user?.username) return;
    setAccounts((prev) => {
      const targetLower = user.username.toLowerCase();
      const exists = prev.some((acc) => acc.username?.toLowerCase() === targetLower);
      if (exists) {
        return prev.map((acc) =>
          acc.username?.toLowerCase() === targetLower
            ? { ...acc, ...user, password: password ?? acc.password }
            : acc
        );
      }
      return [...prev, { ...user, password: password ?? '' }];
    });
  };

  const handleLogin = async ({ username, password }) => {
    setAuthError('');
    const res = await loginAccount({ username, password });

    if (res?.ok && res.user) {
      upsertAccountCache(res.user, password);
      setCurrentUser(res.user);
      setBellOpen(false);
      setSearchBarOpen(false);
      navigateAfterAuth();
      return { ok: true };
    }

    if (res?.offline) {
      const cleanUsername = (username || '').trim().toLowerCase();
      const matched = accounts.find(
        (acc) =>
          acc.username?.toLowerCase() === cleanUsername &&
          acc.password === password
      );
      if (!matched) {
        const errMsg = 'Invalid username or password.';
        setAuthError(errMsg);
        return { ok: false, error: errMsg };
      }
      setCurrentUser(matched);
      setBellOpen(false);
      setSearchBarOpen(false);
      navigateAfterAuth();
      return { ok: true };
    }

    const errMsg = res?.error || 'Invalid username or password.';
    setAuthError(errMsg);
    return { ok: false, error: errMsg };
  };

  const handleRegister = async ({ username, password, displayName, phone }) => {
    setAuthError('');
    const cleanUsername = (username || '').trim();
    if (!cleanUsername || /\s/.test(cleanUsername) || cleanUsername.length < 2) {
      const errMsg = 'Username must be at least 2 characters with no spaces.';
      setAuthError(errMsg);
      return { ok: false, error: errMsg };
    }
    if (!password || password.length < 4) {
      const errMsg = 'Password must be at least 4 characters.';
      setAuthError(errMsg);
      return { ok: false, error: errMsg };
    }

    const res = await registerAccount({
      username: cleanUsername,
      password,
      displayName,
      phone,
    });

    if (res?.ok && res.user) {
      upsertAccountCache(res.user, password);
      setCurrentUser(res.user);
      setBellOpen(false);
      setSearchBarOpen(false);
      navigateAfterAuth();
      return { ok: true };
    }

    if (res?.offline) {
      const exists = accounts.some(
        (acc) => acc.username?.toLowerCase() === cleanUsername.toLowerCase()
      );
      if (exists) {
        const errMsg = `Username "@${cleanUsername}" is already taken. Sign in instead.`;
        setAuthError(errMsg);
        return { ok: false, error: errMsg };
      }
      const newAccount = {
        username: cleanUsername,
        password,
        displayName: (displayName || '').trim() || cleanUsername,
        phone: (phone || '').trim() || '',
        role: 'user',
      };
      setAccounts((prev) => [...prev, newAccount]);
      setCurrentUser(newAccount);
      setBellOpen(false);
      setSearchBarOpen(false);
      navigateAfterAuth();
      return { ok: true };
    }

    const errMsg =
      res?.error || 'Could not create account. Please try again.';
    setAuthError(errMsg);
    return { ok: false, error: errMsg };
  };

  const handleSignOut = () => {
    setCurrentUser(null);
    setAuthError('');
    setPendingRedirect(null);
    setBellOpen(false);
    setSearchBarOpen(false);
    setSearchQuery('');
    setVerificationResult(null);
    if (
      activeView === 'activity' ||
      activeView === 'report' ||
      activeView === 'auth'
    ) {
      setActiveView('browse');
    }
  };

  useEffect(() => {
    if (
      !pendingScrollToVerification ||
      activeView !== 'browse' ||
      !showVerification
    ) {
      return;
    }
    const frameId = requestAnimationFrame(() => {
      verificationPanelRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
      setPendingScrollToVerification(false);
    });
    return () => cancelAnimationFrame(frameId);
  }, [pendingScrollToVerification, activeView, showVerification, selectedLostId]);

  const handleVerifyNowClick = () => {
    if (activeView !== 'browse') {
      setActiveView('browse');
    }
    setSearchBarOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setTimeout(() => {
      searchInputRef.current?.focus();
    }, 60);
  };

  const handleSelectLostItem = async (item) => {
    setBellOpen(false);
    if (activeView === 'browse' && selectedLostId === item.id && showVerification) {
      return;
    }

    setActiveView('browse');
    setSelectedLostId(item.id);
    setShowVerification(true);
    setVerificationResult(null);
    setAnswers(['', '']);

    setLoadingQuestions(true);
    const pairedFound = foundItems.find((f) => f.id === item.matchedFoundId) || null;
    const res = await generateVerificationQuestions({
      lostItem: item,
      foundItem: pairedFound,
      apiKey,
      demoMode,
    });
    setQuestions(res.questions);
    setLoadingQuestions(false);
  };

  const applyMatchesToState = (
    matches,
    currentLostItems = lostItems,
    currentFoundItems = foundItems
  ) => {
    if (!matches.length) return null;

    const matchByLostId = new Map();
    for (const m of matches) {
      const existing = matchByLostId.get(m.lostId);
      if (!existing || m.confidence > existing.confidence) {
        matchByLostId.set(m.lostId, m);
      }
    }
    const topMatches = Array.from(matchByLostId.values());
    const matchedFoundIds = new Set(topMatches.map((m) => m.foundId));

    const prevMatchedPairs = new Set(
      currentLostItems
        .filter((l) => l.status !== 'searching' && l.matchedFoundId)
        .map((l) => `${l.id}:${l.matchedFoundId}`)
    );

    const lostUpdates = [];
    const updatedLostList = currentLostItems.map((lost) => {
      const hit = matchByLostId.get(lost.id);
      if (!hit || lost.status === 'recovered') return lost;
      if (lost.status === 'potential_match' && lost.matchedFoundId === hit.foundId) {
        return lost;
      }
      const nextExecStatus =
        lost.executiveStatus && lost.executiveStatus !== EXECUTIVE_STATUSES.NONE
          ? lost.executiveStatus
          : EXECUTIVE_STATUSES.PENDING_VERIFICATION;
      const updated = {
        ...lost,
        status: 'potential_match',
        matchedFoundId: hit.foundId,
        matchConfidence: hit.confidence,
        matchSummary: hit.reason,
        executiveStatus: nextExecStatus,
      };
      lostUpdates.push({
        id: updated.id,
        status: updated.status,
        matchedFoundId: updated.matchedFoundId,
        matchConfidence: updated.matchConfidence,
        matchSummary: updated.matchSummary,
        executiveStatus: updated.executiveStatus,
      });
      return updated;
    });

    const foundUpdates = [];
    const updatedFoundList = currentFoundItems.map((found) => {
      if (!matchedFoundIds.has(found.id)) return found;
      const nextExecStatus =
        found.executiveStatus && found.executiveStatus !== EXECUTIVE_STATUSES.NONE
          ? found.executiveStatus
          : EXECUTIVE_STATUSES.PENDING_VERIFICATION;
      if (found.executiveStatus !== nextExecStatus) {
        foundUpdates.push({
          id: found.id,
          executiveStatus: nextExecStatus,
        });
      }
      return {
        ...found,
        executiveStatus: nextExecStatus,
      };
    });

    setLostItems(updatedLostList);
    setFoundItems(updatedFoundList);

    const newMatches = [];
    const newNotifs = [];
    const newLogs = [];
    const newExecCases = [];
    const newExecNotifs = [];

    for (const hit of topMatches) {
      const lost = updatedLostList.find((l) => l.id === hit.lostId);
      const found = updatedFoundList.find((f) => f.id === hit.foundId);
      if (!lost || !found || lost.status === 'recovered') continue;
      if (prevMatchedPairs.has(`${lost.id}:${found.id}`)) continue;

      newMatches.push(hit);

      if (lost.ownerUsername) {
        newNotifs.push({
          id: `notif-${Date.now()}-${lost.ownerUsername}-${hit.lostId}-${hit.foundId}`,
          ownerUsername: lost.ownerUsername,
          lostItemId: hit.lostId,
          foundItemId: hit.foundId,
          title: 'Potential Match Found!',
          message: `Likely match (${hit.confidence}%) for ${lost.title} near ${
            found.location || lost.location
          }.`,
          timestamp: 'Just now',
          unread: true,
          type: 'match',
        });

        newLogs.push({
          id: `act-match-${lost.ownerUsername}-${hit.lostId}-${hit.foundId}`,
          ownerUsername: lost.ownerUsername,
          type: 'match',
          title: 'Potential Match Found!',
          message: `AI detected a ${hit.confidence}% match for ${lost.title} near ${
            found.location || lost.location
          }.`,
          timestamp: 'Just now',
          itemId: lost.id,
          unread: true,
        });
      }

      if (found.ownerUsername) {
        newNotifs.push({
          id: `notif-${Date.now()}-${found.ownerUsername}-${hit.lostId}-${hit.foundId}`,
          ownerUsername: found.ownerUsername,
          lostItemId: hit.lostId,
          foundItemId: hit.foundId,
          title: 'Found Item Matched!',
          message: `Your found ${found.title} matched a missing report (${hit.confidence}%). Pending Executive verification.`,
          timestamp: 'Just now',
          unread: true,
          type: 'match',
        });

        newLogs.push({
          id: `act-match-${found.ownerUsername}-${hit.lostId}-${hit.foundId}`,
          ownerUsername: found.ownerUsername,
          type: 'match',
          title: 'Found Item Matched!',
          message: `Your found ${found.title} matched a missing report (${hit.confidence}%). Sent to Executive Desk.`,
          timestamp: 'Just now',
          itemId: found.id,
          unread: true,
        });
      }

      const caseId = `case-${lost.id}-${found.id}`;
      const execCase = createExecutiveCase({
        id: caseId,
        lostItem: lost,
        foundItem: found,
        confidence: hit.confidence,
        matchReason: hit.reason,
      });
      newExecCases.push(execCase);
      newExecNotifs.push(
        createExecutiveNotification({
          caseId,
          lostItem: lost,
          foundItem: found,
          confidence: hit.confidence,
        })
      );
    }

    if (newNotifs.length) {
      setNotifications((prev) => {
        const existingKeys = new Set(
          prev.map((n) => `${n.ownerUsername || ''}:${n.lostItemId}:${n.foundItemId}`)
        );
        const fresh = newNotifs.filter(
          (n) =>
            !existingKeys.has(
              `${n.ownerUsername || ''}:${n.lostItemId}:${n.foundItemId}`
            )
        );
        return [...fresh, ...prev];
      });
    }

    if (newLogs.length) {
      setActivityLogs((prev) => {
        const existingIds = new Set(prev.map((entry) => entry.id));
        const fresh = newLogs.filter((entry) => !existingIds.has(entry.id));
        return fresh.length ? [...fresh, ...prev] : prev;
      });
    }

    if (newExecCases.length) {
      setExecutiveCases((prev) => {
        const existingPairs = new Set(
          prev.map((c) => `${c.lostItem?.id}:${c.foundItem?.id}`)
        );
        const freshCases = newExecCases.filter((c) => {
          const pairKey = `${c.lostItem?.id}:${c.foundItem?.id}`;
          if (existingPairs.has(pairKey)) return false;
          existingPairs.add(pairKey);
          return true;
        });
        return [...freshCases, ...prev];
      });

      setExecutiveNotifications((prev) => {
        const existingCaseIds = new Set(prev.map((n) => n.caseId));
        const freshNotifs = newExecNotifs.filter(
          (n) => !existingCaseIds.has(n.caseId)
        );
        return [...freshNotifs, ...prev];
      });
    }

    if (
      !newMatches.length &&
      !lostUpdates.length &&
      !foundUpdates.length &&
      !newExecCases.length &&
      !newNotifs.length &&
      !newExecNotifs.length &&
      !newLogs.length
    ) {
      return null;
    }

    return {
      matches: newMatches,
      lostUpdates,
      foundUpdates,
      executiveCases: newExecCases,
      notifications: newNotifs,
      executiveNotifications: newExecNotifs,
      activityLogs: newLogs,
    };
  };

  useEffect(() => {
    let cancelled = false;

    const runInitialAutonomousMatch = async () => {
      let initialLost = INITIAL_LOST_ITEMS;
      let initialFound = INITIAL_FOUND_ITEMS;

      const bootRes = await fetchBootstrap();
      if (cancelled) return;

      const bootData = bootRes?.data || bootRes;
      if (bootRes?.ok && bootData && Array.isArray(bootData.lostItems)) {
        dbSyncedRef.current = true;
        initialLost = bootData.lostItems;
        initialFound = Array.isArray(bootData.foundItems)
          ? bootData.foundItems
          : INITIAL_FOUND_ITEMS;

        setLostItems(initialLost);
        setFoundItems(initialFound);
        if (Array.isArray(bootData.notifications)) {
          setNotifications(bootData.notifications);
        }
        if (Array.isArray(bootData.executiveCases)) {
          setExecutiveCases(bootData.executiveCases);
        }
        if (Array.isArray(bootData.executiveNotifications)) {
          setExecutiveNotifications(bootData.executiveNotifications);
        }
        if (Array.isArray(bootData.activityLogs)) {
          setActivityLogs(bootData.activityLogs);
        }
      }

      const result = await detectMatchesWithAI({
        lostItems: initialLost,
        foundItems: initialFound,
        apiKey,
        demoMode,
      });

      if (cancelled) return;

      const syncPayload = applyMatchesToState(
        result.matches,
        initialLost,
        initialFound
      );
      if (syncPayload) {
        void syncMatches(syncPayload);
      }
    };

    runInitialAutonomousMatch();

    return () => {
      cancelled = true;
    };
  }, []);

  const handleVerifyOwnership = async (e) => {
    e.preventDefault();
    if (!selectedLostItem) return;

    setEvaluating(true);
    setVerificationResult(null);

    if (demoMode || !apiKey.trim()) {
      await new Promise((r) => setTimeout(r, 600));
    }

    const res = await evaluateOwnershipAnswers({
      lostItem: selectedLostItem,
      foundItem: matchedFoundItem,
      questions,
      answers,
      apiKey,
      demoMode,
    });

    setVerificationResult(res);
    setEvaluating(false);

    if (res.verified) {
      const code =
        selectedLostItem.handoffCode || `RCV-${Math.floor(1000 + Math.random() * 9000)}`;
      const verifiedAt = formatNowTime();

      setLostItems((prev) =>
        prev.map((item) =>
          item.id === selectedLostItem.id
            ? {
                ...item,
                status: 'recovered',
                handoffCode: code,
                executiveStatus:
                  item.executiveStatus === EXECUTIVE_STATUSES.HANDED_OVER
                    ? EXECUTIVE_STATUSES.HANDED_OVER
                    : EXECUTIVE_STATUSES.VERIFIED,
              }
            : item
        )
      );

      if (matchedFoundItem) {
        setFoundItems((prev) =>
          prev.map((item) =>
            item.id === matchedFoundItem.id
              ? {
                  ...item,
                  executiveStatus:
                    item.executiveStatus === EXECUTIVE_STATUSES.HANDED_OVER
                      ? EXECUTIVE_STATUSES.HANDED_OVER
                      : EXECUTIVE_STATUSES.VERIFIED,
                }
              : item
          )
        );
      }

      setExecutiveCases((prev) =>
        prev.map((c) => {
          if (c.lostItem?.id !== selectedLostItem.id) return c;
          const nextStatus =
            c.status === EXECUTIVE_STATUSES.HANDED_OVER
              ? EXECUTIVE_STATUSES.HANDED_OVER
              : EXECUTIVE_STATUSES.VERIFIED;
          const nextCode = c.handoffCode || code;
          return {
            ...c,
            status: nextStatus,
            verifiedAt: c.verifiedAt || verifiedAt,
            handoffCode: nextCode,
            lostItem: {
              ...c.lostItem,
              status: 'recovered',
              executiveStatus: nextStatus,
              handoffCode: nextCode,
            },
            foundItem: c.foundItem
              ? {
                  ...c.foundItem,
                  executiveStatus: nextStatus,
                }
              : c.foundItem,
          };
        })
      );

      const lostOwner = selectedLostItem.ownerUsername;
      const foundOwner = matchedFoundItem?.ownerUsername;
      const handoffSuffix = matchedFoundItem?.handoffLocation
        ? ` (${matchedFoundItem.handoffLocation})`
        : '';

      const verificationNotifs = [];
      const verificationLogs = [];

      if (lostOwner) {
        verificationNotifs.push({
          id: `notif-recovery-${lostOwner}-${Date.now()}`,
          ownerUsername: lostOwner,
          lostItemId: selectedLostItem.id,
          foundItemId: matchedFoundItem?.id || null,
          title: 'Recovery Confirmed!',
          message: `Ownership verified for ${selectedLostItem.title}. Pickup code ${code} issued${handoffSuffix}.`,
          timestamp: 'Just now',
          unread: true,
          type: 'recovery',
        });
        verificationLogs.push({
          id: `act-ai-verify-${lostOwner}-${selectedLostItem.id}-${Date.now()}`,
          ownerUsername: lostOwner,
          type: 'verified',
          title: 'AI Ownership Verified',
          message: `Ownership verified for ${selectedLostItem.title}. Pickup code: ${code}${handoffSuffix}.`,
          timestamp: 'Just now',
          itemId: selectedLostItem.id,
          unread: true,
        });
      }

      if (foundOwner) {
        verificationNotifs.push({
          id: `notif-recovery-found-${foundOwner}-${Date.now()}`,
          ownerUsername: foundOwner,
          lostItemId: selectedLostItem.id,
          foundItemId: matchedFoundItem.id,
          title: 'Owner Verified for Found Item',
          message: `AI verified ownership for ${matchedFoundItem.title}. Pickup code ${code} issued for handover.`,
          timestamp: 'Just now',
          unread: true,
          type: 'verified',
        });
        verificationLogs.push({
          id: `act-ai-verify-${foundOwner}-${matchedFoundItem.id}-${Date.now()}`,
          ownerUsername: foundOwner,
          type: 'verified',
          title: 'Owner Verified for Found Item',
          message: `Owner verified for ${matchedFoundItem.title}. Handoff code: ${code}.`,
          timestamp: 'Just now',
          itemId: matchedFoundItem.id,
          unread: true,
        });
      }

      setNotifications((prev) => [
        ...verificationNotifs,
        ...prev.map((n) =>
          n.lostItemId === selectedLostItem.id && n.ownerUsername === lostOwner
            ? { ...n, unread: false }
            : n
        ),
      ]);

      if (verificationLogs.length) {
        setActivityLogs((prev) => [...verificationLogs, ...prev]);
      }

      void verifyLostItemOwnership(selectedLostItem.id, {
        handoffCode: code,
        verifiedAt,
        foundItemId: matchedFoundItem?.id || null,
        notifications: verificationNotifs,
        activityLogs: verificationLogs,
      });
    }
  };

  const handleSubmitFoundItem = async ({
    reporterName,
    reporterPhone,
    image,
    title,
    description,
    category,
    location,
    timestamp,
  }) => {
    setSubmittingReport(true);

    const ownerUsername = currentUser?.username || 'anonymous';
    const resolvedName =
      (reporterName || '').trim() ||
      currentUser?.displayName ||
      currentUser?.username ||
      'Reporter';
    const resolvedPhone =
      (reporterPhone || '').trim() || currentUser?.phone || '';
    const resolvedDesc = (description || '').trim();
    const resolvedLoc = (location || '').trim();

    const newFound = {
      id: `found-${Date.now()}`,
      ownerUsername,
      title: (title || '').trim() || resolvedDesc.slice(0, 48),
      category,
      description: resolvedDesc,
      location: resolvedLoc,
      timestamp: (timestamp || '').trim() || 'Just now',
      hoursAgo: 0.2,
      image: image || null,
      reporterName: resolvedName,
      reporterPhone: resolvedPhone,
      finderName: resolvedName,
      handoffLocation: `${resolvedLoc} Security / Info Desk`,
      executiveStatus: EXECUTIVE_STATUSES.NONE,
      callLogged: false,
      handedOverAt: null,
    };

    const nextFoundList = [newFound, ...foundItems];
    setFoundItems(nextFoundList);

    const newFoundLog = {
      id: `act-report-found-${newFound.id}`,
      ownerUsername,
      type: 'report',
      title: 'Found Report Submitted',
      message: `Logged "${newFound.title}" found at ${newFound.location}.`,
      timestamp: 'Just now',
      itemId: newFound.id,
      unread: false,
    };
    const newFoundNotif = {
      id: `notif-report-found-${newFound.id}`,
      ownerUsername,
      lostItemId: null,
      foundItemId: newFound.id,
      title: 'Found Report Submitted',
      message: `Your found report for ${newFound.title} is scanning for missing matches.`,
      timestamp: 'Just now',
      unread: false,
      type: 'report',
    };

    setActivityLogs((prev) => [newFoundLog, ...prev]);
    setNotifications((prev) => [newFoundNotif, ...prev]);

    const [, result] = await Promise.all([
      createFoundItem({
        item: newFound,
        activityLog: newFoundLog,
        notification: newFoundNotif,
      }),
      detectMatchesWithAI({
        lostItems,
        foundItems: nextFoundList,
        apiKey,
        demoMode,
        focusFoundItem: newFound,
      }),
    ]);

    const syncPayload = applyMatchesToState(
      result.matches,
      lostItems,
      nextFoundList
    );
    if (syncPayload) {
      void syncMatches(syncPayload);
    }

    if (result.matches.length > 0) {
      const topLost = lostItems.find((l) => l.id === result.matches[0].lostId);
      if (topLost) {
        setSelectedLostId(topLost.id);
        setVerificationResult(null);
        const qRes = await generateVerificationQuestions({
          lostItem: topLost,
          foundItem: newFound,
          apiKey,
          demoMode,
        });
        setQuestions(qRes.questions);
        setAnswers(['', '']);
        setShowVerification(true);
      }
    }

    setSubmittingReport(false);
    setActiveView('browse');
  };

  const handleSubmitLostItem = async ({
    reporterName,
    reporterPhone,
    image,
    title,
    description,
    category,
    location,
    timestamp,
    privateMarks,
    privateAccessories,
  }) => {
    setSubmittingReport(true);

    const hasPrivateClues = Boolean(
      (privateMarks || '').trim() || (privateAccessories || '').trim()
    );
    const detailParts = [
      privateAccessories ? `Accessories/contents: ${privateAccessories}` : '',
      privateMarks ? `Unique marks: ${privateMarks}` : '',
    ].filter(Boolean);
    const privateSummary = hasPrivateClues
      ? detailParts.join('. ')
      : `Item: ${title}. Details: ${description}. Location: ${location}.`;
    const keywordSource = hasPrivateClues
      ? `${privateMarks} ${privateAccessories}`
      : `${title} ${description} ${location}`;
    const privateKeywords = Array.from(
      new Set(
        keywordSource
          .toLowerCase()
          .replace(/[^a-z0-9\s]/g, ' ')
          .split(/\s+/)
          .filter((w) => w.length > 2)
      )
    );

    const ownerUsername = currentUser?.username || 'anonymous';
    const resolvedReporterName =
      (reporterName || '').trim() ||
      currentUser?.displayName ||
      currentUser?.username ||
      'Reporter';
    const resolvedReporterPhone =
      (reporterPhone || '').trim() || currentUser?.phone || '';

    const newLost = {
      id: `lost-${Date.now()}`,
      ownerUsername,
      title,
      category,
      description,
      timestamp: timestamp || 'Just now',
      hoursAgo: 0.1,
      location,
      locationDetail: location,
      image: image || null,
      reporterName: resolvedReporterName,
      reporterPhone: resolvedReporterPhone,
      status: 'searching',
      matchedFoundId: null,
      matchConfidence: null,
      matchSummary: null,
      executiveStatus: EXECUTIVE_STATUSES.NONE,
      callLogged: false,
      handedOverAt: null,
      privateDetails: {
        summary: privateSummary,
        keywords: privateKeywords,
        defaultQuestions: hasPrivateClues
          ? [
              '1. What specific items or accessories were inside or attached to the item?',
              '2. Are there any unique scratches, markings, or stickers on the exterior?',
            ]
          : [
              '1. Describe the exact model, color, or condition of the item.',
              '2. Where and roughly when did you lose this item?',
            ],
      },
      handoffCode: null,
    };

    const nextLostList = [newLost, ...lostItems];
    setLostItems(nextLostList);

    const newLostLog = {
      id: `act-report-lost-${newLost.id}`,
      ownerUsername,
      type: 'report',
      title: 'Lost Report Submitted',
      message: `Reported "${newLost.title}" missing near ${newLost.location}.`,
      timestamp: 'Just now',
      itemId: newLost.id,
      unread: false,
    };
    const newLostNotif = {
      id: `notif-report-lost-${newLost.id}`,
      ownerUsername,
      lostItemId: newLost.id,
      foundItemId: null,
      title: 'Lost Report Submitted',
      message: `Your missing report for ${newLost.title} is scanning found items.`,
      timestamp: 'Just now',
      unread: false,
      type: 'report',
    };

    setActivityLogs((prev) => [newLostLog, ...prev]);
    setNotifications((prev) => [newLostNotif, ...prev]);

    const [, result] = await Promise.all([
      createLostItem({
        item: newLost,
        activityLog: newLostLog,
        notification: newLostNotif,
      }),
      detectMatchesWithAI({
        lostItems: nextLostList,
        foundItems,
        apiKey,
        demoMode,
        focusLostItem: newLost,
      }),
    ]);

    const syncPayload = applyMatchesToState(
      result.matches,
      nextLostList,
      foundItems
    );
    if (syncPayload) {
      void syncMatches(syncPayload);
    }

    setSelectedLostId(newLost.id);
    setVerificationResult(null);
    setAnswers(['', '']);
    if (result.matches.length > 0) {
      const matchedFound =
        foundItems.find((f) => f.id === result.matches[0].foundId) || null;
      const qRes = await generateVerificationQuestions({
        lostItem: newLost,
        foundItem: matchedFound,
        apiKey,
        demoMode,
      });
      setQuestions(qRes.questions);
    } else {
      setQuestions(newLost.privateDetails.defaultQuestions);
    }
    setShowVerification(result.matches.length > 0);
    setSubmittingReport(false);
    setActiveView('browse');
  };

  const handleCallParties = (caseId) => {
    const callTimestamp = formatNowTime();
    const targetCase = executiveCases.find((c) => c.id === caseId);
    if (!targetCase) return;

    setExecutiveCases((prev) =>
      prev.map((c) =>
        c.id === caseId
          ? {
              ...c,
              callLogged: true,
              callTimestamp,
              lostItem: c.lostItem ? { ...c.lostItem, callLogged: true } : c.lostItem,
              foundItem: c.foundItem ? { ...c.foundItem, callLogged: true } : c.foundItem,
            }
          : c
      )
    );

    setLostItems((prev) =>
      prev.map((item) =>
        item.id === targetCase.lostItem?.id ? { ...item, callLogged: true } : item
      )
    );
    setFoundItems((prev) =>
      prev.map((item) =>
        item.id === targetCase.foundItem?.id ? { ...item, callLogged: true } : item
      )
    );

    void logExecutiveCall(caseId, { callTimestamp });
  };

  const handleVerifyCase = (caseId) => {
    const verifiedAt = formatNowTime();
    const targetCase = executiveCases.find((c) => c.id === caseId);
    if (!targetCase) return;

    const handoffCode =
      targetCase.handoffCode || `RCV-${Math.floor(1000 + Math.random() * 9000)}`;

    setExecutiveCases((prev) =>
      prev.map((c) =>
        c.id === caseId
          ? {
              ...c,
              status: EXECUTIVE_STATUSES.VERIFIED,
              verifiedAt,
              handoffCode,
              lostItem: c.lostItem
                ? {
                    ...c.lostItem,
                    executiveStatus: EXECUTIVE_STATUSES.VERIFIED,
                    handoffCode,
                  }
                : c.lostItem,
              foundItem: c.foundItem
                ? { ...c.foundItem, executiveStatus: EXECUTIVE_STATUSES.VERIFIED }
                : c.foundItem,
            }
          : c
      )
    );

    setLostItems((prev) =>
      prev.map((item) =>
        item.id === targetCase.lostItem?.id
          ? {
              ...item,
              executiveStatus: EXECUTIVE_STATUSES.VERIFIED,
              handoffCode,
            }
          : item
      )
    );
    setFoundItems((prev) =>
      prev.map((item) =>
        item.id === targetCase.foundItem?.id
          ? { ...item, executiveStatus: EXECUTIVE_STATUSES.VERIFIED }
          : item
      )
    );

    const lostOwner = targetCase.lostItem?.ownerUsername;
    const foundOwner = targetCase.foundItem?.ownerUsername;
    const verifyNotifs = [];
    const verifyLogs = [];

    if (lostOwner) {
      verifyNotifs.push({
        id: `notif-exec-verified-lost-${lostOwner}-${Date.now()}`,
        ownerUsername: lostOwner,
        lostItemId: targetCase.lostItem?.id || null,
        foundItemId: targetCase.foundItem?.id || null,
        title: 'Executive Verified Match!',
        message: `Executive Desk verified ${
          targetCase.lostItem?.title || 'your lost item'
        }. Pickup handoff code ${handoffCode} is ready.`,
        timestamp: 'Just now',
        unread: true,
        type: 'verified',
      });
      verifyLogs.push({
        id: `act-exec-verified-${lostOwner}-${caseId}-${Date.now()}`,
        ownerUsername: lostOwner,
        type: 'verified',
        title: 'Executive Verified Match',
        message: `Executive Desk verified ${
          targetCase.lostItem?.title || 'your lost item'
        }. Handoff code: ${handoffCode}.`,
        timestamp: 'Just now',
        itemId: targetCase.lostItem?.id || null,
        unread: true,
      });
    }

    if (foundOwner) {
      verifyNotifs.push({
        id: `notif-exec-verified-found-${foundOwner}-${Date.now()}`,
        ownerUsername: foundOwner,
        lostItemId: targetCase.lostItem?.id || null,
        foundItemId: targetCase.foundItem?.id || null,
        title: 'Executive Verified Match!',
        message: `Executive Desk verified the match for ${
          targetCase.foundItem?.title || 'your found item'
        }. Handoff code ${handoffCode} issued.`,
        timestamp: 'Just now',
        unread: true,
        type: 'verified',
      });
      verifyLogs.push({
        id: `act-exec-verified-${foundOwner}-${caseId}-${Date.now()}`,
        ownerUsername: foundOwner,
        type: 'verified',
        title: 'Executive Verified Match',
        message: `Executive Desk verified ${
          targetCase.foundItem?.title || 'your found item'
        }. Handoff code: ${handoffCode}.`,
        timestamp: 'Just now',
        itemId: targetCase.foundItem?.id || null,
        unread: true,
      });
    }

    if (verifyNotifs.length) {
      setNotifications((prev) => [...verifyNotifs, ...prev]);
    }
    if (verifyLogs.length) {
      setActivityLogs((prev) => [...verifyLogs, ...prev]);
    }

    void verifyExecutiveCase(caseId, {
      verifiedAt,
      handoffCode,
      notifications: verifyNotifs,
      activityLogs: verifyLogs,
    });
  };

  const handleHandoverCase = (caseId) => {
    const handedOverAt = formatNowTime();
    const targetCase = executiveCases.find((c) => c.id === caseId);
    if (!targetCase || targetCase.status !== EXECUTIVE_STATUSES.VERIFIED) return;

    setExecutiveCases((prev) =>
      prev.map((c) =>
        c.id === caseId
          ? {
              ...c,
              status: EXECUTIVE_STATUSES.HANDED_OVER,
              handedOverAt,
              lostItem: c.lostItem
                ? {
                    ...c.lostItem,
                    status: 'recovered',
                    executiveStatus: EXECUTIVE_STATUSES.HANDED_OVER,
                    handedOverAt,
                  }
                : c.lostItem,
              foundItem: c.foundItem
                ? {
                    ...c.foundItem,
                    executiveStatus: EXECUTIVE_STATUSES.HANDED_OVER,
                    handedOverAt,
                  }
                : c.foundItem,
            }
          : c
      )
    );

    setLostItems((prev) =>
      prev.map((item) =>
        item.id === targetCase.lostItem?.id
          ? {
              ...item,
              status: 'recovered',
              executiveStatus: EXECUTIVE_STATUSES.HANDED_OVER,
              handedOverAt,
              handoffCode: item.handoffCode || targetCase.handoffCode,
            }
          : item
      )
    );
    setFoundItems((prev) =>
      prev.map((item) =>
        item.id === targetCase.foundItem?.id
          ? {
              ...item,
              executiveStatus: EXECUTIVE_STATUSES.HANDED_OVER,
              handedOverAt,
            }
          : item
      )
    );

    setExecutiveNotifications((prev) =>
      prev.map((n) => (n.caseId === caseId ? { ...n, unread: false } : n))
    );

    const lostOwner = targetCase.lostItem?.ownerUsername;
    const foundOwner = targetCase.foundItem?.ownerUsername;
    const handoverNotifs = [];
    const handoverLogs = [];

    if (lostOwner) {
      handoverNotifs.push({
        id: `notif-handover-lost-${lostOwner}-${Date.now()}`,
        ownerUsername: lostOwner,
        lostItemId: targetCase.lostItem?.id || null,
        foundItemId: targetCase.foundItem?.id || null,
        title: 'Item Handed Over & Updated',
        message: `${
          targetCase.lostItem?.title || 'Item'
        } handed over to ${targetCase.lostItem?.reporterName || lostOwner} (${handedOverAt}). Case closed.`,
        timestamp: 'Just now',
        unread: true,
        type: 'handover',
      });
      handoverLogs.push({
        id: `act-handover-${lostOwner}-${caseId}-${Date.now()}`,
        ownerUsername: lostOwner,
        type: 'handover',
        title: 'Item Handed Over & Closed',
        message: `${
          targetCase.lostItem?.title || 'Item'
        } handed over at ${handedOverAt}. Recovery complete.`,
        timestamp: 'Just now',
        itemId: targetCase.lostItem?.id || null,
        unread: true,
      });
    }

    if (foundOwner) {
      handoverNotifs.push({
        id: `notif-handover-found-${foundOwner}-${Date.now()}`,
        ownerUsername: foundOwner,
        lostItemId: targetCase.lostItem?.id || null,
        foundItemId: targetCase.foundItem?.id || null,
        title: 'Found Item Handed Over!',
        message: `${
          targetCase.foundItem?.title || 'Found item'
        } was handed over to ${
          targetCase.lostItem?.reporterName || 'the owner'
        } (${handedOverAt}). Case closed.`,
        timestamp: 'Just now',
        unread: true,
        type: 'handover',
      });
      handoverLogs.push({
        id: `act-handover-${foundOwner}-${caseId}-${Date.now()}`,
        ownerUsername: foundOwner,
        type: 'handover',
        title: 'Found Item Handed Over',
        message: `${
          targetCase.foundItem?.title || 'Found item'
        } handed over to owner at ${handedOverAt}. Case closed.`,
        timestamp: 'Just now',
        itemId: targetCase.foundItem?.id || null,
        unread: true,
      });
    }

    setNotifications((prev) => [
      ...handoverNotifs,
      ...prev.map((n) =>
        n.lostItemId === targetCase.lostItem?.id && n.ownerUsername === lostOwner
          ? { ...n, unread: false }
          : n
      ),
    ]);
    if (handoverLogs.length) {
      setActivityLogs((prev) => [...handoverLogs, ...prev]);
    }

    void handoverExecutiveCase(caseId, {
      handedOverAt,
      notifications: handoverNotifs,
      activityLogs: handoverLogs,
    });
  };

  const handleMarkExecNotifRead = (notifId) => {
    setExecutiveNotifications((prev) =>
      prev.map((n) => (n.id === notifId ? { ...n, unread: false } : n))
    );
    void markNotificationsRead({ id: notifId });
  };

  const markAllRead = () => {
    if (!currentUser) return;
    if (isExecutive) {
      setExecutiveNotifications((prev) =>
        prev.map((n) => ({ ...n, unread: false }))
      );
      void markNotificationsRead({ audience: 'executive' });
      return;
    }
    setNotifications((prev) =>
      prev.map((n) =>
        n.ownerUsername === currentUser.username ? { ...n, unread: false } : n
      )
    );
    setActivityLogs((prev) =>
      prev.map((entry) =>
        entry.ownerUsername === currentUser.username
          ? { ...entry, unread: false }
          : entry
      )
    );
    void markNotificationsRead({
      audience: 'user',
      ownerUsername: currentUser.username,
    });
  };

  const openReportView = (type = 'found') => {
    setBellOpen(false);
    if (!currentUser) {
      setPendingRedirect({
        view: 'report',
        reportType: type === 'lost' ? 'lost' : 'found',
      });
      setActiveView('auth');
      return;
    }
    setReportInitialType(type);
    setActiveView('report');
  };

  const openActivityView = () => {
    setBellOpen(false);
    if (!currentUser) {
      setPendingRedirect({ view: 'activity' });
      setActiveView('auth');
      return;
    }
    setActiveView('activity');
  };

  const openAuthView = (redirect = { view: 'browse' }) => {
    setBellOpen(false);
    setAuthError('');
    setPendingRedirect(redirect);
    setActiveView('auth');
  };

  const handleCancelAuth = () => {
    setAuthError('');
    setPendingRedirect(null);
    setActiveView('browse');
  };

  const authPromptMessage =
    pendingRedirect?.view === 'report'
      ? 'Sign in or create an account to report an item'
      : pendingRedirect?.view === 'activity'
      ? 'Sign in or create an account to view your activity'
      : 'Sign in or create an account to manage reports & alerts';

  const renderLostItemCard = (item) => {
    const isSelected = item.id === selectedLostItem?.id;
    const badge = STATUS_BADGE[item.status] || STATUS_BADGE.searching;
    const itemFound = foundItems.find((f) => f.id === item.matchedFoundId);
    const isRecovered = item.status === 'recovered';
    const isVerified =
      isRecovered || (isSelected && Boolean(verificationResult?.verified));

    return (
      <div
        key={item.id}
        className={`flex flex-col gap-2.5 ${
          isSelected && showVerification ? 'md:col-span-2' : ''
        }`}
      >
        <button
          type="button"
          onClick={() => handleSelectLostItem(item)}
          className={`w-full rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
            !(isSelected && showVerification) ? 'flex-1' : ''
          } ${
            isSelected
              ? 'border-zinc-900 bg-white shadow-xs ring-2 ring-zinc-900/10'
              : 'border-zinc-200/90 bg-[#FAFAFA] hover:border-zinc-300 hover:bg-white active:scale-[0.995]'
          }`}
        >
          <div className="flex items-start gap-3">
            {/* Large Crisp Thumbnail */}
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-zinc-200/80 bg-white p-1.5">
              {item.image ? (
                <img
                  src={item.image}
                  alt={item.title}
                  className="h-full w-full object-contain"
                />
              ) : (
                <ImageIcon className="h-7 w-7 text-zinc-300" />
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-1.5">
              {/* Title + Semantic Status Pill */}
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-[13.5px] font-bold leading-snug text-zinc-900">
                  {item.title}
                </h3>
                <span
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badge.cls}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${badge.dot}`} />
                  {badge.label}
                </span>
              </div>

              {/* Category, Reporter & Executive Status Pills */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center rounded-full bg-[#F4F4F5] px-2 py-0.5 text-[10px] font-semibold text-zinc-700">
                  {item.category}
                </span>
                {item.reporterName && (
                  <span className="inline-flex items-center rounded-full bg-[#F4F4F5] px-2 py-0.5 text-[10px] font-medium text-zinc-600">
                    {item.reporterName}
                  </span>
                )}
                {item.executiveStatus === EXECUTIVE_STATUSES.VERIFIED && (
                  <span className="inline-flex items-center rounded-full border border-blue-200/80 bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                    Exec Verified
                  </span>
                )}
                {item.executiveStatus === EXECUTIVE_STATUSES.HANDED_OVER && (
                  <span className="inline-flex items-center rounded-full border border-emerald-200/80 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                    Handed Over
                  </span>
                )}
              </div>

              <p className="text-[11.5px] leading-snug text-zinc-600">
                {item.description}
              </p>

              {/* Time & Location Chips */}
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span className="inline-flex items-center gap-1 rounded-lg border border-zinc-200/80 bg-white px-2 py-0.5 text-[10.5px] font-medium text-zinc-600">
                  <Clock className="h-3 w-3 text-zinc-500" />
                  {item.timestamp}
                </span>
                <span className="inline-flex items-center gap-1 rounded-lg border border-zinc-200/80 bg-white px-2 py-0.5 text-[10.5px] font-medium text-zinc-600">
                  <MapPin className="h-3 w-3 text-zinc-500" />
                  {item.location}
                </span>
              </div>
            </div>
          </div>
        </button>

        {/* Sleek Inline AI Ownership Verification */}
        {isSelected && showVerification && (
          <div
            ref={verificationPanelRef}
            className="animate-soft-enter rounded-2xl border border-zinc-200/90 bg-[#FAFAFA] p-4"
          >
            <div className="mb-3 flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#18181B] text-white">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div>
                  <h4 className="text-[12.5px] font-bold text-zinc-900">
                    AI Ownership Verification
                  </h4>
                  <p className="text-[11px] text-zinc-500">
                    {isVerified
                      ? 'Ownership confirmed & matched results unlocked'
                      : 'Answer 2 targeted private-detail questions'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowVerification(false)}
                aria-label="Close verification panel"
                className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-white hover:text-zinc-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* 3-Step Verification Progress Strip */}
            <div className="mb-3 grid grid-cols-3 gap-1.5 rounded-xl border border-zinc-200/90 bg-white p-1.5 text-[10px] font-semibold">
              <div className="flex items-center justify-center gap-1 rounded-lg bg-[#F4F4F5] py-1 text-zinc-900">
                <Check className="h-3 w-3" />
                <span>1. Match</span>
              </div>
              <div
                className={`flex items-center justify-center gap-1 rounded-lg py-1 ${
                  isVerified
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-[#18181B] text-white'
                }`}
              >
                {isVerified && <Check className="h-3 w-3" />}
                <span>2. Clues</span>
              </div>
              <div
                className={`flex items-center justify-center gap-1 rounded-lg py-1 ${
                  isVerified ? 'bg-emerald-600 text-white' : 'text-zinc-400'
                }`}
              >
                {isVerified && <Ticket className="h-3 w-3" />}
                <span>3. Handoff</span>
              </div>
            </div>

            {/* Clear Item Name Display Above Verification Questions */}
            <div className="mb-3 flex items-center gap-2 rounded-xl border border-zinc-200/90 bg-white px-3 py-2">
              <span className="shrink-0 text-[10.5px] font-bold uppercase tracking-wide text-zinc-400">
                Item:
              </span>
              <span className="truncate text-[12px] font-bold text-zinc-900">
                {item.title}
              </span>
            </div>

            {isVerified ? (
              <div className="space-y-3">
                {verificationResult?.verified && verificationResult?.reason && (
                  <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 text-[11.5px] font-medium text-emerald-700">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>{verificationResult.reason}</span>
                  </div>
                )}

                {/* Revealed Matched Results Card */}
                <div className="overflow-hidden rounded-2xl border border-emerald-200 bg-white">
                  <div className="flex items-center justify-between gap-2 bg-emerald-600 px-3.5 py-2.5 text-white">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                      <ShieldCheck className="h-4 w-4" />
                      Matched Results &amp; Handoff Pass
                    </span>
                    {item.matchConfidence && (
                      <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-semibold">
                        {item.matchConfidence}% Match
                      </span>
                    )}
                  </div>

                  <div className="space-y-3 p-3.5">
                    {itemFound ? (
                      <div className="rounded-xl border border-zinc-200/90 bg-[#FAFAFA] p-3">
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <span className="text-[10.5px] font-bold uppercase tracking-wide text-zinc-500">
                            Matched Found Report
                          </span>
                          {item.matchConfidence && (
                            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                              {item.matchConfidence}% Confidence
                            </span>
                          )}
                        </div>
                        <div className="flex items-start gap-2.5">
                          {itemFound.image ? (
                            <img
                              src={itemFound.image}
                              alt={itemFound.title}
                              className="h-14 w-14 shrink-0 rounded-xl border border-zinc-200 bg-white object-contain p-1"
                            />
                          ) : (
                            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-300">
                              <ImageIcon className="h-5 w-5" />
                            </div>
                          )}
                          <div className="min-w-0 flex-1 space-y-1">
                            <p className="text-[12.5px] font-bold leading-snug text-zinc-900">
                              {itemFound.title}
                            </p>
                            <p className="text-[11px] leading-snug text-zinc-700">
                              {itemFound.description}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                              <span className="inline-flex items-center gap-1 rounded-md border border-zinc-200/80 bg-white px-1.5 py-0.5 text-[10px] font-medium text-zinc-600">
                                <MapPin className="h-2.5 w-2.5 text-zinc-500" />
                                {itemFound.location}
                              </span>
                              <span className="inline-flex items-center gap-1 rounded-md border border-zinc-200/80 bg-white px-1.5 py-0.5 text-[10px] font-medium text-zinc-600">
                                <Clock className="h-2.5 w-2.5 text-zinc-500" />
                                {itemFound.timestamp}
                              </span>
                            </div>
                          </div>
                        </div>
                        {item.matchSummary && (
                          <p className="mt-2 border-t border-zinc-200/80 pt-2 text-[11px] leading-snug text-zinc-600">
                            <strong className="text-zinc-800">Match reason:</strong>{' '}
                            {item.matchSummary}
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="rounded-xl border border-zinc-200/80 bg-[#FAFAFA] px-3 py-2.5 text-[11px] text-zinc-600">
                        Ownership verified. No found item report is linked yet—we will notify you as soon as a match arrives.
                      </div>
                    )}

                    <div className="flex items-center justify-between rounded-xl border border-dashed border-emerald-300 bg-emerald-50/70 px-3 py-2.5">
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
                          Pickup Verification Code
                        </p>
                        <p className="text-[11px] text-emerald-800">
                          Present at desk for safe handover
                        </p>
                      </div>
                      <span className="rounded-lg border border-emerald-200 bg-white px-2.5 py-1 font-mono text-sm font-extrabold tracking-wider text-emerald-700">
                        {item.handoffCode || 'RCV-4821'}
                      </span>
                    </div>

                    <p className="text-[11.5px] leading-relaxed text-zinc-600">
                      Handoff Desk:{' '}
                      <strong className="text-zinc-900">
                        {itemFound?.handoffLocation ||
                          `${item.location} Lost & Found Desk`}
                      </strong>
                      .
                    </p>

                    {item.handedOverAt && (
                      <div className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Handed over at {item.handedOverAt}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : loadingQuestions ? (
              <div className="flex items-center gap-2 rounded-xl border border-zinc-200/80 bg-white px-3.5 py-3 text-xs font-medium text-zinc-600">
                <Loader2 className="h-4 w-4 animate-spin text-zinc-900" />
                Generating targeted verification questions...
              </div>
            ) : (
              <form onSubmit={handleVerifyOwnership} className="space-y-3">
                <div>
                  <label className="mb-1.5 block text-[11.5px] font-semibold text-zinc-800">
                    {questions[0]}
                  </label>
                  <input
                    type="text"
                    value={answers[0]}
                    onChange={(e) => setAnswers([e.target.value, answers[1]])}
                    placeholder="Enter specific detail..."
                    className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-xs text-zinc-900 placeholder:text-zinc-400 transition focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-[11.5px] font-semibold text-zinc-800">
                    {questions[1]}
                  </label>
                  <input
                    type="text"
                    value={answers[1]}
                    onChange={(e) => setAnswers([answers[0], e.target.value])}
                    placeholder="Enter markings, scratches, or stickers..."
                    className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-xs text-zinc-900 placeholder:text-zinc-400 transition focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={evaluating}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#18181B] px-4 py-3 text-xs font-semibold text-white transition hover:bg-[#27272A] active:scale-[0.99] disabled:opacity-60 cursor-pointer"
                >
                  {evaluating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {evaluating
                    ? 'Agent evaluating answers...'
                    : 'Verify & Start Recovery'}
                </button>

                {!evaluating && verificationResult && (
                  <div
                    className={`flex items-start gap-2 rounded-xl border p-2.5 text-[11.5px] font-medium ${
                      verificationResult.verified
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-amber-200 bg-amber-50 text-amber-800'
                    }`}
                  >
                    {verificationResult.verified ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    )}
                    <span>{verificationResult.reason}</span>
                  </div>
                )}
              </form>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex min-h-screen w-full flex-col bg-[#F6F6F7] text-zinc-900">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 border-b border-zinc-200/90 bg-white/95 backdrop-blur-md">
        <div className="mx-auto w-full max-w-5xl">
          {/* Top Header Row 1: Brand + Inline Desktop Nav + Actions */}
          <div className="flex items-center justify-between gap-2 px-3 pt-2.5 pb-2 md:px-6 md:py-2.5">
            {/* Brand on left */}
            <button
              type="button"
              onClick={() => {
                setPendingRedirect(null);
                setActiveView('browse');
              }}
              className="group flex min-w-0 items-center gap-2 text-left cursor-pointer"
            >
              <img
                src={brandLogo}
                alt="Zingtag"
                className="h-8 w-8 shrink-0 rounded-xl border border-zinc-200/90 bg-white p-0.5 object-contain shadow-2xs transition group-hover:border-zinc-300 group-active:scale-95"
              />
              <div className="min-w-0">
                <h1 className="text-[12px] font-bold leading-[1.15] tracking-tight text-zinc-900 md:text-[13px]">
                  Zingtag
                </h1>
              </div>
            </button>

            {/* Desktop Inline 3-Tab Navigation */}
            <nav
              aria-label="Desktop navigation"
              className="hidden items-center gap-1 rounded-xl border border-zinc-200/80 bg-[#F4F4F5]/75 p-1 md:flex"
            >
              <button
                type="button"
                onClick={() => {
                  setPendingRedirect(null);
                  setActiveView('how_it_works');
                }}
                className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-[11.5px] transition cursor-pointer ${
                  activeView === 'how_it_works'
                    ? 'bg-white font-semibold text-zinc-900 shadow-2xs'
                    : 'font-medium text-zinc-600 hover:text-zinc-900'
                }`}
              >
                <HelpCircle className="h-3.5 w-3.5 shrink-0" />
                <span>How it works</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPendingRedirect(null);
                  setActiveView('browse');
                }}
                className={`inline-flex items-center justify-center whitespace-nowrap rounded-lg px-3 py-1.5 text-[11.5px] transition cursor-pointer ${
                  activeView === 'browse'
                    ? 'bg-white font-semibold text-zinc-900 shadow-2xs'
                    : 'font-medium text-zinc-600 hover:text-zinc-900'
                }`}
              >
                <span>Browse</span>
              </button>

              <button
                type="button"
                onClick={openActivityView}
                className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-[11.5px] transition cursor-pointer ${
                  activeView === 'activity'
                    ? 'bg-white font-semibold text-zinc-900 shadow-2xs'
                    : 'font-medium text-zinc-600 hover:text-zinc-900'
                }`}
              >
                <span>My activity</span>
                {totalUnreadBellCount > 0 && (
                  <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">
                    {totalUnreadBellCount}
                  </span>
                )}
              </button>
            </nav>

            {/* Top-right compact actions */}
            <div className="flex shrink-0 items-center gap-1.5 md:gap-2">
              <button
                type="button"
                onClick={() => openReportView('found')}
                className={`inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#18181B] px-3 text-[11px] font-bold text-white shadow-2xs transition hover:bg-[#27272A] active:scale-[0.97] cursor-pointer ${
                  activeView === 'report' ? 'ring-2 ring-zinc-900/20 ring-offset-1' : ''
                }`}
              >
                <PackagePlus className="h-3.5 w-3.5 shrink-0" />
                <span>Report an item</span>
              </button>

              {/* Notification Bell */}
              <div className="relative" ref={bellRef}>
                <button
                  type="button"
                  onClick={() => setBellOpen((prev) => !prev)}
                  aria-label="Open notifications and missing items"
                  className={`relative flex h-8 w-8 items-center justify-center rounded-xl border transition active:scale-[0.97] cursor-pointer ${
                    bellOpen
                      ? 'border-zinc-900 bg-[#F4F4F5] text-zinc-900'
                      : 'border-zinc-200/90 bg-white text-zinc-700 hover:bg-[#F4F4F5]'
                  }`}
                >
                  <Bell className="h-3.5 w-3.5" />
                  {totalUnreadBellCount > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white ring-2 ring-white">
                      {totalUnreadBellCount}
                    </span>
                  )}
                </button>

                {/* Notification Drawer / Popover */}
                {bellOpen && (
                  <div className="animate-soft-enter fixed inset-x-3 top-28 z-50 mx-auto max-w-[404px] rounded-2xl border border-zinc-200/90 bg-white p-4 shadow-2xl md:absolute md:inset-x-auto md:top-10 md:right-0 md:mx-0 md:w-96 md:max-w-none">
                    <div className="mb-3 flex items-center justify-between border-b border-zinc-100 pb-2.5">
                      <div>
                        <p className="text-[13px] font-bold text-zinc-900">
                          {!currentUser
                            ? 'Personal Alerts'
                            : isExecutive
                            ? 'Executive Match Alerts'
                            : `Alerts for @${currentUser.username}`}
                        </p>
                        <p className="text-[11px] text-zinc-500">
                          {!currentUser
                            ? 'Sign in to track your personal reports & match alerts'
                            : isExecutive
                            ? 'Tap an executive alert to review & verify'
                            : 'Personal updates & your reported items only'}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {currentUser && totalUnreadBellCount > 0 && (
                          <button
                            type="button"
                            onClick={markAllRead}
                            className="rounded-lg bg-[#F4F4F5] px-2 py-1 text-[11px] font-semibold text-zinc-800 transition hover:bg-zinc-200/70 cursor-pointer"
                          >
                            Mark read
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setBellOpen(false)}
                          aria-label="Close notifications"
                          className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-[#F4F4F5] hover:text-zinc-700 cursor-pointer"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {!currentUser ? (
                      <div className="space-y-3">
                        <div className="rounded-xl border border-zinc-200/90 bg-[#FAFAFA] p-3">
                          <p className="text-xs font-semibold text-zinc-900">
                            Sign in for personal match alerts
                          </p>
                          <p className="mt-0.5 text-[11px] leading-snug text-zinc-500">
                            Receive private match notifications, AI ownership updates, and pickup handoff codes for your reports.
                          </p>
                          <button
                            type="button"
                            onClick={() => openAuthView({ view: 'activity' })}
                            className="mt-2.5 inline-flex items-center gap-1.5 rounded-xl bg-[#18181B] px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-[#27272A] cursor-pointer"
                          >
                            <LogIn className="h-3.5 w-3.5" />
                            <span>Sign in / Create Account</span>
                          </button>
                        </div>

                        <div className="border-t border-zinc-100 pt-2.5">
                          <p className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wide text-zinc-400">
                            Active Community Reports ({lostItems.filter((i) => !isLostItemSolved(i)).length})
                          </p>
                          <div className="thin-scrollbar max-h-36 space-y-1 overflow-y-auto pr-0.5">
                            {lostItems
                              .filter((i) => !isLostItemSolved(i))
                              .map((item) => (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={() => handleSelectLostItem(item)}
                                  className="flex w-full items-center gap-2.5 rounded-xl p-1.5 text-left transition hover:bg-[#F4F4F5] cursor-pointer"
                                >
                                  {item.image ? (
                                    <img
                                      src={item.image}
                                      alt={item.title}
                                      className="h-9 w-9 rounded-lg border border-zinc-200 bg-white object-contain p-0.5"
                                    />
                                  ) : (
                                    <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-300">
                                      <ImageIcon className="h-4 w-4" />
                                    </div>
                                  )}
                                  <div className="min-w-0 flex-1">
                                    <p className="truncate text-xs font-semibold text-zinc-900">
                                      {item.title}
                                    </p>
                                    <p className="truncate text-[10.5px] text-zinc-500">
                                      {item.location} · {item.timestamp}
                                    </p>
                                  </div>
                                  <span
                                    className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                                      (
                                        STATUS_BADGE[item.status] ||
                                        STATUS_BADGE.searching
                                      ).cls
                                    }`}
                                  >
                                    {item.status === 'potential_match'
                                      ? 'Match'
                                      : 'Open'}
                                  </span>
                                </button>
                              ))}
                          </div>
                        </div>
                      </div>
                    ) : isExecutive ? (
                      <>
                        <div className="mb-3 rounded-xl border border-zinc-200/90 bg-[#FAFAFA] p-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-[11px] font-bold text-zinc-900">
                                Executive Desk ({pendingExecCount} pending)
                              </p>
                              <p className="truncate text-[10.5px] text-zinc-500">
                                Review matched complaints and confirm handover.
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setBellOpen(false);
                                setActiveView('activity');
                              }}
                              className="shrink-0 rounded-lg bg-[#18181B] px-2.5 py-1.5 text-[10.5px] font-semibold text-white transition hover:bg-[#27272A] cursor-pointer"
                            >
                              Open Desk
                            </button>
                          </div>
                        </div>

                        <div className="thin-scrollbar max-h-60 space-y-1.5 overflow-y-auto pr-0.5">
                          {executiveNotifications.length === 0 ? (
                            <p className="rounded-xl border border-dashed border-zinc-200 bg-[#FAFAFA] p-3 text-center text-[11px] text-zinc-500">
                              No executive alerts yet.
                            </p>
                          ) : (
                            executiveNotifications.map((notif) => (
                              <button
                                key={notif.id}
                                type="button"
                                onClick={() => {
                                  handleMarkExecNotifRead(notif.id);
                                  setBellOpen(false);
                                  setActiveView('activity');
                                }}
                                className={`w-full rounded-xl border p-2.5 text-left transition cursor-pointer ${
                                  notif.unread
                                    ? 'border-zinc-300 bg-[#F4F4F5]'
                                    : 'border-zinc-200/80 bg-white hover:bg-[#FAFAFA]'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="flex items-center gap-1.5 text-xs font-semibold text-zinc-900">
                                    {notif.unread && (
                                      <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                                    )}
                                    {notif.title}
                                  </span>
                                  <span className="text-[10px] text-zinc-400">
                                    {notif.timestamp}
                                  </span>
                                </div>
                                <p className="mt-0.5 text-[11px] leading-snug text-zinc-600">
                                  {notif.message}
                                </p>
                              </button>
                            ))
                          )}
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="thin-scrollbar max-h-44 space-y-1.5 overflow-y-auto pr-0.5">
                          {myNotifications.length === 0 ? (
                            <p className="rounded-xl border border-dashed border-zinc-200 bg-[#FAFAFA] p-3 text-center text-[11px] text-zinc-500">
                              No alerts yet for @{currentUser.username}.
                            </p>
                          ) : (
                            myNotifications.map((notif) => {
                              const targetLost = myLostItems.find(
                                (l) => l.id === notif.lostItemId
                              );
                              return (
                                <button
                                  key={notif.id}
                                  type="button"
                                  onClick={() => {
                                    setNotifications((prev) =>
                                      prev.map((n) =>
                                        n.id === notif.id
                                          ? { ...n, unread: false }
                                          : n
                                      )
                                    );
                                    void markNotificationsRead({ id: notif.id });
                                    if (targetLost) {
                                      handleSelectLostItem(targetLost);
                                    } else {
                                      setBellOpen(false);
                                      setActiveView('activity');
                                    }
                                  }}
                                  className={`w-full rounded-xl border p-2.5 text-left transition cursor-pointer ${
                                    notif.unread
                                      ? 'border-zinc-300 bg-[#F4F4F5]'
                                      : 'border-zinc-200/80 bg-white hover:bg-[#FAFAFA]'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="flex items-center gap-1.5 text-xs font-semibold text-zinc-900">
                                      {notif.unread && (
                                        <span className="h-1.5 w-1.5 rounded-full bg-blue-600" />
                                      )}
                                      {notif.title}
                                    </span>
                                    <span className="text-[10px] text-zinc-400">
                                      {notif.timestamp}
                                    </span>
                                  </div>
                                  <p className="mt-0.5 text-[11px] leading-snug text-zinc-600">
                                    {notif.message}
                                  </p>
                                </button>
                              );
                            })
                          )}
                        </div>

                        <div className="mt-3 border-t border-zinc-100 pt-2.5">
                          <p className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wide text-zinc-400">
                            My Missing Items ({myLostItems.length})
                          </p>
                          {myLostItems.length === 0 ? (
                            <p className="rounded-xl bg-[#FAFAFA] px-3 py-2 text-[11px] text-zinc-500">
                              No lost items reported by @{currentUser.username}.
                            </p>
                          ) : (
                            <div className="thin-scrollbar max-h-36 space-y-1 overflow-y-auto pr-0.5">
                              {myLostItems.map((item) => (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={() => handleSelectLostItem(item)}
                                  className="flex w-full items-center gap-2.5 rounded-xl p-1.5 text-left transition hover:bg-[#F4F4F5] cursor-pointer"
                                >
                                  {item.image ? (
                                    <img
                                      src={item.image}
                                      alt={item.title}
                                      className="h-9 w-9 rounded-lg border border-zinc-200 bg-white object-contain p-0.5"
                                    />
                                  ) : (
                                    <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-300">
                                      <ImageIcon className="h-4 w-4" />
                                    </div>
                                  )}
                                  <div className="min-w-0 flex-1">
                                    <p className="truncate text-xs font-semibold text-zinc-900">
                                      {item.title}
                                    </p>
                                    <p className="truncate text-[10.5px] text-zinc-500">
                                      {item.location} · {item.timestamp}
                                    </p>
                                  </div>
                                  <span
                                    className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                                      (
                                        STATUS_BADGE[item.status] ||
                                        STATUS_BADGE.searching
                                      ).cls
                                    }`}
                                  >
                                    {item.status === 'potential_match'
                                      ? 'Match'
                                      : item.status === 'recovered'
                                      ? 'Verified'
                                      : 'Open'}
                                  </span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Compact Search Bar Toggle */}
              <button
                type="button"
                onClick={() => setSearchBarOpen((prev) => !prev)}
                aria-expanded={searchBarOpen}
                aria-label="Toggle search bar"
                className={`relative flex h-8 w-8 items-center justify-center rounded-xl border transition active:scale-[0.97] cursor-pointer ${
                  searchBarOpen || searchQuery.trim().length > 0
                    ? 'border-zinc-900 bg-[#F4F4F5] text-zinc-900'
                    : 'border-zinc-200/90 bg-white text-zinc-700 hover:bg-[#F4F4F5]'
                }`}
              >
                <Search className="h-3.5 w-3.5" />
                {searchQuery.trim().length > 0 && (
                  <span className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-[#18181B] ring-2 ring-white" />
                )}
              </button>

              {/* Desktop inline Sign in / User session */}
              <div className="hidden items-center gap-1.5 md:flex">
                {currentUser ? (
                  <>
                    <div className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-zinc-200/90 bg-[#FAFAFA] px-2.5">
                      <User className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                      <span className="max-w-[96px] truncate font-mono text-[11px] font-bold text-zinc-900">
                        @{currentUser.username}
                      </span>
                      {isExecutive && (
                        <span className="rounded-full border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[9.5px] font-semibold text-amber-800">
                          Exec
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="inline-flex h-8 shrink-0 items-center gap-1 rounded-xl border border-zinc-200/90 bg-white px-2.5 text-[11px] font-semibold text-zinc-700 transition hover:bg-[#F4F4F5] hover:text-zinc-900 active:scale-[0.98] cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span className="hidden lg:inline">Sign out</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => openAuthView({ view: 'browse' })}
                    className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-200/90 bg-white px-2.5 text-[11px] font-semibold text-zinc-900 transition hover:bg-[#F4F4F5] active:scale-[0.98] cursor-pointer"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    <span>Sign in</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Mobile Session Strip (Signed-in @username / Sign out OR Guest / Sign in) */}
          {currentUser ? (
            <div className="flex items-center justify-between gap-2 border-t border-zinc-100 bg-[#FAFAFA]/90 px-3 py-1.5 md:hidden">
              <div className="flex min-w-0 items-center gap-1.5">
                <User className="h-3 w-3 shrink-0 text-zinc-500" />
                <span className="truncate font-mono text-[11px] font-bold text-zinc-900">
                  @{currentUser.username}
                </span>
                {isExecutive ? (
                  <span className="rounded-full border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[9.5px] font-semibold text-amber-800">
                    Executive
                  </span>
                ) : (
                  currentUser.displayName &&
                  currentUser.displayName !== currentUser.username && (
                    <span className="truncate text-[10.5px] text-zinc-500">
                      · {currentUser.displayName}
                    </span>
                  )
                )}
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-zinc-200/90 bg-white px-2 py-0.5 text-[10.5px] font-semibold text-zinc-700 transition hover:bg-[#F4F4F5] hover:text-zinc-900 active:scale-[0.98] cursor-pointer"
              >
                <LogOut className="h-3 w-3" />
                <span>Sign out</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 border-t border-zinc-100 bg-[#FAFAFA]/90 px-3 py-1.5 md:hidden">
              <div className="flex min-w-0 items-center gap-1.5">
                <User className="h-3 w-3 shrink-0 text-zinc-400" />
                <span className="truncate text-[10.5px] font-medium text-zinc-500">
                  Browsing public feed · Sign in to report
                </span>
              </div>
              <button
                type="button"
                onClick={() => openAuthView({ view: 'browse' })}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-zinc-200/90 bg-white px-2.5 py-0.5 text-[10.5px] font-semibold text-zinc-900 transition hover:bg-[#F4F4F5] active:scale-[0.98] cursor-pointer"
              >
                <LogIn className="h-3 w-3" />
                <span>Sign in</span>
              </button>
            </div>
          )}

          {/* Expandable Search Bar */}
          {searchBarOpen && (
            <div className="animate-soft-enter border-t border-zinc-200/80 bg-[#FAFAFA] px-3 py-2.5 md:px-6">
              <div className="flex min-w-0 items-center gap-2 rounded-xl border border-zinc-200/90 bg-white px-2.5 py-1.5 focus-within:border-zinc-900 focus-within:ring-2 focus-within:ring-zinc-900/10">
                <Search className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSearchQuery(val);
                    if (val.trim() && activeView !== 'browse') {
                      setActiveView('browse');
                    }
                  }}
                  placeholder="Search title, category, location..."
                  aria-label="Search lost items"
                  className="w-full min-w-0 bg-transparent text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="rounded-md p-0.5 text-zinc-400 transition hover:bg-[#F4F4F5] hover:text-zinc-700 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Top Header Row 2: 3-item Minimalist Monochrome Navbar Strip (Mobile) */}
          <nav
            aria-label="Top navigation"
            className="grid grid-cols-3 items-center gap-1 border-t border-zinc-200/70 bg-white px-2.5 py-2 md:hidden"
          >
            <button
              type="button"
              onClick={() => {
                setPendingRedirect(null);
                setActiveView('how_it_works');
              }}
              className={`inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-[11.5px] transition cursor-pointer ${
                activeView === 'how_it_works'
                  ? 'bg-[#F4F4F5] font-semibold text-zinc-900'
                  : 'font-medium text-zinc-500 hover:bg-[#F4F4F5]/70 hover:text-zinc-900'
              }`}
            >
              <HelpCircle className="h-3.5 w-3.5 shrink-0" />
              <span>How it works</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPendingRedirect(null);
                setActiveView('browse');
              }}
              className={`inline-flex items-center justify-center whitespace-nowrap rounded-xl px-2.5 py-1.5 text-[11.5px] transition cursor-pointer ${
                activeView === 'browse'
                  ? 'bg-[#F4F4F5] font-semibold text-zinc-900'
                  : 'font-medium text-zinc-500 hover:bg-[#F4F4F5]/70 hover:text-zinc-900'
              }`}
            >
              <span>Browse</span>
            </button>

            <button
              type="button"
              onClick={openActivityView}
              className={`inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-[11.5px] transition cursor-pointer ${
                activeView === 'activity'
                  ? 'bg-[#F4F4F5] font-semibold text-zinc-900'
                  : 'font-medium text-zinc-500 hover:bg-[#F4F4F5]/70 hover:text-zinc-900'
              }`}
            >
              <span>My activity</span>
              {totalUnreadBellCount > 0 && (
                <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">
                  {totalUnreadBellCount}
                </span>
              )}
            </button>
          </nav>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="mx-auto w-full max-w-5xl flex-1 space-y-4 px-3.5 py-4 pb-24 md:px-6 md:py-6 md:pb-10">
        {/* VIEW 1: BROWSE (Lost & Found Feed + Inline Verification) */}
        {activeView === 'browse' && (
          <div className="space-y-4">
            {/* Verification Banner Card */}
            <section className="rounded-2xl border border-zinc-200/90 bg-white p-4 shadow-2xs md:px-6 md:py-5">
              <div className="flex items-center gap-4 md:gap-5">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-zinc-200/80 bg-white p-1.5 md:h-20 md:w-20">
                  <img
                    src={brandLogo}
                    alt="Zingtag"
                    className="h-full w-full object-contain"
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-2.5 md:flex md:items-center md:justify-between md:gap-4 md:space-y-0">
                  <h2 className="text-[15.5px] font-bold leading-snug tracking-tight text-zinc-900 md:text-lg">
                    Have you lost the device?
                  </h2>
                  <button
                    type="button"
                    onClick={handleVerifyNowClick}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#18181B] px-4 py-2 text-xs font-bold text-white shadow-2xs transition hover:bg-[#27272A] active:scale-[0.98] cursor-pointer md:px-5 md:py-2.5"
                  >
                    <span>Verify now →</span>
                  </button>
                </div>
              </div>
            </section>

            {/* Lost Items Feed Card */}
            <section className="rounded-2xl border border-zinc-200/90 bg-white p-4 shadow-2xs md:p-6">
                <div className="mb-3.5 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="text-[15.5px] font-bold tracking-tight text-zinc-900">
                      Reported Lost Items
                    </h2>
                    <p className="mt-0.5 text-[11px] font-medium text-zinc-500">
                      {searchQuery.trim()
                        ? `${filteredLostItems.length} of ${lostItems.length} reports matching "${searchQuery.trim()}"`
                        : `${lostItems.length} active reports · tap an item to inspect & verify`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openReportView('lost')}
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-zinc-200/90 bg-[#F4F4F5] px-2.5 py-2 text-[11px] font-semibold text-zinc-900 transition hover:bg-zinc-200/70 active:scale-[0.98] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Report Lost</span>
                  </button>
                </div>

                {isExecutive && unreadExecCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveView('activity')}
                    className="mb-3.5 flex w-full items-center justify-between gap-2 rounded-xl border border-amber-200/90 bg-amber-50/80 px-3 py-2.5 text-left text-[11.5px] text-amber-900 transition hover:bg-amber-100/60 cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2 font-semibold">
                      <ShieldCheck className="h-4 w-4 shrink-0 text-amber-600" />
                      {unreadExecCount} Executive verification alert(s) pending
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-0.5 font-bold text-zinc-900">
                      Review <ArrowRight className="h-3 w-3" />
                    </span>
                  </button>
                )}

                <div className="space-y-3">
                  {filteredLostItems.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-zinc-200 bg-[#FAFAFA] px-4 py-8 text-center">
                      <div className="mx-auto mb-2.5 flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-400">
                        <Search className="h-4 w-4" />
                      </div>
                      <p className="text-[13px] font-bold text-zinc-900">
                        No matching lost items
                      </p>
                      <p className="mt-1 text-[11.5px] text-zinc-500">
                        {searchQuery.trim()
                          ? `No reports matched "${searchQuery.trim()}" in title, description, category, location, or reporter.`
                          : 'No lost items have been reported yet.'}
                      </p>
                      {searchQuery.trim() && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#18181B] px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-[#27272A] active:scale-[0.98] cursor-pointer"
                        >
                          <X className="h-3 w-3" />
                          <span>Clear search</span>
                        </button>
                      )}
                    </div>
                  ) : (
                    <>
                      {activeLostItems.length > 0 && (
                        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                          {activeLostItems.map((item) => renderLostItemCard(item))}
                        </div>
                      )}

                      {solvedLostItems.length > 0 && (
                        <div className="space-y-3">
                          <div
                            className={`flex items-center gap-2.5 ${
                              activeLostItems.length > 0 ? 'pt-2' : 'pt-0.5'
                            }`}
                          >
                            <div className="h-px flex-1 bg-zinc-200/80" />
                            <span className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-zinc-400">
                              <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                              Solved Cases
                            </span>
                            <span className="rounded-full border border-emerald-200/80 bg-emerald-50 px-1.5 py-0.5 text-[9.5px] font-semibold text-emerald-700">
                              {solvedLostItems.length}
                            </span>
                            <div className="h-px flex-1 bg-zinc-200/80" />
                          </div>
                          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                            {solvedLostItems.map((item) =>
                              renderLostItemCard(item)
                            )}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </section>

              <div className="px-1 pt-1 text-center">
                <button
                  type="button"
                  onClick={() => setShowApiKeyFooter((prev) => !prev)}
                  aria-expanded={showApiKeyFooter}
                  className="text-[11px] font-medium text-zinc-400 underline-offset-2 transition hover:text-zinc-600 hover:underline cursor-pointer"
                >
                  Gemini API key
                </button>
                {showApiKeyFooter && (
                  <div className="mx-auto mt-2 flex max-w-md items-center gap-2 rounded-xl border border-zinc-200/90 bg-white px-2.5 py-1.5 text-left focus-within:border-zinc-900 focus-within:ring-2 focus-within:ring-zinc-900/10">
                    <input
                      type="password"
                      value={apiKey}
                      onChange={(e) => {
                        const val = e.target.value;
                        setApiKey(val);
                        setDemoMode(val.trim().length <= 10);
                      }}
                      placeholder="Optional Gemini API key"
                      aria-label="Gemini API key"
                      className="w-full bg-transparent text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
                    />
                    {apiKey && (
                      <button
                        type="button"
                        onClick={() => {
                          setApiKey('');
                          setDemoMode(true);
                        }}
                        aria-label="Clear API key"
                        className="rounded-md p-0.5 text-zinc-400 hover:bg-[#F4F4F5] hover:text-zinc-700 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* VIEW 2: HOW IT WORKS (Dedicated 4-Step Visual Guide) */}
          {activeView === 'how_it_works' && (
            <div className="animate-soft-enter space-y-4">
              <section className="rounded-2xl border border-zinc-200/90 bg-white p-4 shadow-2xs md:p-6">
                <div className="flex items-start gap-3 border-b border-zinc-100 pb-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#18181B] text-white">
                    <HelpCircle className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-[16px] font-bold tracking-tight text-zinc-900">
                      How It Works
                    </h2>
                    <p className="mt-0.5 text-[11.5px] leading-snug text-zinc-500">
                      4-step autonomous intake, AI matching, and executive-verified handover.
                    </p>
                  </div>
                </div>

                <ol className="mt-4 space-y-3.5 md:grid md:grid-cols-2 md:gap-4 md:space-y-0">
                  {HOW_IT_WORKS_STEPS.map((item, idx) => {
                    const StepIcon = item.icon;
                    const isLast = idx === HOW_IT_WORKS_STEPS.length - 1;
                    return (
                      <li
                        key={item.step}
                        className="relative flex items-start gap-3 md:h-full"
                      >
                        {!isLast && (
                          <span
                            aria-hidden="true"
                            className="absolute top-9 left-4.5 h-[calc(100%-0.5rem)] w-px bg-zinc-200 md:hidden"
                          />
                        )}
                        <div className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-zinc-200/90 bg-[#F4F4F5] text-zinc-900">
                          <StepIcon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1 rounded-2xl border border-zinc-200/90 bg-[#FAFAFA] p-3.5 md:h-full">
                          <div className="flex items-center gap-2">
                            <span className="inline-flex h-5 items-center rounded-full bg-[#18181B] px-2 text-[10px] font-bold text-white">
                              Step {item.step}
                            </span>
                            <h3 className="text-[13px] font-bold text-zinc-900">
                              {item.title}
                            </h3>
                          </div>
                          <p className="mt-1.5 text-[11.5px] leading-relaxed text-zinc-600">
                            {item.desc}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ol>

                <div className="mt-5 grid grid-cols-2 gap-2 border-t border-zinc-100 pt-4 md:max-w-md">
                  <button
                    type="button"
                    onClick={() => openReportView('found')}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-[#18181B] px-3 py-3 text-xs font-bold text-white transition hover:bg-[#27272A] active:scale-[0.98] cursor-pointer"
                  >
                    <PackagePlus className="h-4 w-4" />
                    <span>Report an item</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPendingRedirect(null);
                      setActiveView('browse');
                    }}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-zinc-200/90 bg-[#F4F4F5] px-3 py-3 text-xs font-semibold text-zinc-900 transition hover:bg-zinc-200/70 active:scale-[0.98] cursor-pointer"
                  >
                    <Search className="h-4 w-4" />
                    <span>Browse</span>
                  </button>
                </div>
              </section>

              <div className="px-1 pt-1 text-center">
                <button
                  type="button"
                  onClick={() => setShowApiKeyFooter((prev) => !prev)}
                  aria-expanded={showApiKeyFooter}
                  className="text-[11px] font-medium text-zinc-400 underline-offset-2 transition hover:text-zinc-600 hover:underline cursor-pointer"
                >
                  Gemini API key
                </button>
                {showApiKeyFooter && (
                  <div className="mx-auto mt-2 flex max-w-md items-center gap-2 rounded-xl border border-zinc-200/90 bg-white px-2.5 py-1.5 text-left focus-within:border-zinc-900 focus-within:ring-2 focus-within:ring-zinc-900/10">
                    <input
                      type="password"
                      value={apiKey}
                      onChange={(e) => {
                        const val = e.target.value;
                        setApiKey(val);
                        setDemoMode(val.trim().length <= 10);
                      }}
                      placeholder="Optional Gemini API key"
                      aria-label="Gemini API key"
                      className="w-full bg-transparent text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
                    />
                    {apiKey && (
                      <button
                        type="button"
                        onClick={() => {
                          setApiKey('');
                          setDemoMode(true);
                        }}
                        aria-label="Clear API key"
                        className="rounded-md p-0.5 text-zinc-400 hover:bg-[#F4F4F5] hover:text-zinc-700 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* VIEW: AUTH GATE (Sign In / Sign Up when triggered by Report, Activity, or Sign In) */}
          {(activeView === 'auth' ||
            (!currentUser &&
              (activeView === 'report' || activeView === 'activity'))) && (
            <div className="space-y-2.5 md:mx-auto md:max-w-xl">
              {authError && (
                <div
                  role="alert"
                  className="flex items-start justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[11.5px] font-medium text-rose-700"
                >
                  <div className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    <span>{authError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAuthError('')}
                    aria-label="Dismiss authentication error"
                    className="rounded-md p-0.5 text-rose-500 hover:bg-rose-100 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
              <AuthView
                accounts={accounts}
                onLogin={handleLogin}
                onRegister={handleRegister}
                onBack={handleCancelAuth}
                promptMessage={authPromptMessage}
              />
            </div>
          )}

          {/* VIEW 3: REPORT AN ITEM (Unified Lost / Found Form) */}
          {activeView === 'report' && currentUser && (
            <ReportItemForm
              initialType={reportInitialType}
              categories={CATEGORIES}
              currentUser={currentUser}
              onSubmitLostItem={handleSubmitLostItem}
              onSubmitFoundItem={handleSubmitFoundItem}
              onBack={() => setActiveView('browse')}
              submitting={submittingReport}
            />
          )}

          {/* VIEW 4: MY ACTIVITY (Executive Desk OR Strictly Isolated User Activity) */}
          {activeView === 'activity' && currentUser && (
            <div className="space-y-4 md:mx-auto md:max-w-3xl">
              {isExecutive ? (
                <>
                  <div className="flex items-center justify-between gap-2 rounded-2xl border border-zinc-200/90 bg-white px-4 py-2.5 shadow-xs">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="h-2 w-2 shrink-0 rounded-full bg-amber-500" />
                      <span className="truncate font-mono text-xs font-bold text-zinc-900">
                        @{currentUser.username}
                      </span>
                      <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                        Executive Desk
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-zinc-200/90 bg-[#F4F4F5] px-2.5 py-1.5 text-[11px] font-semibold text-zinc-800 transition hover:bg-zinc-200/70 active:scale-[0.98] cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Sign out</span>
                    </button>
                  </div>

                  <ExecutivePanel
                    cases={executiveCases}
                    executiveNotifications={executiveNotifications}
                    onCallParties={handleCallParties}
                    onVerifyCase={handleVerifyCase}
                    onHandoverCase={handleHandoverCase}
                    onMarkExecNotifRead={handleMarkExecNotifRead}
                    onBack={() => setActiveView('browse')}
                  />
                </>
              ) : (
                <MyActivityView
                  currentUser={currentUser}
                  myLostItems={myLostItems}
                  myFoundItems={myFoundItems}
                  myActivityLog={myActivityLog}
                  onOpenReport={openReportView}
                  onInspectLostItem={handleSelectLostItem}
                  onSignOut={handleSignOut}
                />
              )}

              <div className="px-1 pt-1 text-center">
                <button
                  type="button"
                  onClick={() => setShowApiKeyFooter((prev) => !prev)}
                  aria-expanded={showApiKeyFooter}
                  className="text-[11px] font-medium text-zinc-400 underline-offset-2 transition hover:text-zinc-600 hover:underline cursor-pointer"
                >
                  Gemini API key
                </button>
                {showApiKeyFooter && (
                  <div className="mx-auto mt-2 flex max-w-md items-center gap-2 rounded-xl border border-zinc-200/90 bg-white px-2.5 py-1.5 text-left focus-within:border-zinc-900 focus-within:ring-2 focus-within:ring-zinc-900/10">
                    <input
                      type="password"
                      value={apiKey}
                      onChange={(e) => {
                        const val = e.target.value;
                        setApiKey(val);
                        setDemoMode(val.trim().length <= 10);
                      }}
                      placeholder="Optional Gemini API key"
                      aria-label="Gemini API key"
                      className="w-full bg-transparent text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
                    />
                    {apiKey && (
                      <button
                        type="button"
                        onClick={() => {
                          setApiKey('');
                          setDemoMode(true);
                        }}
                        aria-label="Clear API key"
                        className="rounded-md p-0.5 text-zinc-400 hover:bg-[#F4F4F5] hover:text-zinc-700 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </main>

        {/* Bottom Mobile Navbar (Exact same 3 tabs in order) */}
        <nav
          aria-label="Primary mobile navigation"
          className="sticky bottom-0 z-30 grid grid-cols-3 items-center gap-1 border-t border-zinc-200/90 bg-white/95 px-2.5 py-2 backdrop-blur-md md:hidden"
        >
          <button
            type="button"
            onClick={() => {
              setPendingRedirect(null);
              setActiveView('how_it_works');
            }}
            className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-1.5 py-1 text-[10.5px] transition cursor-pointer ${
              activeView === 'how_it_works'
                ? 'bg-[#F4F4F5] font-semibold text-zinc-900'
                : 'font-medium text-zinc-500 hover:bg-[#F4F4F5]/70 hover:text-zinc-900'
            }`}
          >
            <HelpCircle className="h-4 w-4 shrink-0" />
            <span className="whitespace-nowrap">How it works</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setPendingRedirect(null);
              setActiveView('browse');
            }}
            className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-1.5 py-1 text-[10.5px] transition cursor-pointer ${
              activeView === 'browse'
                ? 'bg-[#F4F4F5] font-semibold text-zinc-900'
                : 'font-medium text-zinc-500 hover:bg-[#F4F4F5]/70 hover:text-zinc-900'
            }`}
          >
            <LayoutGrid className="h-4 w-4 shrink-0" />
            <span className="whitespace-nowrap">Browse</span>
          </button>

          <button
            type="button"
            onClick={openActivityView}
            className={`relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-1.5 py-1 text-[10.5px] transition cursor-pointer ${
              activeView === 'activity'
                ? 'bg-[#F4F4F5] font-semibold text-zinc-900'
                : 'font-medium text-zinc-500 hover:bg-[#F4F4F5]/70 hover:text-zinc-900'
            }`}
          >
            <div className="relative">
              <Activity className="h-4 w-4 shrink-0" />
              {totalUnreadBellCount > 0 && (
                <span className="absolute -top-1.5 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[8.5px] font-bold text-white ring-2 ring-white">
                  {totalUnreadBellCount}
                </span>
              )}
            </div>
            <span className="whitespace-nowrap">My activity</span>
          </button>
        </nav>
    </div>
  );
}
