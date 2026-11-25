import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

type AppLogoSize = 'sm' | 'md' | 'lg' | 'xl' | '2xl';

interface AppLogoProps extends HTMLAttributes<HTMLDivElement> {
  size?: AppLogoSize;
  priority?: boolean;
  imageClassName?: string;
  animated?: boolean;
}

const sizeClasses: Record<AppLogoSize, string> = {
  sm: 'w-10 h-10 rounded-xl',
  md: 'w-11 h-11 sm:w-12 sm:h-12 rounded-2xl',
  lg: 'w-14 h-14 rounded-2xl',
  xl: 'w-20 h-20 sm:w-24 sm:h-24 rounded-[1.75rem]',
  '2xl': 'w-24 h-24 sm:w-28 sm:h-28 rounded-[2rem]'
};

export default function AppLogo({
  size = 'md',
  priority = false,
  animated = false,
  className,
  imageClassName,
  ...props
}: AppLogoProps) {
  return (
    <div
      className={cn(
        'group/logo relative shrink-0 overflow-hidden border border-emerald-200/70 bg-white shadow-lg',
        sizeClasses[size],
        animated && 'logo-shell',
        className
      )}
      {...props}
    >
      <img
        src="/logooo.png"
        alt="App logo"
        loading={priority ? 'eager' : 'lazy'}
        className={cn(
          'h-full w-full object-cover transition-transform duration-700 ease-out',
          animated && 'group-hover/logo:scale-[1.03]',
          imageClassName
        )}
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-emerald-500/10 via-transparent to-amber-400/10" />
      {animated && (
        <>
          <div className="logo-frame-pulse pointer-events-none absolute inset-0" />
          <div className="logo-sheen pointer-events-none absolute -inset-[20%]" />
        </>
      )}
    </div>
  );
}
