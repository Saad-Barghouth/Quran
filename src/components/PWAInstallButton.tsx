import { useState } from 'react';
import { Download, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { usePWAInstall } from '@/hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => void install()}
        className="gap-2 border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-300"
      >
        <Download className="w-4 h-4" />
        تثبيت التطبيق على جهازك
      </Button>
    );
  }

  if (isIOS) {
    return (
      <>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setShowIOSGuide(true)}
          className="gap-2 border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-300"
        >
          <Smartphone className="w-4 h-4" />
          تثبيت على iPhone / iPad
        </Button>

        <Dialog open={showIOSGuide} onOpenChange={setShowIOSGuide}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle>تثبيت المصحف الذكي على iOS</DialogTitle>
              <DialogDescription>
                لتلقي الإشعارات اليومية والوصول السريع من الشاشة الرئيسية:
              </DialogDescription>
            </DialogHeader>
            <ol className="space-y-2 text-sm text-slate-600 dark:text-slate-300 list-decimal list-inside">
              <li>اضغط على زر المشاركة (Share) في شريط متصفح Safari.</li>
              <li>اختر «إضافة إلى الشاشة الرئيسية» (Add to Home Screen).</li>
              <li>افتح التطبيق من الأيقونة الجديدة ثم فعّل الإشعارات.</li>
            </ol>
            <Button type="button" onClick={() => setShowIOSGuide(false)} className="w-full bg-emerald-600 text-white">
              فهمت
            </Button>
          </DialogContent>
        </Dialog>
      </>
    );
  }

  return null;
}
