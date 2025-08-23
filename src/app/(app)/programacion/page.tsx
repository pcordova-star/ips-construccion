import { GanttChart } from "./components/gantt-chart";

export default function ProgramacionPage() {
  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex flex-col space-y-2">
        <h2 className="text-3xl font-bold tracking-tight font-headline">
          Programación y Control de Obras
        </h2>
        <p className="text-muted-foreground">
          Visualiza y gestiona el cronograma físico y financiero del proyecto.
        </p>
      </div>
      <div className="mt-8">
        <GanttChart />
      </div>
    </div>
  );
}
