import { redirect } from "next/navigation";

// No public landing page: AuthGate sends visitors on to sign-in or onboarding.
export default function HomePage() {
  redirect("/dashboard");
}
