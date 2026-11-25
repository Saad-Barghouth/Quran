import { useEffect, useState } from 'react';
import { useQuran } from '@/context/QuranContext';
import { useAuth } from '@/context/AuthContext';
import { reciters } from '@/data/quran';
import {
  Moon,
  Sun,
  Volume2,
  Type,
  Languages,
  Shield,
  CircleHelp,
  LogIn,
  LogOut,
  Palette,
  BookOpen,
  Crown,
  Eye,
  EyeOff,
  Loader2,
  UserPlus,
  Edit3,
  Mail,
  Cloud,
  User,
  CheckCircle2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLogo from '@/components/app-logo';
import PageInfoPanel from '@/components/page-info-panel';
import { ReminderSettingsCard } from '@/components/ReminderSettingsCard';

export default function Settings() {
  const {
    authEnabled,
    userEmail,
    emailVerified,
    isGuestMode,
    displayName,
    signIn,
    signUp,
    signInWithProvider,
    resendVerificationEmail,
    refreshEmailVerification,
    signOut,
    updateDisplayName,
    cloudSyncIssue
  } = useAuth();
  const {
    userProgress,
    darkMode,
    toggleDarkMode,
    fontSize,
    setFontSize,
    showTranslation,
    toggleTranslation,
    selectedReciter,
    setSelectedReciter
  } = useQuran();

  const [userName, setUserName] = useState(displayName);
  const [autoPlay, setAutoPlay] = useState(false);
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [isCheckingVerify, setIsCheckingVerify] = useState(false);

  const [showAuthDialog, setShowAuthDialog] = useState(false);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signup');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authConfirmPassword, setAuthConfirmPassword] = useState('');
  const [showAuthPassword, setShowAuthPassword] = useState(false);
  const [showAuthConfirmPassword, setShowAuthConfirmPassword] = useState(false);
  const [authDisplayName, setAuthDisplayName] = useState(displayName);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSuccess, setAuthSuccess] = useState<string | null>(null);
  const [isSubmittingAuth, setIsSubmittingAuth] = useState(false);

  useEffect(() => {
    setUserName(displayName);
    setAuthDisplayName(displayName);
  }, [displayName]);

  const totalPagesEstimate = Math.round(userProgress.totalRead / 10);
  const readingHoursEstimate = Number((userProgress.totalRead / 100).toFixed(1));
  const accountConnected = authEnabled && Boolean(userEmail) && emailVerified;

  const settingsInfoStats = [
    {
      label: 'وضع الحساب',
      value: accountConnected ? 'متصل سحابيًا' : userEmail ? 'بانتظار التفعيل' : 'ضيف (محلي)'
    },
    { label: 'آيات مقروءة', value: userProgress.totalRead },
    { label: 'حجم الخط', value: `${fontSize}px` },
    { label: 'القارئ', value: reciters.find((item) => item.id === selectedReciter)?.nameArabic || 'غير محدد' }
  ];

  const changeAuthMode = (mode: 'signin' | 'signup') => {
    setAuthMode(mode);
    setAuthError(null);
    setAuthSuccess(null);
    setAuthPassword('');
    setAuthConfirmPassword('');
    setShowAuthPassword(false);
    setShowAuthConfirmPassword(false);
  };

  const handleSaveProfile = async () => {
    setProfileError(null);
    setProfileSuccess(null);
    setIsSavingProfile(true);
    const result = await updateDisplayName(userName);
    if (result.error) {
      setProfileError(result.error);
    } else {
      setProfileSuccess('تم حفظ الاسم بنجاح');
      setShowEditProfile(false);
    }
    setIsSavingProfile(false);
  };

  const handleSignOut = async () => {
    setIsSigningOut(true);
    await signOut();
    setIsSigningOut(false);
  };

  const handleResendVerification = async () => {
    setProfileError(null);
    setProfileSuccess(null);
    setIsCheckingVerify(true);
    const result = await resendVerificationEmail();
    if (result.error) {
      setProfileError(result.error);
    } else if (result.message) {
      setProfileSuccess(result.message);
    }
    setIsCheckingVerify(false);
  };

  const handleRefreshVerification = async () => {
    setProfileError(null);
    setProfileSuccess(null);
    setIsCheckingVerify(true);
    const result = await refreshEmailVerification();
    if (result.error) {
      setProfileError(result.error);
    } else if (result.message) {
      setProfileSuccess(result.message);
    }
    setIsCheckingVerify(false);
  };

  const openAuthDialog = (mode: 'signin' | 'signup') => {
    changeAuthMode(mode);
    setAuthEmail(userEmail ?? '');
    setAuthDisplayName(displayName);
    setShowAuthDialog(true);
  };

  const handleGoogleLoginFromSettings = async () => {
    setIsSubmittingAuth(true);
    setAuthError(null);
    setAuthSuccess(null);
    const result = await signInWithProvider('google');
    if (result.error) {
      setAuthError(result.error);
      setIsSubmittingAuth(false);
      return;
    }
    setShowAuthDialog(false);
    setIsSubmittingAuth(false);
  };

  const handleAuthSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (authMode === 'signup' && authDisplayName.trim().length < 2) {
      setAuthError('يرجى إدخال اسم حساب واضح.');
      return;
    }
    if (authMode === 'signup' && authPassword !== authConfirmPassword) {
      setAuthError('كلمتا المرور غير متطابقتين.');
      return;
    }

    setIsSubmittingAuth(true);
    setAuthError(null);
    setAuthSuccess(null);

    const result =
      authMode === 'signup'
        ? await signUp(authEmail.trim(), authPassword, authDisplayName.trim())
        : await signIn(authEmail.trim(), authPassword);

    if (result.error) {
      setAuthError(result.error);
      setIsSubmittingAuth(false);
      return;
    }

    if (result.message) {
      setAuthSuccess(result.message);
      setIsSubmittingAuth(false);
      return;
    }

    setAuthSuccess(authMode === 'signup' ? 'تم إنشاء الحساب بنجاح.' : 'تم تسجيل الدخول بنجاح.');
    setShowAuthDialog(false);
    setIsSubmittingAuth(false);
  };

  return (
    <div
      className={`app-page-shell transition-colors duration-300 ${
        darkMode ? 'bg-slate-900 text-white' : 'bg-gradient-to-br from-emerald-50 to-cyan-50 text-slate-800'
      }`}
    >
      <header
        className={`sticky top-0 z-[55] border-b backdrop-blur-xl shadow-sm ${
          darkMode ? 'bg-slate-900/78 border-slate-700' : 'bg-white/78 border-emerald-100'
        }`}
      >
        <div className="max-w-4xl mx-auto px-3 sm:px-4 py-2.5 sm:py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <AppLogo size="md" className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl" />
              <div>
                <h1 className="text-lg sm:text-xl font-bold bg-gradient-to-r from-slate-600 to-slate-700 bg-clip-text text-transparent dark:from-emerald-300 dark:to-teal-300">
                  الإعدادات
                </h1>
                <p className={`text-xs ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  تخصيص التطبيق والحساب
                </p>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="app-page-main max-w-4xl mx-auto px-3 sm:px-4 py-4 sm:py-6">
        <PageInfoPanel
          darkMode={darkMode}
          accent="sky"
          className="mb-6"
          title="معلومات صفحة الإعدادات"
          description="من هنا تقدر تتحكم في شكل التطبيق، القارئ، اللغة، وحالة ربط الحساب مع المزامنة السحابية عبر Firebase."
          tips={[
            'اضبط حجم الخط والقارئ قبل بدء جلسة القراءة لثبات التجربة.',
            'فعّل تسجيل الدخول لحفظ التقدم على أكثر من جهاز.',
            'راجع حالة المزامنة دوريًا من قسم الحساب والخصوصية.'
          ]}
          stats={settingsInfoStats}
        />

        <Card className={`mb-6 overflow-hidden ${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-emerald-100'}`}>
          <div className="relative">
            <div className="absolute inset-0 bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 opacity-90" />
            <div className="relative p-8">
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6">
                <div className="w-24 h-24 rounded-full bg-white/20 backdrop-blur flex items-center justify-center">
                  <User className="w-11 h-11 text-white" />
                </div>
                <div className="flex-1 text-white">
                  <h2 className="text-xl sm:text-2xl font-bold mb-1">{userName}</h2>
                  <p className="opacity-90 mb-1">{userProgress.title}</p>
                  {authEnabled && userEmail && (
                    <p className="inline-flex items-center gap-1 text-xs opacity-85 mb-3">
                      <Mail className="w-3 h-3" />
                      {userEmail}
                    </p>
                  )}
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge className="bg-white/20 backdrop-blur text-white">
                      <Crown className="w-3 h-3 mr-1" />
                      المستوى {userProgress.level}
                    </Badge>
                    <Badge className="bg-white/20 backdrop-blur text-white">{userProgress.points} نقطة</Badge>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="تعديل الاسم الشخصي"
                  className="text-white hover:bg-white/20 self-end sm:self-auto"
                  onClick={() => setShowEditProfile(true)}
                >
                  <Edit3 className="w-5 h-5" />
                </Button>
              </div>
            </div>
          </div>

          <CardContent className="p-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 text-center">
              <div className={`p-4 rounded-lg ${darkMode ? 'bg-slate-700' : 'bg-emerald-50'}`}>
                <p className="text-2xl font-bold text-emerald-600">{userProgress.totalRead}</p>
                <p className="text-sm">آية مقروءة</p>
              </div>
              <div className={`p-4 rounded-lg ${darkMode ? 'bg-slate-700' : 'bg-blue-50'}`}>
                <p className="text-2xl font-bold text-blue-600">{totalPagesEstimate}</p>
                <p className="text-sm">صفحة مقروءة</p>
              </div>
              <div className={`p-4 rounded-lg ${darkMode ? 'bg-slate-700' : 'bg-purple-50'}`}>
                <p className="text-2xl font-bold text-purple-600">{readingHoursEstimate}</p>
                <p className="text-sm">ساعة قراءة</p>
              </div>
            </div>
            <p className={`mt-3 text-xs text-center ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              الأرقام الخاصة بالصفحات والساعات تقديرية بناءً على متوسط القراءة.
            </p>
          </CardContent>
        </Card>

        <Card className={`mb-6 ${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-emerald-100'}`}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Palette className="w-5 h-5 text-purple-500" />
              المظهر
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {darkMode ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
                <div>
                  <p className="font-semibold">الوضع الليلي</p>
                  <p className={`text-sm ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>تفعيل المظهر الداكن</p>
                </div>
              </div>
              <Switch aria-label="تفعيل الوضع الليلي" checked={darkMode} onCheckedChange={toggleDarkMode} />
            </div>

            <Separator />

            <div>
              <div className="flex items-center gap-3 mb-4">
                <Type className="w-5 h-5" />
                <div>
                  <p className="font-semibold">حجم الخط</p>
                  <p className={`text-sm ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>تخصيص حجم خط القرآن</p>
                </div>
              </div>
              <Slider
                aria-label="حجم خط القرآن"
                value={[fontSize]}
                onValueChange={(v) => setFontSize(v[0])}
                min={16}
                max={48}
                step={2}
              />
              <p className="text-center mt-2 text-sm text-slate-500">{fontSize}px</p>
            </div>

            <Separator />

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Languages className="w-5 h-5" />
                <div>
                  <p className="font-semibold">الترجمة</p>
                  <p className={`text-sm ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>إظهار ترجمة الآيات</p>
                </div>
              </div>
              <Switch aria-label="إظهار الترجمة" checked={showTranslation} onCheckedChange={toggleTranslation} />
            </div>
          </CardContent>
        </Card>

        <Card className={`mb-6 ${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-emerald-100'}`}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Volume2 className="w-5 h-5 text-blue-500" />
              الصوت
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div>
              <Label className="mb-2 block">القارئ المفضل</Label>
              <Select value={selectedReciter} onValueChange={setSelectedReciter}>
                <SelectTrigger aria-label="القارئ المفضل">
                  <SelectValue placeholder="اختر القارئ" />
                </SelectTrigger>
                <SelectContent>
                  {reciters.map((reciter) => (
                    <SelectItem key={reciter.id} value={reciter.id}>
                      {reciter.nameArabic} - {reciter.style}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Separator />

            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold">التشغيل التلقائي</p>
                <p className={`text-sm ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  تشغيل الصوت تلقائيًا عند فتح السورة
                </p>
              </div>
              <Switch aria-label="التشغيل التلقائي" checked={autoPlay} onCheckedChange={setAutoPlay} />
            </div>
          </CardContent>
        </Card>

        <ReminderSettingsCard darkMode={darkMode} />

        <Card className={`mb-6 ${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-emerald-100'}`}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-emerald-500" />
              الحساب والخصوصية
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-semibold">المزامنة السحابية (Firebase)</p>
                <p className={`text-sm ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  {accountConnected
                    ? 'يتم حفظ تقدمك تلقائيًا وربطه بحسابك على كل الأجهزة.'
                    : userEmail
                      ? 'بانتظار تأكيد البريد الإلكتروني لتفعيل المزامنة السحابية.'
                      : 'أنت تتصفح في وضع الضيف المحلي. سجّل الدخول لمزامنة بياناتك عبر الأجهزة.'}
                </p>
              </div>
              <Badge
                variant={accountConnected ? 'default' : 'secondary'}
                className={accountConnected ? 'bg-emerald-600 text-white hover:bg-emerald-700' : ''}
              >
                {accountConnected ? 'متصل' : isGuestMode ? 'ضيف' : 'غير مفعّل'}
              </Badge>
            </div>

            <Separator />

            <div className="flex items-center justify-center gap-2 rounded-lg border border-emerald-100 dark:border-slate-700 py-2.5 text-sm">
              <Cloud className="w-4 h-4 text-emerald-600" />
              <span>
                {accountConnected
                  ? 'حالة المزامنة السحابية: مفعلة وتعمل تلقائيًا'
                  : 'حالة الحفظ المحلي: مفعلة على هذا الجهاز'}
              </span>
            </div>

            {userEmail && !emailVerified && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                <p className="font-semibold">تأكيد البريد الإلكتروني مطلوب للمزامنة السحابية</p>
                <p className="mt-1 text-xs leading-5">
                  اضغط على الرابط المرسل إلى {userEmail} ثم اضغط زر التحقق أدناه.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleRefreshVerification}
                    disabled={isCheckingVerify}
                    className="bg-emerald-600 text-white hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="w-4 h-4 ml-1" />
                    تحقق من التفعيل الآن
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleResendVerification}
                    disabled={isCheckingVerify}
                  >
                    إعادة إرسال رابط التفعيل
                  </Button>
                </div>
              </div>
            )}

            {cloudSyncIssue && (
              <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                {cloudSyncIssue}
              </p>
            )}

            <div
              className={`rounded-xl border p-3 sm:p-4 ${
                darkMode ? 'border-slate-700 bg-slate-900/40' : 'border-emerald-100 bg-emerald-50/60'
              }`}
            >
              <p className="font-semibold">تسجيل الحساب والتبديل</p>
              <p className={`mt-1 text-sm ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                أنشئ حسابًا جديدًا أو سجّل الدخول بحساب Google أو البريد مباشرة من الإعدادات.
              </p>
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Button
                  className="w-full bg-emerald-600 text-white hover:bg-emerald-700"
                  onClick={() => openAuthDialog('signup')}
                  disabled={!authEnabled}
                >
                  <UserPlus className="w-4 h-4 ml-2" />
                  إنشاء حساب جديد
                </Button>
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => openAuthDialog('signin')}
                  disabled={!authEnabled}
                >
                  <LogIn className="w-4 h-4 ml-2" />
                  تسجيل دخول / حساب Google
                </Button>
              </div>
            </div>

            {profileError && (
              <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                {profileError}
              </p>
            )}
            {profileSuccess && (
              <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
                {profileSuccess}
              </p>
            )}

            <Button variant="destructive" className="w-full" onClick={handleSignOut} disabled={isSigningOut}>
              <LogOut className="w-4 h-4 ml-2" />
              {isSigningOut
                ? 'جارٍ تسجيل الخروج...'
                : isGuestMode
                  ? 'الخروج من وضع الضيف'
                  : 'تسجيل الخروج'}
            </Button>
          </CardContent>
        </Card>

        <Card className={`mb-6 ${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-emerald-100'}`}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CircleHelp className="w-5 h-5 text-blue-500" />
              حول التطبيق
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-center">
              <div className="w-20 h-20 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center">
                <BookOpen className="w-10 h-10 text-white" />
              </div>
              <h3 className="text-xl font-bold mb-1">المصحف الذكي</h3>
              <p className={`text-sm ${darkMode ? 'text-slate-400' : 'text-slate-500'} mb-4`}>Smart Quran App v1.0.0</p>
              <p className={`text-sm ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                تطبيق متكامل لقراءة وحفظ القرآن الكريم مع حسابات متعددة ومزامنة سحابية.
              </p>
            </div>
          </CardContent>
        </Card>

        <Dialog open={showEditProfile} onOpenChange={setShowEditProfile}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>تعديل الملف الشخصي</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="edit-profile-name">الاسم</Label>
                <Input
                  id="edit-profile-name"
                  value={userName}
                  onChange={(e) => setUserName(e.target.value)}
                  placeholder="أدخل اسمك"
                  maxLength={80}
                />
              </div>
              <Button
                className="w-full bg-emerald-600 text-white hover:bg-emerald-700"
                onClick={handleSaveProfile}
                disabled={isSavingProfile}
              >
                {isSavingProfile ? 'جاري الحفظ...' : 'حفظ التغييرات'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        <Dialog
          open={showAuthDialog}
          onOpenChange={(open) => {
            setShowAuthDialog(open);
            if (!open) {
              setAuthError(null);
              setAuthSuccess(null);
              setIsSubmittingAuth(false);
            }
          }}
        >
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>{authMode === 'signup' ? 'إنشاء حساب من الإعدادات' : 'تسجيل الدخول من الإعدادات'}</DialogTitle>
              <DialogDescription>
                {authMode === 'signup'
                  ? 'أنشئ حسابًا جديدًا وربطه مباشرة بتقدمك داخل التطبيق.'
                  : 'سجّل الدخول بحساب Google أو بريدك الإلكتروني للمتابعة بنفس بياناتك.'}
              </DialogDescription>
            </DialogHeader>

            <Button
              type="button"
              variant="outline"
              onClick={handleGoogleLoginFromSettings}
              disabled={isSubmittingAuth || !authEnabled}
              className="w-full gap-2 border-emerald-200"
            >
              المتابعة بحساب Google
            </Button>

            <div className="grid grid-cols-2 gap-2 rounded-lg border p-1">
              <Button
                type="button"
                variant={authMode === 'signup' ? 'default' : 'ghost'}
                className={authMode === 'signup' ? 'bg-emerald-600 text-white hover:bg-emerald-700' : ''}
                onClick={() => changeAuthMode('signup')}
              >
                <UserPlus className="w-4 h-4 ml-2" />
                إنشاء حساب
              </Button>
              <Button
                type="button"
                variant={authMode === 'signin' ? 'default' : 'ghost'}
                className={authMode === 'signin' ? 'bg-emerald-600 text-white hover:bg-emerald-700' : ''}
                onClick={() => changeAuthMode('signin')}
              >
                <LogIn className="w-4 h-4 ml-2" />
                تسجيل دخول
              </Button>
            </div>

            <form className="space-y-3" onSubmit={handleAuthSubmit}>
              {authMode === 'signup' && (
                <div className="space-y-1">
                  <Label htmlFor="settings-display-name">اسم الحساب</Label>
                  <Input
                    id="settings-display-name"
                    value={authDisplayName}
                    onChange={(event) => setAuthDisplayName(event.target.value)}
                    placeholder="مثال: أحمد - العائلة"
                    required={authMode === 'signup'}
                  />
                </div>
              )}

              <div className="space-y-1">
                <Label htmlFor="settings-email">البريد الإلكتروني</Label>
                <Input
                  id="settings-email"
                  type="email"
                  value={authEmail}
                  onChange={(event) => setAuthEmail(event.target.value)}
                  placeholder="name@example.com"
                  required
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="settings-password">كلمة المرور</Label>
                <div className="relative">
                  <Input
                    id="settings-password"
                    type={showAuthPassword ? 'text' : 'password'}
                    value={authPassword}
                    onChange={(event) => setAuthPassword(event.target.value)}
                    placeholder="8 أحرف على الأقل"
                    minLength={8}
                    required
                    className="pl-10"
                  />
                  <button
                    type="button"
                    className="absolute left-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                    onClick={() => setShowAuthPassword((value) => !value)}
                    aria-label={showAuthPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                  >
                    {showAuthPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {authMode === 'signup' && (
                <div className="space-y-1">
                  <Label htmlFor="settings-confirm-password">تأكيد كلمة المرور</Label>
                  <div className="relative">
                    <Input
                      id="settings-confirm-password"
                      type={showAuthConfirmPassword ? 'text' : 'password'}
                      value={authConfirmPassword}
                      onChange={(event) => setAuthConfirmPassword(event.target.value)}
                      placeholder="أعد كتابة كلمة المرور"
                      minLength={8}
                      required={authMode === 'signup'}
                      className="pl-10"
                    />
                    <button
                      type="button"
                      className="absolute left-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                      onClick={() => setShowAuthConfirmPassword((value) => !value)}
                      aria-label={showAuthConfirmPassword ? 'إخفاء تأكيد كلمة المرور' : 'إظهار تأكيد كلمة المرور'}
                    >
                      {showAuthConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              )}

              {authError && (
                <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                  {authError}
                </p>
              )}
              {authSuccess && (
                <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
                  {authSuccess}
                </p>
              )}

              <Button
                type="submit"
                className="w-full bg-emerald-600 text-white hover:bg-emerald-700"
                disabled={isSubmittingAuth || !authEnabled}
              >
                {isSubmittingAuth ? (
                  <>
                    <Loader2 className="w-4 h-4 ml-2 animate-spin" />
                    جاري التنفيذ...
                  </>
                ) : authMode === 'signup' ? (
                  'إنشاء الحساب'
                ) : (
                  'تسجيل الدخول'
                )}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </main>
    </div>
  );
}
