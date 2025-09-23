import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FileText, ClipboardList, BookText, MessageSquare, Archive, XCircle, ListChecks, FileArchive } from "lucide-react";
import Link from "next/link";

export default function CalidadPage() {
  const documentTypes = [
    { title: "Planos", href: "/calidad/planos", icon: FileText, description: "Planos arquitectónicos y estructurales." },
    { title: "Fichas de Instrucción a Terreno", href: "/calidad/fichas", icon: ClipboardList, description: "Instrucciones específicas para el personal en obra." },
    { title: "EETT", href: "/calidad/eett", icon: BookText, description: "Especificaciones Técnicas del proyecto." },
    { title: "RDI", href: "/calidad/rdi", icon: MessageSquare, description: "Solicitudes de Información y respuestas." },
    { title: "Producto no Conforme", href: "/calidad/no-conforme", icon: XCircle, description: "Gestión de productos o servicios no conformes." },
    { title: "Listas de Chequeo", href: "/calidad/checklists", icon: ListChecks, description: "Protocolos y listas de verificación de calidad." },
    { title: "Protocolos y Registros", href: "/calidad/protocolos", icon: FileArchive, description: "Repositorio de todos los protocolos de calidad guardados." },
    { title: "Otros Documentos", href: "/calidad/otros", icon: Archive, description: "Procedimientos, registros y otros documentos de calidad." },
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
      <div className="grid gap-6 mt-8 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {documentTypes.map((doc) => (
          <Link href={doc.href} key={doc.title}>
            <Card className="hover:shadow-md transition-shadow cursor-pointer">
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
          </Link>
        ))}
      </div>
    </div>
  );
}
