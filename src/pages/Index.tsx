import AppLayout from "@/components/AppLayout";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";

const Index = () => {
  const navigate = useNavigate();

  return (
    <AppLayout>
      <div className="flex flex-col items-center justify-center min-h-[70vh] px-4">
        <div className="liquid-glass-card rounded-[36px] p-8 sm:p-12 text-center max-w-md">
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight mb-4">Selamat Datang di AMARTA</h1>
        <p className="text-muted-foreground mb-8 max-w-md">
          Teman setia untuk kesehatan mental dan dukungan emosional Anda.
        </p>
        <Button onClick={() => navigate("/chat")} size="lg" className="rounded-full bg-gradient-to-br from-[#076653] to-[#0f8a6f]">
          Mulai Chat Sekarang
        </Button>
        </div>
      </div>
    </AppLayout>
  );
};

export default Index;