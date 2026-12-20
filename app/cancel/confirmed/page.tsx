export default async function CancelConfirmed({ searchParams }: { searchParams: Promise<{ refund?: string }> }) {
  const { refund } = await searchParams;
  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <div className="text-center space-y-4">
        <h2 className="text-2xl text-green-600 font-semibold">
          ✔ Programare anulată
        </h2>
        <p className="text-gray-500">
          Programarea a fost anulată cu succes.
        </p>
        {refund === "1" && <p className="text-sm text-frz-muted">Rambursarea de test va fi afișată după confirmarea Stripe.</p>}
      </div>
    </div>
  );
}
