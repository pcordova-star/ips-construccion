
export default function CharlasLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-muted/40">
        <div className="container mx-auto max-w-4xl py-8">
            {children}
        </div>
    </div>
  );
}
