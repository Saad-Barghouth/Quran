import { useMemo, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronDown,
  Eye,
  EyeOff,
  Loader2,
  LogIn,
  Mail,
  ShieldCheck,
  User,
  UserPlus
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useAuth } from '@/context/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLogo from '@/components/app-logo';
import { isNativePlatform } from '@/lib/platform';

type AuthMode = 'signin' | 'signup';

type FloatingLight = {
  size: number;
  top: string;
  right?: string;
  left?: string;
  color: string;
  delay: number;
  duration: number;
};

export default function AuthPage() {
  const navigate = useNavigate();
  const {
    isAuthenticated,
    authEnabled,
    continueAsGuest,
    signIn,
    signUp,
    sendPasswordReset,
    signInWithProvider,
    availableOAuthProviders
  } = useAuth();

  const [mode, setMode] = useState<AuthMode>('signin');
  const [displayNameInput, setDisplayNameInput] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [oauthBusy, setOauthBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [cardTilt, setCardTilt] = useState({ x: 0, y: 0 });
  const prefersReducedMotion = useReducedMotion();
  const reduceMotion = Boolean(prefersReducedMotion) || isNativePlatform();

  const highlights = useMemo(
    () => [
      'حفظ التقدم والإنجازات لكل فرد في العائلة بشكل منفصل.',
      'مزامنة بيانات القراءة والتحفيظ عبر الأجهزة بشكل تلقائي.',
      'العودة من نفس آخر نقطة توقفت عندها بدون فقدان البيانات.'
    ],
    []
  );

  const floatingLights = useMemo<FloatingLight[]>(
    () =>
      reduceMotion
        ? [
            { size: 42, top: '14%', right: '9%', color: 'bg-emerald-300/28', delay: 0, duration: 0 },
            { size: 34, top: '73%', left: '10%', color: 'bg-amber-200/30', delay: 0, duration: 0 }
          ]
        : [
            { size: 52, top: '10%', right: '7%', color: 'bg-emerald-300/35', delay: 0, duration: 11 },
            { size: 38, top: '19%', left: '14%', color: 'bg-amber-300/35', delay: 0.6, duration: 9 },
            { size: 62, top: '44%', right: '3%', color: 'bg-teal-300/25', delay: 1.2, duration: 13 },
            { size: 46, top: '62%', left: '8%', color: 'bg-emerald-200/35', delay: 0.8, duration: 10.5 },
            { size: 34, top: '78%', right: '18%', color: 'bg-amber-200/40', delay: 0.2, duration: 8.8 }
          ],
    [reduceMotion]
  );

  const isSignUp = mode === 'signup';

  const welcomeTitle = useMemo(() => {
    if (!isSignUp) {
      return 'عودة مباركة';
    }
    const cleanName = displayNameInput.trim();
    if (cleanName) {
      return `أهلاً ${cleanName.split(' ')[0]}`;
    }
    const alias = email
      .trim()
      .split('@')[0]
      .replace(/[._-]+/g, ' ')
      .trim()
      .split(' ')[0];
    return alias ? `أهلاً ${alias}` : 'ابدأ رحلتك القرآنية';
  }, [displayNameInput, email, isSignUp]);

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setErrorMessage(null);
    setSuccessMessage(null);
    setPassword('');
    setShowPassword(false);
  };

  const enterGuestMode = () => {
    continueAsGuest();
    navigate('/', { replace: true });
  };

  const handleGoogleSignIn = async () => {
    setOauthBusy(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    const result = await signInWithProvider('google');
    if (result.error) {
      setErrorMessage(result.error);
    }
    setOauthBusy(false);
  };

  const handlePasswordReset = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setSubmitting(true);
    const result = await sendPasswordReset(email);
    if (result.error) {
      setErrorMessage(result.error);
    } else if (result.message) {
      setSuccessMessage(result.message);
    }
    setSubmitting(false);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    const emailAlias = email
      .trim()
      .split('@')[0]
      .replace(/[._-]+/g, ' ')
      .trim();
    const generatedDisplayName = displayNameInput.trim() || emailAlias || 'مستخدم جديد';

    const result = isSignUp
      ? await signUp(email.trim(), password, generatedDisplayName)
      : await signIn(email.trim(), password);

    if (result.error) {
      setErrorMessage(result.error);
    } else if (result.message) {
      setSuccessMessage(result.message);
    }

    setSubmitting(false);
  };

  const formBusy = submitting || oauthBusy;

  const updateCardTilt = (event: React.MouseEvent<HTMLDivElement>) => {
    if (reduceMotion) {
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width - 0.5) * 8;
    const y = ((event.clientY - rect.top) / rect.height - 0.5) * -8;
    setCardTilt({ x, y });
  };

  const resetCardTilt = () => {
    setCardTilt({ x: 0, y: 0 });
  };

  return (
    <div className="relative min-h-[100dvh] overflow-hidden spiritual-page-bg px-3 py-3 sm:px-4 sm:py-5" dir="rtl">
      <div className="pointer-events-none absolute inset-0">
        <div className="auth-noor-grid absolute inset-0 opacity-80" />
        <motion.div
          className="absolute -right-20 -top-24 h-72 w-72 rounded-full bg-emerald-400/18 blur-3xl"
          animate={reduceMotion ? undefined : { x: [0, -18, 0], y: [0, 20, 0], scale: [1, 1.08, 1] }}
          transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className="absolute -left-16 bottom-12 h-64 w-64 rounded-full bg-amber-300/18 blur-3xl"
          animate={reduceMotion ? undefined : { x: [0, 16, 0], y: [0, -24, 0], scale: [1, 1.12, 1] }}
          transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut', delay: 0.8 }}
        />
        <motion.div
          className="absolute left-1/2 top-1/2 h-56 w-56 -translate-x-1/2 -translate-y-1/2 rounded-full bg-teal-300/12 blur-3xl"
          animate={reduceMotion ? undefined : { rotate: [0, 24, -12, 0], scale: [1, 1.06, 1] }}
          transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
        />
        {floatingLights.map((light, index) => (
          <motion.span
            key={`${light.top}-${light.right ?? light.left ?? index}`}
            className={`absolute rounded-full blur-2xl ${light.color}`}
            style={{
              width: light.size,
              height: light.size,
              top: light.top,
              right: light.right,
              left: light.left
            }}
            animate={
              reduceMotion
                ? undefined
                : {
                    y: [0, -14, 0],
                    x: [0, index % 2 === 0 ? 8 : -8, 0],
                    opacity: [0.45, 0.9, 0.45]
                  }
            }
            transition={{
              duration: light.duration,
              repeat: Infinity,
              ease: 'easeInOut',
              delay: light.delay
            }}
          />
        ))}
      </div>

      <motion.div
        className="relative z-10 mx-auto max-w-5xl"
        initial={reduceMotion ? false : { opacity: 0, y: 12 }}
        animate={reduceMotion ? undefined : { opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: 'easeOut' }}
      >
        <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-[1.05fr_1fr] lg:items-stretch">
          <motion.div
            className="hidden lg:block"
            initial={reduceMotion ? false : { opacity: 0, x: 22 }}
            animate={reduceMotion ? undefined : { opacity: 1, x: 0 }}
            transition={{ duration: 0.5, ease: 'easeOut', delay: 0.08 }}
          >
            <Card className="spiritual-surface relative h-full overflow-hidden">
              <CardContent className="relative h-full px-7 py-7">
                <div className="pointer-events-none absolute inset-x-8 top-0 h-24 rounded-b-[34px] bg-gradient-to-b from-white/85 via-emerald-50/35 to-transparent" />
                <div className="flex h-full flex-col justify-between">
                  <div>
                    <div className="islamic-ornament mb-8 overflow-visible rounded-[32px] border border-emerald-200/90 bg-white/95 px-6 pb-6 pt-10 shadow-[0_18px_42px_rgba(16,129,98,0.16)]">
                      <div className="mb-6 flex items-center justify-center py-2">
                        <div className="relative shrink-0">
                          <motion.div
                            className="pointer-events-none absolute -inset-6 rounded-[2.9rem] border border-amber-300/60 border-dashed"
                            animate={reduceMotion ? undefined : { rotate: [360, 0] }}
                            transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
                          />
                          <motion.div
                            className="pointer-events-none absolute -inset-4 rounded-[2.6rem] border border-emerald-300/65"
                            animate={reduceMotion ? undefined : { rotate: [0, 360] }}
                            transition={{ duration: 15, repeat: Infinity, ease: 'linear' }}
                          />
                          <div className="pointer-events-none absolute -inset-3 rounded-[2.4rem] bg-gradient-to-br from-emerald-500/45 via-teal-400/25 to-amber-300/35 blur-xl" />
                          <div className="pointer-events-none absolute -inset-1.5 rounded-[2.15rem] border border-white/80" />
                          <motion.div
                            animate={reduceMotion ? undefined : { y: [0, -3, 0], rotate: [0, 1, -1, 0] }}
                            transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
                          >
                            <AppLogo
                              size="2xl"
                              priority
                              animated={!reduceMotion}
                              className="relative rounded-[2rem] border-[3px] border-white/95 shadow-[0_20px_45px_rgba(15,99,77,0.35)]"
                            />
                          </motion.div>
                        </div>
                      </div>
                      <div className="text-center">
                        <p className="text-lg font-bold text-slate-900">المصحف الذكي</p>
                        <p className="text-sm text-slate-500">رحلة روحانية منظمة للأسرة</p>
                      </div>
                    </div>

                    <h2 className="mb-2 text-2xl font-bold text-slate-900">حسابك يحفظ رحلتك اليومية</h2>
                    <p className="mb-7 text-sm leading-7 text-slate-600">
                      أنشئ حسابًا لكل مستخدم داخل البيت، وتابع القراءة والحفظ والتحديات بنفس التقدم دائمًا.
                    </p>

                    <div className="space-y-3">
                      {highlights.map((item, index) => (
                        <motion.div
                          key={item}
                          className="flex items-start gap-2 rounded-xl border border-emerald-100 bg-white/70 px-3 py-2.5 text-sm text-slate-700"
                          initial={reduceMotion ? false : { opacity: 0, x: 14 }}
                          animate={reduceMotion ? undefined : { opacity: 1, x: 0 }}
                          transition={{ duration: 0.32, ease: 'easeOut', delay: 0.08 + index * 0.08 }}
                        >
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                          <p className="leading-6">{item}</p>
                        </motion.div>
                      ))}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div
            className="w-full"
            initial={reduceMotion ? false : { opacity: 0, x: -20, scale: 0.98 }}
            animate={
              reduceMotion
                ? undefined
                : { opacity: 1, x: 0, scale: 1, rotateX: cardTilt.y, rotateY: cardTilt.x }
            }
            transition={{ duration: 0.45, ease: 'easeOut' }}
            onMouseMove={reduceMotion ? undefined : updateCardTilt}
            onMouseLeave={reduceMotion ? undefined : resetCardTilt}
            style={reduceMotion ? undefined : { transformStyle: 'preserve-3d' }}
          >
            <Card className="spiritual-surface auth-form-card relative w-full overflow-hidden will-change-transform">
              <CardHeader className="space-y-3 px-4 pb-0 pt-5 sm:px-6 sm:pt-6">
                <motion.div
                  className="h-[3px] w-24 rounded-full bg-gradient-to-r from-emerald-500 via-teal-500 to-amber-400"
                  initial={reduceMotion ? false : { scaleX: 0, opacity: 0 }}
                  animate={reduceMotion ? undefined : { scaleX: 1, opacity: 1 }}
                  transition={{ duration: 0.5, ease: 'easeOut' }}
                  style={{ transformOrigin: 'right center' }}
                />

                <div className="mx-auto w-full max-w-sm rounded-[26px] border border-emerald-200 bg-white/95 px-4 py-4 shadow-[0_14px_30px_rgba(16,129,98,0.14)] lg:hidden">
                  <div className="flex flex-col items-center gap-2 text-center">
                    <div className="relative shrink-0">
                      <AppLogo
                        size="2xl"
                        priority
                        animated={!reduceMotion}
                        className="relative h-20 w-20 rounded-[1.75rem] border-[3px] border-white/95 shadow-[0_18px_40px_rgba(15,99,77,0.32)] sm:h-24 sm:w-24"
                      />
                    </div>
                    <p className="text-base font-bold text-slate-900">المصحف الذكي</p>
                    <p className="text-xs text-slate-500">Smart Quran App</p>
                  </div>
                </div>

                <div>
                  <CardTitle className="text-xl font-bold text-slate-900 sm:text-2xl">
                    {isSignUp ? 'إنشاء حساب جديد' : 'تسجيل الدخول'}
                  </CardTitle>
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.p
                      key={welcomeTitle}
                      className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700"
                      initial={reduceMotion ? false : { opacity: 0, y: 6 }}
                      animate={reduceMotion ? undefined : { opacity: 1, y: 0 }}
                      exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
                      transition={{ duration: 0.2 }}
                    >
                      {welcomeTitle}
                    </motion.p>
                  </AnimatePresence>
                  <p className="mt-1 text-sm text-slate-500">
                    {isSignUp
                      ? 'أضف بيانات الحساب لمزامنة تقدمك بشكل دائم.'
                      : 'ادخل إلى حسابك للمتابعة من نفس آخر تقدم.'}
                  </p>
                </div>
              </CardHeader>

              <CardContent className="space-y-4 px-4 pb-5 pt-4 sm:px-6 sm:pb-6">
                {authEnabled && availableOAuthProviders.google && (
                  <div className="space-y-2.5">
                    <Button
                      type="button"
                      onClick={handleGoogleSignIn}
                      disabled={formBusy}
                      className="btn-shine h-12 w-full gap-2.5 bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 text-sm font-semibold text-white shadow-[0_14px_26px_rgba(16,129,98,0.24)] hover:from-emerald-700 hover:via-teal-700 hover:to-emerald-700"
                    >
                      {oauthBusy ? (
                        <Loader2 className="h-4 w-4 animate-spin text-white" />
                      ) : (
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white">
                          <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                            <path
                              fill="#4285F4"
                              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                            />
                            <path
                              fill="#34A853"
                              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                            />
                            <path
                              fill="#FBBC05"
                              d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                            />
                            <path
                              fill="#EA4335"
                              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                            />
                          </svg>
                        </span>
                      )}
                      المتابعة بحساب Google (مفعّل ومباشر)
                    </Button>
                  </div>
                )}

                <Button
                  type="button"
                  variant="outline"
                  className="h-11 w-full border-emerald-200 bg-white/95 text-sm font-semibold text-emerald-700 hover:bg-emerald-50"
                  onClick={enterGuestMode}
                  disabled={formBusy}
                >
                  دخول سريع بدون حساب
                </Button>

                {errorMessage && !showEmailForm && (
                  <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                    {errorMessage}
                  </p>
                )}

                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => setShowEmailForm((prev) => !prev)}
                    className="flex w-full items-center justify-between rounded-xl border border-emerald-200/80 bg-white/75 px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-emerald-50/70"
                    aria-expanded={showEmailForm}
                  >
                    <span className="inline-flex items-center gap-2">
                      <Mail className="h-4 w-4 text-emerald-600" />
                      الدخول أو إنشاء حساب بالبريد الإلكتروني
                    </span>
                    <ChevronDown className={`h-4 w-4 text-slate-500 transition-transform ${showEmailForm ? 'rotate-180' : ''}`} />
                  </button>
                </div>

                {showEmailForm && (
                  <div className="space-y-3.5 rounded-2xl border border-emerald-100 bg-white/75 p-3.5">
                    <p className="rounded-lg border border-amber-200 bg-amber-50/90 px-3 py-2 text-xs leading-5 text-amber-900">
                      ملاحظة: يتطلب التسجيل بالبريد وكلمة المرور تفعيل موفر <span className="font-semibold">Email/Password</span> من Firebase Console، بينما يعمل الدخول بحساب Google مباشرةً.
                    </p>

                    <div className="relative grid grid-cols-2 gap-2 overflow-hidden rounded-xl border border-emerald-200/80 bg-white/75 p-1 backdrop-blur-sm">
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-emerald-100/35 via-white/10 to-amber-100/35" />
                      <Button
                        type="button"
                        variant="ghost"
                        className={`relative h-10 overflow-hidden rounded-lg text-sm font-semibold transition-colors ${
                          mode === 'signin' ? 'text-white hover:text-white' : 'text-slate-600 hover:text-slate-800'
                        }`}
                        disabled={formBusy}
                        onClick={() => switchMode('signin')}
                      >
                        {mode === 'signin' && !reduceMotion && (
                          <motion.span
                            layoutId="authModePill"
                            className="absolute inset-0 rounded-lg bg-emerald-600 shadow-[inset_0_-1px_0_rgba(255,255,255,0.35)]"
                            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                          />
                        )}
                        {mode === 'signin' && reduceMotion && <span className="absolute inset-0 rounded-lg bg-emerald-600" />}
                        <span className="relative z-10 inline-flex items-center justify-center">
                          <LogIn className="ml-1 h-4 w-4" />
                          تسجيل الدخول
                        </span>
                      </Button>

                      <Button
                        type="button"
                        variant="ghost"
                        className={`relative h-10 overflow-hidden rounded-lg text-sm font-semibold transition-colors ${
                          mode === 'signup' ? 'text-white hover:text-white' : 'text-slate-600 hover:text-slate-800'
                        }`}
                        disabled={formBusy}
                        onClick={() => switchMode('signup')}
                      >
                        {mode === 'signup' && !reduceMotion && (
                          <motion.span
                            layoutId="authModePill"
                            className="absolute inset-0 rounded-lg bg-emerald-600 shadow-[inset_0_-1px_0_rgba(255,255,255,0.35)]"
                            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                          />
                        )}
                        {mode === 'signup' && reduceMotion && <span className="absolute inset-0 rounded-lg bg-emerald-600" />}
                        <span className="relative z-10 inline-flex items-center justify-center">
                          <UserPlus className="ml-1 h-4 w-4" />
                          إنشاء حساب
                        </span>
                      </Button>
                    </div>

                    <form className="space-y-3.5" onSubmit={handleSubmit}>
                      {isSignUp && (
                        <div className="space-y-1.5">
                          <Label htmlFor="displayName">الاسم</Label>
                          <div className="relative">
                            <User className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <Input
                              id="displayName"
                              type="text"
                              value={displayNameInput}
                              onChange={(event) => setDisplayNameInput(event.target.value)}
                              placeholder="مثال: أحمد"
                              maxLength={80}
                              disabled={formBusy}
                              className="pr-9 border-emerald-200/90 bg-white/90 shadow-[0_6px_14px_rgba(16,129,98,0.08)] focus-visible:ring-emerald-400/70 focus-visible:ring-offset-1"
                            />
                          </div>
                        </div>
                      )}

                      <div className="space-y-1.5">
                        <Label htmlFor="email">البريد الإلكتروني</Label>
                        <div className="relative">
                          <Mail className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                          <Input
                            id="email"
                            type="email"
                            value={email}
                            onChange={(event) => setEmail(event.target.value)}
                            placeholder="name@example.com"
                            required
                            disabled={formBusy}
                            className="pr-9 border-emerald-200/90 bg-white/90 shadow-[0_6px_14px_rgba(16,129,98,0.08)] focus-visible:ring-emerald-400/70 focus-visible:ring-offset-1"
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <Label htmlFor="password">كلمة المرور</Label>
                          {!isSignUp && authEnabled && (
                            <button
                              type="button"
                              onClick={handlePasswordReset}
                              disabled={formBusy}
                              className="text-xs font-medium text-emerald-700 hover:underline disabled:opacity-50"
                            >
                              نسيت كلمة المرور؟
                            </button>
                          )}
                        </div>
                        <div className="relative">
                          <Input
                            id="password"
                            type={showPassword ? 'text' : 'password'}
                            value={password}
                            onChange={(event) => setPassword(event.target.value)}
                            placeholder="8 أحرف على الأقل"
                            required
                            minLength={8}
                            disabled={formBusy}
                            className="pl-10 border-emerald-200/90 bg-white/90 shadow-[0_6px_14px_rgba(16,129,98,0.08)] focus-visible:ring-emerald-400/70 focus-visible:ring-offset-1"
                          />
                          <button
                            type="button"
                            className="absolute left-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                            onClick={() => setShowPassword((value) => !value)}
                            aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                          >
                            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                        <p className="text-xs text-slate-500">كلمة المرور لا تقل عن 8 أحرف.</p>
                      </div>

                      <AnimatePresence mode="wait" initial={false}>
                        {errorMessage && (
                          <motion.p
                            key={`error-${errorMessage}`}
                            role="alert"
                            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700"
                            initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                            animate={reduceMotion ? undefined : { opacity: 1, y: 0 }}
                            exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
                            transition={{ duration: 0.2 }}
                          >
                            {errorMessage}
                          </motion.p>
                        )}

                        {!errorMessage && successMessage && (
                          <motion.p
                            key={`success-${successMessage}`}
                            role="status"
                            className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700"
                            initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                            animate={reduceMotion ? undefined : { opacity: 1, y: 0 }}
                            exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
                            transition={{ duration: 0.2 }}
                          >
                            {successMessage}
                          </motion.p>
                        )}
                      </AnimatePresence>

                      <Button
                        type="submit"
                        className="btn-shine h-11 w-full bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 text-sm text-white shadow-[0_16px_28px_rgba(16,129,98,0.28)] hover:from-emerald-700 hover:via-teal-700 hover:to-emerald-700"
                        disabled={formBusy || !authEnabled}
                      >
                        {submitting ? (
                          <>
                            <Loader2 className="ml-1 h-4 w-4 animate-spin" />
                            جاري التنفيذ...
                          </>
                        ) : isSignUp ? (
                          <>
                            <UserPlus className="ml-1 h-4 w-4" />
                            إنشاء حساب جديد
                          </>
                        ) : (
                          <>
                            <ShieldCheck className="ml-1 h-4 w-4" />
                            دخول للحساب
                          </>
                        )}
                      </Button>
                    </form>
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </motion.div>
    </div>
  );
}
