import BrandLogo from './BrandLogo';
import { SkeletonAppShell, SkeletonForm } from '../ui/Skeleton';
import { useIsPreloading } from '../../context/bootHook';

export default function LoadingScreen({
  message = 'Initializing NETPROTOCOL EXPLORER...',
  variant = 'shell',
}) {
  const isPreloading = useIsPreloading();

  // Prevent duplicate visible loaders while the initial full-screen Preloader is active
  if (isPreloading) {
    return <div className="min-h-screen bg-[#080d1a]" aria-hidden="true" />;
  }

  if (variant === 'shell') {
    return <SkeletonAppShell label={message} />;
  }

  if (variant === 'auth') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-primary)] px-4 py-12">
        <div className="w-full max-w-md space-y-5">
          <div className="flex justify-center">
            <BrandLogo variant="compact" size="md" />
          </div>
          <SkeletonForm fields={3} label={message} />
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-busy="true"
      className="min-h-screen flex flex-col items-center justify-center bg-[var(--bg-primary)] text-[var(--text-primary)] px-6"
    >
      <div className="relative flex flex-col items-center gap-6">
        <BrandLogo variant="primary" size="lg" />
        <p className="text-sm text-[var(--text-secondary)]">{message}</p>
      </div>
    </div>
  );
}
