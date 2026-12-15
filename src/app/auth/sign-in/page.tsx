import { Suspense } from 'react';
import SignInContent from './SignInContent';

export default function SignInPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-muted-foreground">Loading&hellip;</p>
      </div>
    }>
      <SignInContent />
    </Suspense>
  );
}
