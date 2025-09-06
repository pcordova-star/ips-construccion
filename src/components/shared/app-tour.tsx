"use client";

import * as React from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ArrowLeft, ArrowRight, CheckCircle } from "lucide-react";

export type TourStep = {
  title: string;
  description: React.ReactNode;
};

interface AppTourProps {
  steps: TourStep[];
  storageKey: string;
}

export function AppTour({ steps, storageKey }: AppTourProps) {
  const [isOpen, setIsOpen] = React.useState(false);
  const [currentStep, setCurrentStep] = React.useState(0);

  React.useEffect(() => {
    try {
      const tourCompleted = localStorage.getItem(storageKey);
      if (!tourCompleted) {
        setIsOpen(true);
      }
    } catch (error) {
      console.error("Could not access localStorage:", error);
    }
  }, [storageKey]);

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(prev => prev + 1);
    } else {
      handleFinish();
    }
  };

  const handlePrev = () => {
    if (currentStep > 0) {
      setCurrentStep(prev => prev - 1);
    }
  };
  
  const handleFinish = () => {
    try {
        localStorage.setItem(storageKey, "true");
    } catch (error) {
        console.error("Could not write to localStorage:", error);
    }
    setIsOpen(false);
  }

  if (!isOpen || steps.length === 0) {
    return null;
  }
  
  const step = steps[currentStep];

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleFinish()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{step.title}</DialogTitle>
          <DialogDescription asChild>
            <div className="mt-2 text-sm text-muted-foreground">{step.description}</div>
          </DialogDescription>
        </DialogHeader>
        <div className="flex items-center justify-center text-sm text-muted-foreground">
            {currentStep + 1} / {steps.length}
        </div>
        <DialogFooter className="sm:justify-between">
           <Button variant="outline" onClick={handlePrev} disabled={currentStep === 0}>
             <ArrowLeft className="mr-2 h-4 w-4" />
             Anterior
           </Button>
            {currentStep === steps.length - 1 ? (
                 <Button onClick={handleFinish}>
                    <CheckCircle className="mr-2 h-4 w-4" />
                    Finalizar Tour
                </Button>
            ) : (
                <Button onClick={handleNext}>
                    Siguiente
                    <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
            )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
