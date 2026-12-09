import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Clock,
  FileText,
  Image as ImageIcon,
  KeyRound,
  Loader2,
  MapPin,
  PackageCheck,
  Phone,
  Search,
  Sparkles,
  Tag,
  Upload,
  User,
  X,
} from 'lucide-react';

const DEFAULT_CATEGORIES = [
  'Electronics',
  'Bags & Wallets',
  'Drinkware',
  'Keys & IDs',
  'Accessories',
  'Other',
];

const TYPE_DEFAULTS = {
  lost: {
    reporterName: 'Person B',
    reporterPhone: '+1 (555) 210-4402',
    title: 'Sony Wireless Headset',
    description: 'Black over-ear Sony wireless headset left near study desk',
    location: 'Campus Library, 2nd floor',
    timestamp: 'Today, 12:10 PM',
  },
  found: {
    reporterName: 'Person A',
    reporterPhone: '+1 (555) 210-4401',
    title: 'Sony Wireless Headset',
    description: 'Found black over-ear Sony headphones / wireless headset on desk',
    location: 'Campus Library, 2nd floor',
    timestamp: 'Today, 11:30 AM',
  },
};

function SectionHeader({ step, icon: Icon, title, subtitle, badge }) {
  return (
    <div className="flex items-start justify-between gap-2.5 border-b border-zinc-100 pb-3">
      <div className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-zinc-200/80 bg-[#F4F4F5] text-zinc-900">
          <Icon className="h-4 w-4" />
        </div>
        <div>
          <div className="flex items-center gap-1.5">
            <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#18181B] px-1 text-[10px] font-semibold text-white">
              {step}
            </span>
            <h3 className="text-[13px] font-semibold tracking-tight text-zinc-900">
              {title}
            </h3>
          </div>
          {subtitle && (
            <p className="mt-0.5 text-[11px] text-zinc-500">{subtitle}</p>
          )}
        </div>
      </div>
      {badge && (
        <span className="shrink-0 rounded-full border border-zinc-200/90 bg-[#F4F4F5] px-2.5 py-0.5 text-[10px] font-semibold text-zinc-600">
          {badge}
        </span>
      )}
    </div>
  );
}

const INPUT_CLASS =
  'w-full rounded-xl border border-zinc-200/90 bg-[#F4F4F5] px-3.5 py-2.5 text-[12.5px] text-zinc-900 placeholder:text-zinc-400 transition focus:border-zinc-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-zinc-900/10';

export default function ReportItemForm({
  initialType = 'found',
  categories = [],
  currentUser = null,
  onSubmitLostItem,
  onSubmitFoundItem,
  onBack,
  submitting = false,
}) {
  const categoryOptions =
    categories.length > 0 ? categories : DEFAULT_CATEGORIES;

  const normalizedInitial = initialType === 'lost' ? 'lost' : 'found';
  const getDefaultReporterName = (type) =>
    currentUser
      ? currentUser.displayName || currentUser.username || ''
      : TYPE_DEFAULTS[type].reporterName;
  const getDefaultReporterPhone = (type) =>
    currentUser ? currentUser.phone || '' : TYPE_DEFAULTS[type].reporterPhone;

  const [reportType, setReportType] = useState(normalizedInitial);

  const [reporterName, setReporterName] = useState(() =>
    getDefaultReporterName(normalizedInitial)
  );
  const [reporterPhone, setReporterPhone] = useState(() =>
    getDefaultReporterPhone(normalizedInitial)
  );
  const [image, setImage] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [title, setTitle] = useState(TYPE_DEFAULTS[normalizedInitial].title);
  const [description, setDescription] = useState(
    TYPE_DEFAULTS[normalizedInitial].description
  );
  const [category, setCategory] = useState(categoryOptions[0]);
  const [location, setLocation] = useState(
    TYPE_DEFAULTS[normalizedInitial].location
  );
  const [timestamp, setTimestamp] = useState(
    TYPE_DEFAULTS[normalizedInitial].timestamp
  );
  const [privateMarks, setPrivateMarks] = useState('');
  const [privateAccessories, setPrivateAccessories] = useState('');

  const touchedRef = useRef({
    reporterName: false,
    reporterPhone: false,
    title: false,
    description: false,
    location: false,
    timestamp: false,
  });

  const cameraInputRef = useRef(null);
  const galleryInputRef = useRef(null);

  const applyTypeSwitch = (nextType) => {
    const normalized = nextType === 'lost' ? 'lost' : 'found';
    const defaults = TYPE_DEFAULTS[normalized];
    setReportType(normalized);

    if (!touchedRef.current.reporterName) {
      setReporterName(getDefaultReporterName(normalized));
    }
    if (!touchedRef.current.reporterPhone) {
      setReporterPhone(getDefaultReporterPhone(normalized));
    }
    if (!touchedRef.current.title) {
      setTitle(defaults.title);
    }
    if (!touchedRef.current.description) {
      setDescription(defaults.description);
    }
    if (!touchedRef.current.location) {
      setLocation(defaults.location);
    }
    if (!touchedRef.current.timestamp) {
      setTimestamp(defaults.timestamp);
    }
  };

  useEffect(() => {
    const normalized = initialType === 'lost' ? 'lost' : 'found';
    applyTypeSwitch(normalized);
  }, [initialType, currentUser]);

  const readImageFile = (file) => {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleImageFileChange = (e) => {
    const file = e.target.files?.[0];
    readImageFile(file);
    e.target.value = '';
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    readImageFile(file);
  };

  const isLost = reportType === 'lost';
  const activeDefaults = TYPE_DEFAULTS[reportType];

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (
      submitting ||
      !reporterName.trim() ||
      !reporterPhone.trim() ||
      !title.trim() ||
      !description.trim() ||
      !location.trim()
    ) {
      return;
    }

    const commonPayload = {
      reporterName: reporterName.trim(),
      reporterPhone: reporterPhone.trim(),
      image: image || null,
      title: title.trim(),
      description: description.trim(),
      category,
      location: location.trim(),
      timestamp: timestamp.trim() || 'Just now',
    };

    if (isLost) {
      await onSubmitLostItem?.({
        ...commonPayload,
        privateMarks: privateMarks.trim(),
        privateAccessories: privateAccessories.trim(),
      });
    } else {
      await onSubmitFoundItem?.(commonPayload);
    }
  };

  return (
    <div className="w-full space-y-3.5 md:mx-auto md:max-w-xl">
      {/* Top Header & Minimalist Segmented Control */}
      <section className="rounded-2xl border border-zinc-200/90 bg-white p-4 shadow-xs">
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onBack}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-zinc-200/90 bg-[#F4F4F5] text-zinc-700 transition hover:bg-zinc-200/70 active:scale-95 cursor-pointer"
              aria-label="Back to lost items"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h2 className="text-[15.5px] font-semibold tracking-tight text-zinc-900">
                {isLost ? 'Report Lost Item' : 'Report Found Item'}
              </h2>
              <p className="mt-0.5 text-[11.5px] leading-snug text-zinc-500">
                {isLost
                  ? 'Submit missing item details to scan found reports immediately.'
                  : 'Found an item? Let AI Detective match it with lost complaints.'}
              </p>
            </div>
          </div>

          <span
            className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
              isLost
                ? 'border-amber-200 bg-amber-50 text-amber-800'
                : 'border-emerald-200 bg-emerald-50 text-emerald-700'
            }`}
          >
            {isLost ? 'Lost' : 'Found'}
          </span>
        </div>

        {/* Minimalist Segmented Control */}
        <div
          role="group"
          aria-label="Report type"
          className="mt-3.5 grid grid-cols-2 gap-1 rounded-xl border border-zinc-200/80 bg-[#F4F4F5] p-1"
        >
          <button
            type="button"
            onClick={() => applyTypeSwitch('lost')}
            aria-pressed={isLost}
            className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-all cursor-pointer ${
              isLost
                ? 'bg-[#18181B] text-white shadow-xs'
                : 'text-zinc-600 hover:bg-white/70 hover:text-zinc-900'
            }`}
          >
            <Search
              className={`h-3.5 w-3.5 ${
                isLost ? 'text-white' : 'text-zinc-500'
              }`}
            />
            <span>I Lost an Item</span>
          </button>

          <button
            type="button"
            onClick={() => applyTypeSwitch('found')}
            aria-pressed={!isLost}
            className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-all cursor-pointer ${
              !isLost
                ? 'bg-[#18181B] text-white shadow-xs'
                : 'text-zinc-600 hover:bg-white/70 hover:text-zinc-900'
            }`}
          >
            <PackageCheck
              className={`h-3.5 w-3.5 ${
                !isLost ? 'text-white' : 'text-zinc-500'
              }`}
            />
            <span>I Found an Item</span>
          </button>
        </div>
      </section>

      <form onSubmit={handleSubmit} className="space-y-3.5">
        {/* Section 1: Contact Details */}
        <section className="space-y-3 rounded-2xl border border-zinc-200/90 bg-white p-4 shadow-xs">
          <SectionHeader
            step="1"
            icon={User}
            title="Contact Details"
            subtitle="Used by the Executive Desk to coordinate verification & handoff"
          />

          <div className="space-y-3">
            <div>
              <label
                htmlFor="report-reporter-name"
                className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-zinc-700"
              >
                <User className="h-3.5 w-3.5 text-zinc-500" />
                Reporter Name
              </label>
              <input
                id="report-reporter-name"
                type="text"
                required
                value={reporterName}
                onChange={(e) => {
                  touchedRef.current.reporterName = true;
                  setReporterName(e.target.value);
                }}
                placeholder={
                  currentUser
                    ? currentUser.displayName || currentUser.username
                    : activeDefaults.reporterName
                }
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label
                htmlFor="report-reporter-phone"
                className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-zinc-700"
              >
                <Phone className="h-3.5 w-3.5 text-zinc-500" />
                Contact Phone
                <span className="font-normal text-zinc-400">
                  (for executive call)
                </span>
              </label>
              <input
                id="report-reporter-phone"
                type="tel"
                required
                value={reporterPhone}
                onChange={(e) => {
                  touchedRef.current.reporterPhone = true;
                  setReporterPhone(e.target.value);
                }}
                placeholder={
                  currentUser
                    ? currentUser.phone || '+1 (555) 000-0000'
                    : activeDefaults.reporterPhone
                }
                className={INPUT_CLASS}
              />
            </div>
          </div>
        </section>

        {/* Section 2: Item Photo */}
        <section className="space-y-3 rounded-2xl border border-zinc-200/90 bg-white p-4 shadow-xs">
          <SectionHeader
            step="2"
            icon={Camera}
            title="Item Photo"
            subtitle={
              isLost
                ? 'Optional reference photo to boost AI visual matching'
                : 'Snap or upload a photo so owners can identify it faster'
            }
            badge="Optional"
          />

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`rounded-2xl border border-dashed p-3.5 text-center transition-colors ${
              isDragging
                ? 'border-zinc-900 bg-zinc-100/90'
                : 'border-zinc-300 bg-[#F4F4F5]/75'
            }`}
          >
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleImageFileChange}
              className="hidden"
            />
            <input
              ref={galleryInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageFileChange}
              className="hidden"
            />

            {image ? (
              <div className="space-y-2.5">
                <div className="relative mx-auto h-40 w-full overflow-hidden rounded-xl border border-zinc-200/90 bg-white shadow-2xs">
                  <img
                    src={image}
                    alt={isLost ? 'Lost item preview' : 'Found item preview'}
                    className="h-full w-full object-contain p-1.5"
                  />
                  <button
                    type="button"
                    onClick={() => setImage('')}
                    className="absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-[#18181B]/85 text-white shadow-xs transition hover:bg-[#18181B] cursor-pointer"
                    title="Remove photo"
                    aria-label="Remove photo"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2 px-1">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                    <Sparkles className="h-3 w-3" />
                    {isLost
                      ? 'Reference photo ready for AI matching'
                      : 'Photo ready for AI matching'}
                  </span>
                  <button
                    type="button"
                    onClick={() => galleryInputRef.current?.click()}
                    className="text-[11px] font-semibold text-zinc-900 underline-offset-2 hover:underline cursor-pointer"
                  >
                    Replace photo
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => cameraInputRef.current?.click()}
                    className="group flex flex-col items-center justify-center gap-2 rounded-xl border border-zinc-200/90 bg-white px-3 py-4 text-zinc-700 shadow-2xs transition hover:border-zinc-400 hover:bg-zinc-50/80 active:scale-[0.98] cursor-pointer"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F4F4F5] text-zinc-900 transition group-hover:bg-[#18181B] group-hover:text-white">
                      <Camera className="h-4.5 w-4.5" />
                    </div>
                    <div className="text-center">
                      <span className="block text-xs font-semibold text-zinc-900">
                        Take Photo
                      </span>
                      <span className="block text-[10.5px] text-zinc-400">
                        Use Camera
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => galleryInputRef.current?.click()}
                    className="group flex flex-col items-center justify-center gap-2 rounded-xl border border-zinc-200/90 bg-white px-3 py-4 text-zinc-700 shadow-2xs transition hover:border-zinc-400 hover:bg-zinc-50/80 active:scale-[0.98] cursor-pointer"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F4F4F5] text-zinc-900 transition group-hover:bg-[#18181B] group-hover:text-white">
                      <ImageIcon className="h-4.5 w-4.5" />
                    </div>
                    <div className="text-center">
                      <span className="block text-xs font-semibold text-zinc-900">
                        Choose File
                      </span>
                      <span className="block text-[10.5px] text-zinc-400">
                        From Gallery
                      </span>
                    </div>
                  </button>
                </div>

                <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-zinc-500">
                  <Upload className="h-3.5 w-3.5 text-zinc-600" />
                  Drag &amp; drop an image here, or tap a tile above
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Section 3: Item & Location Details */}
        <section className="space-y-3 rounded-2xl border border-zinc-200/90 bg-white p-4 shadow-xs">
          <SectionHeader
            step="3"
            icon={FileText}
            title="Item & Location Details"
            subtitle="Accurate names, descriptions, and locations improve AI accuracy"
          />

          <div className="space-y-3">
            <div>
              <label
                htmlFor="report-item-title"
                className="mb-1.5 block text-xs font-semibold text-zinc-700"
              >
                Item Title
              </label>
              <input
                id="report-item-title"
                type="text"
                required
                value={title}
                onChange={(e) => {
                  touchedRef.current.title = true;
                  setTitle(e.target.value);
                }}
                placeholder="e.g., Sony Wireless Headset"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label
                htmlFor="report-item-description"
                className="mb-1.5 block text-xs font-semibold text-zinc-700"
              >
                Description
              </label>
              <textarea
                id="report-item-description"
                rows={3}
                required
                value={description}
                onChange={(e) => {
                  touchedRef.current.description = true;
                  setDescription(e.target.value);
                }}
                placeholder="Describe color, brand, model, or condition..."
                className={`${INPUT_CLASS} resize-none leading-relaxed`}
              />
            </div>

            <div>
              <label
                htmlFor="report-item-category"
                className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-zinc-700"
              >
                <Tag className="h-3.5 w-3.5 text-zinc-500" />
                Category
              </label>
              <select
                id="report-item-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={INPUT_CLASS}
              >
                {categoryOptions.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="border-t border-zinc-100 pt-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="report-item-location"
                    className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-zinc-700"
                  >
                    <MapPin className="h-3.5 w-3.5 text-zinc-500" />
                    {isLost ? 'Lost Location' : 'Found Location'}
                  </label>
                  <input
                    id="report-item-location"
                    type="text"
                    required
                    value={location}
                    onChange={(e) => {
                      touchedRef.current.location = true;
                      setLocation(e.target.value);
                    }}
                    placeholder="Building, floor, or room"
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label
                    htmlFor="report-item-time"
                    className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-zinc-700"
                  >
                    <Clock className="h-3.5 w-3.5 text-zinc-500" />
                    Date &amp; Time
                  </label>
                  <input
                    id="report-item-time"
                    type="text"
                    required
                    value={timestamp}
                    onChange={(e) => {
                      touchedRef.current.timestamp = true;
                      setTimestamp(e.target.value);
                    }}
                    placeholder={`e.g., ${activeDefaults.timestamp}`}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 4: Private Verification Clues (shown only when reporting a Lost item) */}
        {isLost && (
          <section className="space-y-3 rounded-2xl border border-zinc-200/90 bg-white p-4 shadow-xs">
            <SectionHeader
              step="4"
              icon={KeyRound}
              title="Private Verification Clues"
              subtitle="Hidden from public listings · used to confirm your ownership"
              badge="Private"
            />

            <div className="space-y-3">
              <div>
                <label
                  htmlFor="report-private-marks"
                  className="mb-1.5 block text-xs font-semibold text-zinc-700"
                >
                  Unique Marks, Scratches, or Stickers
                </label>
                <input
                  id="report-private-marks"
                  type="text"
                  value={privateMarks}
                  onChange={(e) => setPrivateMarks(e.target.value)}
                  placeholder="e.g., Slight scuff on left ear cup hinge"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label
                  htmlFor="report-private-accessories"
                  className="mb-1.5 block text-xs font-semibold text-zinc-700"
                >
                  Accessories or Contents Inside
                </label>
                <input
                  id="report-private-accessories"
                  type="text"
                  value={privateAccessories}
                  onChange={(e) => setPrivateAccessories(e.target.value)}
                  placeholder="e.g., Red guitar pick and short USB-C cable"
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          </section>
        )}

        {/* Submit CTA */}
        <div className="pt-0.5">
          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#18181B] px-4 py-3.5 text-[13px] font-semibold text-white shadow-xs transition hover:bg-[#27272A] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : isLost ? (
              <Search className="h-4 w-4" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            <span>
              {submitting
                ? isLost
                  ? 'Checking Found Matches...'
                  : 'Matching with AI Detective...'
                : isLost
                ? 'Submit Lost Report & Check Matches'
                : 'Submit Found Report & Detect Matches'}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
}
