import { lazy, Suspense } from 'react';

// The guide (dialog, drawer and steps) loads only when someone opens it.
const InstallGuide = lazy(() =>
  import('./InstallGuide').then((m) => ({ default: m.InstallGuide }))
);

export function LazyInstallGuide(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Suspense fallback={null}>
      <InstallGuide {...props} />
    </Suspense>
  );
}
