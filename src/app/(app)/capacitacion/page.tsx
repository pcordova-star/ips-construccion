
"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";
import { generateTrainingVideo } from "@/ai/flows/generate-training-video";

export default function CapacitacionPage() {
  const [prompt, setPrompt] = React.useState("");
  const [videoUrl, setVideoUrl] = React.useState<string | null>(null);
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleGenerateVideo = async () => {
    if (!prompt.trim()) {
      setError("Por favor, ingresa una descripción para el video.");
      return;
    }
    setIsLoading(true);
    setError(null);
    setVideoUrl(null);
    try {
      const result = await generateTrainingVideo(prompt);
      if (result.videoUrl) {
        setVideoUrl(result.videoUrl);
      } else {
        setError("La IA no pudo generar un video con esa descripción. Intenta con otro texto.");
      }
    } catch (err) {
      console.error(err);
      const errorMessage = err instanceof Error ? err.message : "Ocurrió un error inesperado.";
      setError(`Error al generar el video: ${errorMessage}`);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex flex-col space-y-2 mb-8">
        <h2 className="text-3xl font-bold tracking-tight font-headline">
          Generador de Videos de Capacitación con IA
        </h2>
        <p className="text-muted-foreground">
          Describe el contenido que necesitas y la IA creará un video de capacitación para tu equipo.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-8 items-start">
        <Card>
            <CardHeader>
            <CardTitle>Crea una nueva Charla de Seguridad</CardTitle>
            <CardDescription>
                Sé lo más descriptivo posible. Por ejemplo: "Un video corto que muestre los 5 pasos para una inspección segura de andamios."
            </CardDescription>
            </CardHeader>
            <CardContent>
            <div className="grid gap-6">
                <div className="space-y-2">
                <Label htmlFor="video-prompt">Descripción del video</Label>
                <Textarea
                    id="video-prompt"
                    placeholder="Ej: Un video de seguridad sobre el uso correcto del arnés y la línea de vida en trabajos de altura..."
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    className="min-h-24"
                    disabled={isLoading}
                />
                </div>
                <Button onClick={handleGenerateVideo} disabled={isLoading || !prompt.trim()}>
                {isLoading ? (
                    <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Generando video (esto puede tardar)...
                    </>
                ) : (
                    "Generar Video"
                )}
                </Button>
            </div>
            </CardContent>
        </Card>
        
        <Card className="min-h-[400px]">
            <CardHeader>
                <CardTitle>Resultado</CardTitle>
            </CardHeader>
            <CardContent className="flex items-center justify-center h-full">
                {isLoading && (
                    <div className="text-center text-muted-foreground">
                        <Loader2 className="h-12 w-12 animate-spin mx-auto mb-4"/>
                        <p>El video se está procesando.</p>
                        <p className="text-sm">Este proceso puede tomar hasta 2 minutos.</p>
                    </div>
                )}
                {error && <p className="text-destructive text-center">{error}</p>}
                
                {!isLoading && !error && videoUrl && (
                    <div className="w-full max-w-2xl">
                        <video src={videoUrl} controls autoPlay className="w-full rounded-lg border bg-black" />
                    </div>
                )}

                {!isLoading && !error && !videoUrl && (
                     <div className="text-center text-muted-foreground">
                        <p>El video generado aparecerá aquí.</p>
                    </div>
                )}
            </CardContent>
        </Card>
      </div>

    </div>
  );
}
