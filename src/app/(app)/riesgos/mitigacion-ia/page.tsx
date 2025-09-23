import { RiskMitigationForm } from "@/app/(app)/riesgos/components/risk-mitigation-form";

export default function RiskMitigationPage() {
  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex flex-col space-y-2">
        <h2 className="text-3xl font-bold tracking-tight font-headline">
          Mitigación de Riesgos con IA
        </h2>
        <p className="text-muted-foreground">
          Describe un riesgo o incidente para recibir sugerencias de mitigación generadas por IA.
        </p>
      </div>
      <div className="mt-8">
        <RiskMitigationForm />
      </div>
    </div>
  );
}
