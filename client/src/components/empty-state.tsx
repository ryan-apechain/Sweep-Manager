import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { Plus, Inbox } from "lucide-react";

export default function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-20 px-4 text-center" data-testid="empty-state">
      <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-5">
        <Inbox className="w-8 h-8 text-primary" />
      </div>
      <h3 className="text-xl font-bold text-foreground mb-2">No sweeps yet</h3>
      <p className="text-muted-foreground text-sm max-w-md mb-6">
        Create your first sweep to start acquiring NFTs from a collection on ApeChain.
        Set your budget, timing, and parameters.
      </p>
      <Link href="/create">
        <Button className="gap-2" data-testid="button-create-first-sweep">
          <Plus className="w-4 h-4" />
          Create Your First Sweep
        </Button>
      </Link>
    </div>
  );
}
