import { Landing } from '@/components/landing/landing';
import { SessionRedirect } from '@/components/landing/session-redirect';

export default function Home() {
  return (
    <>
      <SessionRedirect />
      <Landing />
    </>
  );
}
