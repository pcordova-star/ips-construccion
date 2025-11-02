
"use client";

import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { collection, query, where, getDocs, Timestamp, doc, getDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { startOfDay, endOfDay } from 'date-fns';
import { Loader2, QrCode, Check, Shield, ChevronLeft } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import type { Session, TalkTemplate } from '@/types/capacitacion';
import { Button } from '@/components/ui/button';
import { useRouter } from 'next/navigation';

export default function CharlaHoyPage({ params }: { params:{ siteId:string } }) {
  const [session, setSession] = useState<Session | null>(null);
  const [template, setTemplate] = useState<TalkTemplate | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    if (!params.siteId) return;
    
    const fetchSessionAndTemplate = async () => {
        setLoading(true);
        setError(null);
        try {
            const todayStart = startOfDay(new Date());
            const todayEnd = endOfDay(new Date());

            const q = query(
                collection(db, 'sessions'),
                where('siteId', '==', params.siteId),
                where('tipo', '==', 'charla_diaria'),
                where('fecha', '>=', Timestamp.fromDate(todayStart)),
                where('fecha', '<=', Timestamp.fromDate(todayEnd))
            );

            const querySnapshot = await getDocs(q);

            if (querySnapshot.empty) {
                setError("No se encontró una charla programada para hoy en esta obra.");
                return;
            }
            
            const sessionData = { id: querySnapshot.docs[0].id, ...querySnapshot.docs[0].data() } as Session;
            setSession(sessionData);

            if (sessionData.tplId) {
                const templateRef = doc(db, "talkTemplates", sessionData.tplId);
                const templateSnap = await getDoc(templateRef);
                if (templateSnap.exists()) {
                    setTemplate({ id: templateSnap.id, ...templateSnap.data() } as TalkTemplate);
                }
            }
            
        } catch(e) {
            console.error(e);
            setError("Error al cargar la charla de hoy.");
        } finally {
            setLoading(false);
        }
    };
    
    fetchSessionAndTemplate();
  }, [params.siteId]);

  useEffect(() => {
    if (!session) return;
    const payload = {
      v: 1, 
      orgId: session.orgId, 
      sessionId: session.id,
      nonce: Math.random().toString(36).slice(2, 10),
      exp: Math.floor(Date.now() / 1000) + 60 * 60 * 4 // 4h
    };
    const text = JSON.stringify(payload);
    QRCode.toDataURL(text, { width: 300, margin: 2 })
      .then(setQrDataUrl)
      .catch(err => console.error("Failed to generate QR code", err));
  }, [session]);

  if (loading) {
    return <div className="flex justify-center items-center h-screen"><Loader2 className="h-8 w-8 animate-spin" /></div>;
  }
  
  if (error) {
    return <div className="flex justify-center items-center h-screen text-destructive">{error}</div>;
  }

  if (!session || !template) {
    return <div className="flex justify-center items-center h-screen text-muted-foreground">No hay charla disponible.</div>;
  }

  return (
    <div className="max-w-4xl mx-auto p-4 md:p-6 space-y-6">
        <Button variant="ghost" onClick={() => router.back()} className="mb-2 -ml-4">
            <ChevronLeft className="mr-2 h-4 w-4"/>
            Volver a la selección de obra
        </Button>
      <Card>
          <CardHeader>
              <CardTitle className="text-3xl font-bold font-headline">{session.tema}</CardTitle>
              <CardDescription>Charla de Seguridad del día</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
              <div>
                  <h3 className="font-semibold text-lg mb-2">Puntos Clave a Tratar:</h3>
                  <ul className="space-y-2">
                      {template.bullets.map((bullet, index) => (
                          <li key={index} className="flex items-start gap-2">
                              <Check className="h-5 w-5 text-primary flex-shrink-0 mt-1" />
                              <span>{bullet}</span>
                          </li>
                      ))}
                  </ul>
              </div>
              {template.eppRecordatorio && template.eppRecordatorio.length > 0 && (
                <div>
                    <h3 className="font-semibold text-lg mb-2">Recordatorio EPP Requerido:</h3>
                    <div className="flex flex-wrap gap-2">
                        {template.eppRecordatorio.map((epp, index) => (
                            <div key={index} className="flex items-center gap-2 bg-muted p-2 rounded-md">
                                <Shield className="h-4 w-4 text-muted-foreground" />
                                <span className="text-sm font-medium">{epp}</span>
                            </div>
                        ))}
                    </div>
                </div>
              )}
          </CardContent>
      </Card>
      
      <Card className="bg-primary text-primary-foreground">
        <CardHeader>
            <CardTitle className="flex items-center gap-2">
                <QrCode />
                Registro de Asistencia
            </CardTitle>
            <CardDescription className="text-primary-foreground/80">
                Escanea este código con tu dispositivo móvil para registrar tu participación en esta charla.
            </CardDescription>
        </CardHeader>
        <CardContent className="flex justify-center items-center bg-white p-6 rounded-b-lg">
          {qrDataUrl ? (
            <img src={qrDataUrl} alt="Código QR para registro de asistencia" className="w-64 h-64" />
          ) : (
            <div className="w-64 h-64 flex items-center justify-center">
                <Loader2 className="animate-spin text-muted-foreground"/>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
