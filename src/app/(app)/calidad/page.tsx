import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FileText, ClipboardList, BookText, MessageSquare, Archive } from "lucide-react";

export default function CalidadPage() {
  const documentTypes = [
    { title: "Planos", icon: FileText, description: "Planos arquitectónicos y estructurales." },
    { title: "Fichas de Instrucción a Terreno", icon: ClipboardList, description: "Instrucciones específicas para el personal en obra." },
    { title: "EETT", icon: BookText, description: "Especificaciones Técnicas del proyecto." },
    { title: "RDI", icon: MessageSquare, description: "Solicitudes de Información y respuestas." },
    { title: "Otros", icon: Archive, description: "Otros documentos relevantes." },
  ]
  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex flex-col space-y-2">
        <h2 className="text-3xl font-bold tracking-tight font-headline">
          Gestión de Calidad
        </h2>
        <p className="text-muted-foreground">
          Accede y gestiona los documentos de calidad del proyecto.
        </p>
      </div>
      <div className="grid gap-6 mt-8 md:grid-cols-2 lg:grid-cols-3">
        {documentTypes.map((doc) => (
          <Card key={doc.title} className="hover:shadow-md transition-shadow cursor-pointer">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-lg font-semibold">
                {doc.title}
              </CardTitle>
              <doc.icon className="h-6 w-6 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                {doc.description}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
