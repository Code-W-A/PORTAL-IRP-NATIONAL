import { CererePublicaForm } from "./components/CererePublicaForm";

export default function PublicAcreditarePage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/30">
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <CererePublicaForm />
      </div>
    </div>
  );
}
