import { createPageMetadata } from "@/lib/site/pageMetadata";

export const metadata = createPageMetadata({
  title: "Creează cont",
  description:
    "Creează un cont Frizeo de frizer independent sau salon și configurează calendarul și linkul de programări.",
  path: "/signup",
  keywords: ["cont frizeo", "înregistrare salon frizerie", "frizer independent"],
});

export default function SignupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
