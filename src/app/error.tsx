'use client';

import CrashScreen from '@/components/CrashScreen';

/** A page crashed. The header and footer stay up around this. */
export default function Error({ error }: { error: Error & { digest?: string } }) {
  return <CrashScreen error={error} />;
}
