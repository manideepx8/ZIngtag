const svgToDataUri = (svg) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(svg.trim())}`;

export const ITEM_IMAGES = {
  sonyHeadphones: svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160">
      <rect width="160" height="160" rx="16" fill="#ffffff"/>
      <path d="M38 86 C38 42, 122 42, 122 86" fill="none" stroke="#1f2937" stroke-width="11" stroke-linecap="round"/>
      <path d="M44 82 C44 48, 116 48, 116 82" fill="none" stroke="#374151" stroke-width="3" stroke-linecap="round"/>
      <rect x="28" y="80" width="22" height="44" rx="11" fill="#111827"/>
      <rect x="33" y="84" width="14" height="36" rx="7" fill="#1f2937"/>
      <rect x="110" y="80" width="22" height="44" rx="11" fill="#111827"/>
      <rect x="113" y="84" width="14" height="36" rx="7" fill="#1f2937"/>
      <ellipse cx="44" cy="102" rx="8" ry="18" fill="#374151"/>
      <ellipse cx="116" cy="102" rx="8" ry="18" fill="#374151"/>
      <circle cx="34" cy="90" r="1.5" fill="#9ca3af"/>
      <circle cx="126" cy="90" r="1.5" fill="#9ca3af"/>
    </svg>
  `),
  leatherWallet: svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160">
      <rect width="160" height="160" rx="16" fill="#f8fafc"/>
      <rect x="28" y="48" width="104" height="68" rx="10" fill="#9a5b25"/>
      <rect x="34" y="54" width="92" height="56" rx="7" fill="none" stroke="#d99b66" stroke-width="1.5" stroke-dasharray="4 3"/>
      <path d="M98 72 H134 V92 H98 C92 92, 92 72, 98 72 Z" fill="#7c4518"/>
      <circle cx="104" cy="82" r="4" fill="#fbbf24"/>
    </svg>
  `),
  hydroFlask: svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160">
      <rect width="160" height="160" rx="16" fill="#f8fafc"/>
      <rect x="65" y="24" width="30" height="14" rx="4" fill="#111827"/>
      <rect x="68" y="38" width="24" height="8" fill="#94a3b8"/>
      <rect x="54" y="46" width="52" height="88" rx="12" fill="#1e293b"/>
      <rect x="60" y="54" width="8" height="72" rx="4" fill="#334155"/>
      <polygon points="78,108 86,120 70,120" fill="#facc15"/>
    </svg>
  `),
  macCharger: svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160">
      <rect width="160" height="160" rx="16" fill="#f8fafc"/>
      <rect x="44" y="38" width="54" height="54" rx="10" fill="#e2e8f0" stroke="#cbd5e1" stroke-width="2"/>
      <path d="M98 65 H122 C130 65, 130 112, 114 112 H52" fill="none" stroke="#64748b" stroke-width="5" stroke-linecap="round"/>
      <rect x="108" y="82" width="12" height="10" rx="2" fill="#22c55e"/>
      <rect x="42" y="106" width="16" height="12" rx="3" fill="#94a3b8"/>
    </svg>
  `),
};

export const CATEGORIES = [
  'Electronics',
  'Bags & Wallets',
  'Drinkware',
  'Keys & IDs',
  'Accessories',
  'Other',
];

export const EXECUTIVE_STATUSES = {
  NONE: 'none',
  PENDING_VERIFICATION: 'pending_verification',
  VERIFIED: 'verified',
  HANDED_OVER: 'handed_over',
};

export const INITIAL_ACCOUNTS = [
  {
    username: 'person_b',
    password: 'pass123',
    displayName: 'Person B',
    phone: '+1 (555) 210-4402',
    role: 'user',
  },
  {
    username: 'person_a',
    password: 'pass123',
    displayName: 'Person A',
    phone: '+1 (555) 210-4401',
    role: 'user',
  },
  {
    username: 'executive',
    password: 'exec123',
    displayName: 'Executive Desk',
    phone: '+1 (555) 900-0001',
    role: 'executive',
  },
];

export const INITIAL_LOST_ITEMS = [
  {
    id: 'lost-1',
    ownerUsername: 'person_b',
    title: 'Sony WH-1000XM5 Headphones (Black)',
    category: 'Electronics',
    description: 'Lost near Campus Library, 2nd floor. Left on study desk',
    timestamp: 'Today, 10:15 AM',
    hoursAgo: 2,
    location: 'Campus Library',
    locationDetail: 'Campus Library, 2nd floor',
    image: ITEM_IMAGES.sonyHeadphones,
    reporterName: 'Person B',
    reporterPhone: '+1 (555) 210-4402',
    status: 'potential_match',
    matchedFoundId: 'found-1',
    matchConfidence: 96,
    matchSummary:
      'Visual match on matte black over-ear silhouette, same building (Campus Library, 2nd floor), found 75 mins after reported loss.',
    executiveStatus: EXECUTIVE_STATUSES.PENDING_VERIFICATION,
    callLogged: false,
    handedOverAt: null,
    privateDetails: {
      summary:
        'Inside case: red guitar pick and short USB-C charging cable. Exterior: slight scuff on the left ear cup hinge.',
      keywords: [
        'red',
        'guitar',
        'pick',
        'cable',
        'charging',
        'usb',
        'scuff',
        'left',
        'ear',
        'cup',
        'hinge',
      ],
      defaultQuestions: [
        '1. What specific items or accessories were inside or attached to the case?',
        '2. Are there any unique scratches, markings, or stickers on the exterior?',
      ],
    },
    handoffCode: null,
  },
  {
    id: 'lost-2',
    ownerUsername: 'alex_m',
    title: 'Tan Leather Bi-Fold Wallet',
    category: 'Bags & Wallets',
    description: 'Dropped near Student Union food court seating area',
    timestamp: 'Today, 9:05 AM',
    hoursAgo: 3.5,
    location: 'Student Union',
    locationDetail: 'Student Union, 1st floor food court',
    image: ITEM_IMAGES.leatherWallet,
    reporterName: 'Maya Lin',
    reporterPhone: '+1 (555) 210-4419',
    status: 'searching',
    matchedFoundId: null,
    matchConfidence: null,
    matchSummary: null,
    executiveStatus: EXECUTIVE_STATUSES.NONE,
    callLogged: false,
    handedOverAt: null,
    privateDetails: {
      summary:
        'Contains blue campus transit pass and coffee punch card. Exterior has a small ink stain near the bottom right corner.',
      keywords: [
        'blue',
        'transit',
        'pass',
        'card',
        'coffee',
        'ink',
        'stain',
        'corner',
        'right',
      ],
      defaultQuestions: [
        '1. Which specific cards or passes were tucked inside the wallet?',
        '2. Can you describe any distinct stain, tear, or monogram on the leather?',
      ],
    },
    handoffCode: null,
  },
  {
    id: 'lost-3',
    ownerUsername: 'priya_k',
    title: 'Matte Black Hydro Flask (32 oz)',
    category: 'Drinkware',
    description: 'Left outside Engineering Hall Room 204 after morning lecture',
    timestamp: 'Yesterday, 4:30 PM',
    hoursAgo: 20,
    location: 'Engineering Hall',
    locationDetail: 'Engineering Hall, Room 204',
    image: ITEM_IMAGES.hydroFlask,
    reporterName: 'Jordan Patel',
    reporterPhone: '+1 (555) 210-4435',
    status: 'searching',
    matchedFoundId: null,
    matchConfidence: null,
    matchSummary: null,
    executiveStatus: EXECUTIVE_STATUSES.NONE,
    callLogged: false,
    handedOverAt: null,
    privateDetails: {
      summary:
        'Has a yellow mountain peak sticker near the base and a tiny dent on the stainless rim.',
      keywords: ['yellow', 'mountain', 'sticker', 'base', 'dent', 'rim', 'stainless'],
      defaultQuestions: [
        '1. What sticker or decal is placed near the bottom of the bottle?',
        '2. Is there any physical dent or wear on the bottle or cap?',
      ],
    },
    handoffCode: null,
  },
  {
    id: 'lost-4',
    ownerUsername: 'sam_r',
    title: 'Apple 96W USB-C Charger & Cable',
    category: 'Electronics',
    description: 'Left plugged in at Science Atrium study counter',
    timestamp: 'Today, 11:00 AM',
    hoursAgo: 1.5,
    location: 'Science Atrium',
    locationDetail: 'Science Atrium, 1st floor',
    image: ITEM_IMAGES.macCharger,
    reporterName: 'Sam Rivera',
    reporterPhone: '+1 (555) 210-4472',
    status: 'searching',
    matchedFoundId: null,
    matchConfidence: null,
    matchSummary: null,
    executiveStatus: EXECUTIVE_STATUSES.NONE,
    callLogged: false,
    handedOverAt: null,
    privateDetails: {
      summary:
        'Neon green velcro strap wrapped around the cord and small tape label reading Rm 312.',
      keywords: ['green', 'neon', 'velcro', 'strap', 'tape', '312', 'label'],
      defaultQuestions: [
        '1. What color or type of strap is used to wrap the charging cable?',
        '2. Is there any handwritten label or tape attached to the power brick?',
      ],
    },
    handoffCode: null,
  },
];

export const INITIAL_FOUND_ITEMS = [
  {
    id: 'found-1',
    ownerUsername: 'person_a',
    title: 'Black Over-Ear Sony Headphones',
    category: 'Electronics',
    description: 'Found black over-ear Sony headphones / wireless headset on desk',
    location: 'Campus Library, 2nd floor',
    timestamp: 'Today, 11:30 AM',
    hoursAgo: 1,
    image: ITEM_IMAGES.sonyHeadphones,
    reporterName: 'Person A',
    reporterPhone: '+1 (555) 210-4401',
    finderName: 'Campus Library Help Desk',
    handoffLocation: 'Campus Library, 2nd Floor Reference Desk',
    executiveStatus: EXECUTIVE_STATUSES.PENDING_VERIFICATION,
    callLogged: false,
    handedOverAt: null,
  },
  {
    id: 'found-2',
    ownerUsername: 'union_desk',
    title: 'Brown Leather Wallet',
    category: 'Bags & Wallets',
    description: 'Turned in near Student Union espresso bar seating',
    location: 'Student Union, 1st floor',
    timestamp: 'Today, 9:50 AM',
    hoursAgo: 2.5,
    image: ITEM_IMAGES.leatherWallet,
    reporterName: 'Alex Kim',
    reporterPhone: '+1 (555) 210-4408',
    finderName: 'Student Union Info Desk',
    handoffLocation: 'Student Union Lost & Found Booth',
    executiveStatus: EXECUTIVE_STATUSES.NONE,
    callLogged: false,
    handedOverAt: null,
  },
];

export const INITIAL_NOTIFICATIONS = [
  {
    id: 'notif-1',
    ownerUsername: 'person_b',
    lostItemId: 'lost-1',
    foundItemId: 'found-1',
    title: 'Potential Match Found!',
    message:
      'We found a likely match for your missing Sony Headphones. Check the top-right notification bell icon or view candidate below.',
    timestamp: 'Just now',
    unread: true,
    type: 'match',
  },
];

export const INITIAL_EXECUTIVE_CASES = [
  {
    id: 'case-1',
    lostItem: INITIAL_LOST_ITEMS[0],
    foundItem: INITIAL_FOUND_ITEMS[0],
    confidence: 96,
    matchReason:
      'Visual match on matte black over-ear silhouette, same building (Campus Library, 2nd floor), found 75 mins after reported loss.',
    status: EXECUTIVE_STATUSES.PENDING_VERIFICATION,
    callLogged: false,
    callTimestamp: null,
    verifiedAt: null,
    handedOverAt: null,
    handoffCode: null,
  },
];

export const INITIAL_EXECUTIVE_NOTIFICATIONS = [
  {
    id: 'exec-notif-1',
    caseId: 'case-1',
    ownerUsername: 'executive',
    targetUsernames: ['person_b', 'person_a'],
    title: 'Two Complaints Matched — Verification Needed',
    message:
      'Found report (Person A) and Lost report (Person B) for Sony WH-1000XM5 Headphones are matched (96%). Can you verify?',
    timestamp: 'Just now',
    unread: true,
  },
];

export function createExecutiveCase({
  lostItem,
  foundItem,
  confidence = 85,
  matchReason = '',
  id = `case-${lostItem.id}-${foundItem.id}`,
}) {
  return {
    id,
    lostItem,
    foundItem,
    confidence,
    matchReason,
    status: EXECUTIVE_STATUSES.PENDING_VERIFICATION,
    callLogged: false,
    callTimestamp: null,
    verifiedAt: null,
    handedOverAt: null,
    handoffCode: null,
  };
}

export function createExecutiveNotification({
  caseId,
  lostItem,
  foundItem,
  confidence,
  id = `exec-notif-${Date.now()}-${lostItem.id}`,
}) {
  const foundBy = foundItem?.reporterName || foundItem?.finderName || 'Person A';
  const lostBy = lostItem?.reporterName || 'Person B';
  const targetUsernames = [lostItem?.ownerUsername, foundItem?.ownerUsername].filter(Boolean);
  return {
    id,
    caseId,
    ownerUsername: 'executive',
    targetUsernames,
    title: 'Two Complaints Matched — Verification Needed',
    message: `Found report (${foundBy}) and Lost report (${lostBy}) for ${lostItem.title} are matched (${confidence}%). Can you verify?`,
    timestamp: 'Just now',
    unread: true,
  };
}
