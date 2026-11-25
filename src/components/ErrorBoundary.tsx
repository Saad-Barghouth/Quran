import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

export default class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: null
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Application error caught by ErrorBoundary:', error, errorInfo);
  }

  private handleReload = () => {
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div
          className="flex min-h-[100dvh] items-center justify-center bg-emerald-50 px-4 py-8 text-slate-800"
          dir="rtl"
        >
          <div className="w-full max-w-md rounded-2xl border border-emerald-200 bg-white p-6 text-center shadow-lg">
            <h1 className="text-xl font-bold text-slate-900">حدث خطأ غير متوقع</h1>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              واجه التطبيق مشكلة مؤقتة أثناء عرض هذه الصفحة. يمكنك إعادة التحميل للمتابعة بأمان.
            </p>
            <Button
              type="button"
              onClick={this.handleReload}
              className="mt-5 w-full bg-emerald-600 text-white hover:bg-emerald-700"
            >
              إعادة تحميل التطبيق
            </Button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
