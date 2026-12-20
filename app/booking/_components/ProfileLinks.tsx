import Image from "next/image";
import Link from "next/link";
import QRCode from "qrcode";
import { getAppUrl } from "@/lib/app/getAppUrl";

export default async function ProfileLinks({ booking, review }: { booking?: string; review?: string }) {
  const actions = [
    ...(booking ? [{ path: booking, label: "Programează-te", alt: "Cod QR pentru programări" }] : []),
    ...(review ? [{ path: review, label: "Lasă o recenzie", alt: "Cod QR pentru recenzii" }] : []),
  ];
  if (!actions.length) return null;
  const items = await Promise.all(actions.map(async (action) => ({
    ...action,
    image: await QRCode.toDataURL(new URL(action.path, getAppUrl()).toString(), { width: 256, margin: 3 }),
  })));
  return (
    <div className="my-4 flex flex-wrap justify-center gap-6 text-center">
      {items.map((item) => (
        <div key={item.path} className="space-y-2">
          <Link className="font-medium underline" href={item.path}>{item.label}</Link>
          <details className="text-sm">
            <summary className="cursor-pointer">Cod QR</summary>
            <Image unoptimized src={item.image} alt={item.alt} width={128} height={128} className="mx-auto mt-2" />
            <a href={item.image} download={`${item.alt.toLowerCase().replaceAll(" ", "-")}.png`} className="underline">Descarcă PNG</a>
          </details>
        </div>
      ))}
    </div>
  );
}
