import { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  Phone,
  User,
  UserPlus,
} from 'lucide-react';
import brandLogo from '../assets/brand-logo.jpg';

export default function AuthView({
  accounts = [],
  onLogin,
  onRegister,
  onBack,
  onCancel,
  promptMessage,
}) {
  const handleBack = onBack || onCancel;
  const [mode, setMode] = useState('signin'); // 'signin' | 'signup'
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  const [submitting, setSubmitting] = useState(false);

  const isSignUp = mode === 'signup';

  const handleModeSwitch = (nextMode) => {
    setMode(nextMode);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setError('');

    const cleanUsername = username.trim();
    if (!cleanUsername) {
      setError('Please enter your username.');
      return;
    }

    if (!password) {
      setError('Please enter your password.');
      return;
    }

    if (isSignUp) {
      if (/\s/.test(cleanUsername) || cleanUsername.length < 2) {
        setError('Username must be at least 2 characters with no spaces.');
        return;
      }
      if (password.length < 4) {
        setError('Password must be at least 4 characters.');
        return;
      }

      const duplicate = accounts.some(
        (acc) => acc.username?.toLowerCase() === cleanUsername.toLowerCase()
      );
      if (duplicate) {
        setError(`Username "@${cleanUsername}" is already taken. Sign in instead.`);
        return;
      }

      setSubmitting(true);
      try {
        const result = await onRegister?.({
          username: cleanUsername,
          password,
          displayName: displayName.trim(),
          phone: phone.trim(),
        });

        if (result && result.ok === false) {
          setError(result.error || 'Could not create account. Please try again.');
        }
      } finally {
        setSubmitting(false);
      }
      return;
    }

    setSubmitting(true);
    try {
      const result = await onLogin?.({
        username: cleanUsername,
        password,
      });

      if (result && result.ok === false) {
        setError(result.error || 'Invalid username or password.');
      } else if (!result && accounts.length > 0) {
        const matched = accounts.find(
          (acc) =>
            acc.username?.toLowerCase() === cleanUsername.toLowerCase() &&
            acc.password === password
        );
        if (!matched) {
          setError('Invalid username or password.');
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full animate-soft-enter md:mx-auto md:max-w-xl">
      {handleBack && (
        <div className="mb-2.5 flex items-center">
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200/90 bg-white px-3 py-1.5 text-[11.5px] font-semibold text-zinc-700 shadow-2xs transition hover:bg-[#F4F4F5] hover:text-zinc-900 active:scale-[0.98] cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Browse</span>
          </button>
        </div>
      )}

      {/* Main Auth Card */}
      <section className="rounded-2xl border border-zinc-200/90 bg-white p-4 shadow-xs">
        {/* Brand Header */}
        <div className="mb-4 flex items-center gap-3 border-b border-zinc-100 pb-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xs">
            <img
              src={brandLogo}
              alt="Zingtag"
              className="h-full w-full object-contain p-1"
            />
          </div>
          <div className="min-w-0">
            <h2 className="text-[15.5px] font-bold tracking-tight text-zinc-900">
              {isSignUp
                ? 'Create Your Account'
                : promptMessage
                ? 'Sign In to Continue'
                : 'Sign In to My Activity'}
            </h2>
            <p className="mt-0.5 text-[11px] leading-snug text-zinc-500">
              {promptMessage ||
                (isSignUp
                  ? 'Start with a clean personal workspace for your reports & updates'
                  : 'Access your private lost/found reports, alerts & handoff codes')}
            </p>
          </div>
        </div>

        {/* Mode Toggle */}
        <div
          role="tablist"
          aria-label="Authentication mode"
          className="mb-4 grid grid-cols-2 gap-1 rounded-xl border border-zinc-200/80 bg-[#F4F4F5] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={!isSignUp}
            onClick={() => handleModeSwitch('signin')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-[11.5px] font-semibold transition cursor-pointer ${
              !isSignUp
                ? 'bg-[#18181B] text-white shadow-2xs'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            <LogIn className="h-3.5 w-3.5" />
            <span>Sign In</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={isSignUp}
            onClick={() => handleModeSwitch('signup')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-[11.5px] font-semibold transition cursor-pointer ${
              isSignUp
                ? 'bg-[#18181B] text-white shadow-2xs'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>Create Account</span>
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-3" noValidate>
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-[11.5px] font-medium text-rose-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="auth-username"
              className="mb-1 block text-[11px] font-semibold text-zinc-700"
            >
              Username
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
              <input
                id="auth-username"
                name="username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  if (error) setError('');
                }}
                placeholder="e.g. alex_m"
                className="w-full rounded-xl border border-zinc-200 bg-white py-2.5 pr-3 pl-9 text-xs text-zinc-900 placeholder:text-zinc-400 transition focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="mb-1 block text-[11px] font-semibold text-zinc-700"
            >
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
              <input
                id="auth-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={isSignUp ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError('');
                }}
                placeholder={isSignUp ? 'Create a password (4+ chars)' : 'Enter your password'}
                className="w-full rounded-xl border border-zinc-200 bg-white py-2.5 pr-9 pl-9 text-xs text-zinc-900 placeholder:text-zinc-400 transition focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-zinc-400 transition hover:bg-[#F4F4F5] hover:text-zinc-700 cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="h-3.5 w-3.5" />
                ) : (
                  <Eye className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </div>

          {isSignUp && (
            <div className="grid grid-cols-1 gap-3 pt-0.5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="auth-display-name"
                  className="mb-1 block text-[11px] font-semibold text-zinc-700"
                >
                  Display Name <span className="font-normal text-zinc-400">(optional)</span>
                </label>
                <input
                  id="auth-display-name"
                  name="displayName"
                  type="text"
                  autoComplete="name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Your name"
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-xs text-zinc-900 placeholder:text-zinc-400 transition focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="auth-phone"
                  className="mb-1 block text-[11px] font-semibold text-zinc-700"
                >
                  Phone <span className="font-normal text-zinc-400">(optional)</span>
                </label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
                  <input
                    id="auth-phone"
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+1 (555) 000-0000"
                    className="w-full rounded-xl border border-zinc-200 bg-white py-2.5 pr-3 pl-9 text-xs text-zinc-900 placeholder:text-zinc-400 transition focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="mt-1 flex w-full items-center justify-center gap-2 rounded-xl bg-[#18181B] px-4 py-3 text-xs font-semibold text-white shadow-2xs transition hover:bg-[#27272A] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
          >
            {isSignUp ? <UserPlus className="h-3.5 w-3.5" /> : <LogIn className="h-3.5 w-3.5" />}
            <span>
              {submitting
                ? isSignUp
                  ? 'Creating Account...'
                  : 'Signing In...'
                : isSignUp
                ? 'Create Account & Continue'
                : 'Sign In'}
            </span>
          </button>
        </form>
      </section>
    </div>
  );
}
