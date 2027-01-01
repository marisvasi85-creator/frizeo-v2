import Link from "next/link";
import Footer from "./Footer";
import FrizeoMark from "./FrizeoMark";
import JsonLd from "./JsonLd";
import { breadcrumbJsonLd } from "@/lib/site/jsonLd";

export default function LegalPageLayout({
  title,
  path,
  children,
}: {
  title: string;
  /** Canonical path for BreadcrumbList JSON-LD, e.g. /privacy */
  path: string;
  children: React.ReactNode;
}) {
  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Acasă", path: "/" },
          { name: title, path },
        ])}
      />
      <header className="border-b bg-white">
        <div className="max-w-4xl mx-auto px-6 py-4 flex justify-between items-center">
          <Link href="/" className="font-semibold text-lg text-gray-900">
            <FrizeoMark />
          </Link>
          <Link href="/" className="text-sm text-gray-600 hover:text-black">
            Înapoi acasă
          </Link>
        </div>
      </header>

      <article className="max-w-4xl mx-auto px-6 py-16 text-gray-800">
        <nav aria-label="Breadcrumb" className="mb-6 text-sm text-gray-500">
          <ol className="flex flex-wrap items-center gap-1.5">
            <li>
              <Link href="/" className="hover:text-black">
                Acasă
              </Link>
            </li>
            <li aria-hidden className="text-gray-300">
              /
            </li>
            <li className="text-gray-700" aria-current="page">
              {title}
            </li>
          </ol>
        </nav>
        <h1 className="text-3xl font-bold mb-2 text-gray-900">{title}</h1>
        <div className="legal-copy max-w-none text-gray-800 [&_a]:break-all [&_a]:text-blue-600 [&_a]:underline [&_code]:break-all [&_code]:whitespace-pre-wrap [&_h2]:mb-3 [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-gray-900 [&_h3]:mb-2 [&_h3]:mt-6 [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:text-gray-900 [&_li]:my-1 [&_p]:mb-3 [&_p]:leading-relaxed [&_ul]:mb-3 [&_ul]:list-disc [&_ul]:pl-5">
          {children}
        </div>
      </article>

      <Footer />
    </>
  );
}
