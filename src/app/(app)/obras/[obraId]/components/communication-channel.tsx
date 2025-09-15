
"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Paperclip, Send, Loader2, File, X } from "lucide-react";
import {
  collection,
  addDoc,
  serverTimestamp,
  query,
  orderBy,
  onSnapshot,
  Timestamp,
} from "firebase/firestore";
import {
  ref,
  uploadBytesResumable,
  getDownloadURL,
  UploadTask,
} from "firebase/storage";
import { db, storage } from "@/lib/firebase";
import { formatDistanceToNow } from "date-fns";
import { es } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { Progress } from "@/components/ui/progress";

interface CommunicationChannelProps {
  obraId: string;
  userType: "internal" | "client";
  userName: string;
}

type Message = {
  id: string;
  text: string;
  sender: "internal" | "client";
  senderName: string;
  createdAt: Timestamp;
  fileUrl?: string;
  fileName?: string;
};

export function CommunicationChannel({
  obraId,
  userType,
  userName,
}: CommunicationChannelProps) {
  const [messages, setMessages] = React.useState<Message[]>([]);
  const [newMessage, setNewMessage] = React.useState("");
  const [file, setFile] = React.useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = React.useState<number | null>(null);
  const [isSending, setIsSending] = React.useState(false);
  const [uploadTask, setUploadTask] = React.useState<UploadTask | null>(null);

  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const scrollAreaRef = React.useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  React.useEffect(() => {
    const messagesCol = collection(db, "obras", obraId, "communications");
    const q = query(messagesCol, orderBy("createdAt", "asc"));

    const unsubscribe = onSnapshot(q, (querySnapshot) => {
      const msgs = querySnapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as Message[];
      setMessages(msgs);
    });

    return () => unsubscribe();
  }, [obraId]);

  React.useEffect(() => {
    if (scrollAreaRef.current) {
        const scrollContainer = scrollAreaRef.current.querySelector('div[data-radix-scroll-area-viewport]');
        if (scrollContainer) {
            scrollContainer.scrollTop = scrollContainer.scrollHeight;
        }
    }
  }, [messages]);


  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setFile(e.target.files[0]);
    }
  };
  
  const handleCancelUpload = () => {
    if (uploadTask) {
        uploadTask.cancel();
        setUploadTask(null);
        setUploadProgress(null);
        setIsSending(false);
        toast({ title: "Cancelado", description: "La subida del archivo ha sido cancelada."});
    }
  }

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() && !file) return;

    setIsSending(true);

    let fileUrl: string | undefined = undefined;
    let fileName: string | undefined = undefined;

    try {
        if (file) {
            fileName = file.name;
            const storageRef = ref(storage, `communications/${obraId}/${Date.now()}_${file.name}`);
            const task = uploadBytesResumable(storageRef, file);
            setUploadTask(task);

            fileUrl = await new Promise<string>((resolve, reject) => {
                task.on(
                    "state_changed",
                    (snapshot) => {
                        const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
                        setUploadProgress(progress);
                    },
                    (error) => {
                        if (error.code !== 'storage/canceled') {
                             console.error("Upload failed", error);
                             toast({
                                title: "Error de Subida",
                                description: "No se pudo adjuntar el archivo.",
                                variant: "destructive",
                            });
                        }
                        reject(error);
                    },
                    async () => {
                        try {
                            const downloadURL = await getDownloadURL(task.snapshot.ref);
                            resolve(downloadURL);
                        } catch (error) {
                            reject(error);
                        }
                    }
                );
            });
        }
        
        const messagesCol = collection(db, "obras", obraId, "communications");
        await addDoc(messagesCol, {
            text: newMessage,
            sender: userType,
            senderName: userName,
            createdAt: serverTimestamp(),
            ...(fileUrl && { fileUrl }),
            ...(fileName && { fileName }),
        });

        setNewMessage("");
        setFile(null);

    } catch (error: any) {
        if (error.code !== 'storage/canceled') {
            console.error("Error sending message", error);
            toast({
                title: "Error",
                description: "No se pudo enviar el mensaje.",
                variant: "destructive",
            });
        }
    } finally {
        setIsSending(false);
        setUploadProgress(null);
        setUploadTask(null);
    }
  };

  return (
    <div className="flex flex-col h-[600px] border rounded-lg">
      <ScrollArea className="flex-1 p-4" ref={scrollAreaRef}>
        <div className="space-y-6">
          {messages.map((msg) => {
            const isSender = msg.sender === userType;
            return (
              <div
                key={msg.id}
                className={cn(
                  "flex items-end gap-2",
                  isSender ? "justify-end" : "justify-start"
                )}
              >
                {!isSender && (
                  <Avatar className="h-8 w-8">
                    <AvatarFallback>
                      {msg.senderName.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                )}
                <div
                  className={cn(
                    "max-w-md rounded-lg p-3",
                    isSender
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted"
                  )}
                >
                  <p className="text-sm font-semibold mb-1">{msg.senderName}</p>
                  <p className="text-sm whitespace-pre-wrap">{msg.text}</p>
                  {msg.fileUrl && (
                     <a 
                        href={msg.fileUrl} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className={cn(
                            "mt-2 flex items-center gap-2 p-2 rounded-md",
                            isSender ? "bg-primary-foreground/10 hover:bg-primary-foreground/20" : "bg-background/50 hover:bg-background"
                        )}
                    >
                        <File className="h-5 w-5"/>
                        <span className="text-sm font-medium truncate">{msg.fileName}</span>
                     </a>
                  )}
                  <p className="text-xs opacity-70 mt-2 text-right">
                    {msg.createdAt
                      ? formatDistanceToNow(msg.createdAt.toDate(), {
                          addSuffix: true,
                          locale: es,
                        })
                      : "Enviando..."}
                  </p>
                </div>
                {isSender && (
                  <Avatar className="h-8 w-8">
                    <AvatarFallback className="bg-primary text-primary-foreground">
                      {msg.senderName.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                )}
              </div>
            );
          })}
        </div>
      </ScrollArea>
      <div className="p-4 border-t bg-background/50">
        <form onSubmit={handleSendMessage} className="flex items-center gap-2">
          <Input
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            placeholder="Escribe tu mensaje..."
            autoComplete="off"
            disabled={isSending}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => fileInputRef.current?.click()}
            disabled={isSending}
          >
            <Paperclip className="h-5 w-5" />
            <span className="sr-only">Adjuntar archivo</span>
          </Button>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            className="hidden"
            disabled={isSending}
          />
          <Button type="submit" size="icon" disabled={isSending || (!newMessage.trim() && !file)}>
            {isSending && !uploadProgress ? <Loader2 className="animate-spin"/> : <Send className="h-5 w-5" />}
            <span className="sr-only">Enviar</span>
          </Button>
        </form>
         {file && !isSending && (
            <div className="mt-2 text-sm text-muted-foreground flex items-center justify-between">
                <span>Archivo adjunto: {file.name}</span>
                <Button variant="ghost" size="sm" onClick={() => setFile(null)}>Quitar</Button>
            </div>
        )}
        {uploadProgress !== null && (
            <div className="mt-2 space-y-1">
                <Progress value={uploadProgress} className="h-2" />
                <div className="flex justify-between items-center">
                    <p className="text-xs text-muted-foreground">Subiendo archivo... {Math.round(uploadProgress)}%</p>
                    <Button variant="link" size="sm" className="text-xs h-auto p-0 text-destructive" onClick={handleCancelUpload}>
                        Cancelar
                    </Button>
                </div>
            </div>
        )}
      </div>
    </div>
  );
}
