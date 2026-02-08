import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation } from "@tanstack/react-query";
import { useAccount } from "wagmi";
import { useLocation } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import {
  ArrowLeft,
  Coins,
  Clock,
  Target,
  Shield,
  Settings2,
  Wallet,
  Zap,
} from "lucide-react";
import { Link } from "wouter";

const createSweepFormSchema = z.object({
  collectionAddress: z.string().regex(/^0x[a-fA-F0-9]{40}$/, "Enter a valid contract address"),
  collectionName: z.string().optional(),
  totalBudget: z.string().min(1, "Budget is required").refine((v) => parseFloat(v) > 0, "Budget must be positive"),
  maxPricePerItem: z.string().optional(),
  maxQuantity: z.string().optional(),
  startTime: z.string().min(1, "Start time is required"),
  endTime: z.string().min(1, "End time is required"),
  intervalMinutes: z.string().default("60"),
  enableMaxPrice: z.boolean().default(false),
  enableMaxQuantity: z.boolean().default(false),
});

type FormValues = z.infer<typeof createSweepFormSchema>;

function WalletRequiredPrompt() {
  return (
    <div className="flex flex-col items-center justify-center py-24 px-4 text-center" data-testid="wallet-required">
      <div className="w-20 h-20 rounded-2xl bg-primary/10 glow-blue flex items-center justify-center mb-6">
        <Wallet className="w-10 h-10 text-primary" />
      </div>
      <h2 className="text-2xl font-bold text-foreground mb-2">Wallet Required</h2>
      <p className="text-muted-foreground text-sm max-w-md mb-6">
        Connect your wallet to create a new sweep. Your wallet address will be used to identify your sweeps and manage escrow deposits.
      </p>
      <Link href="/">
        <Button variant="outline" className="gap-2" data-testid="button-back-to-dashboard">
          <ArrowLeft className="w-4 h-4" />
          Back to Dashboard
        </Button>
      </Link>
    </div>
  );
}

export default function CreateSweep() {
  const { address, isConnected } = useAccount();
  const [, navigate] = useLocation();
  const { toast } = useToast();

  const now = new Date();
  const oneHourLater = new Date(now.getTime() + 60 * 60 * 1000);
  const oneDayLater = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  const formatDateForInput = (d: Date) => {
    const offset = d.getTimezoneOffset();
    const local = new Date(d.getTime() - offset * 60 * 1000);
    return local.toISOString().slice(0, 16);
  };

  const form = useForm<FormValues>({
    resolver: zodResolver(createSweepFormSchema),
    defaultValues: {
      collectionAddress: "",
      collectionName: "",
      totalBudget: "",
      maxPricePerItem: "",
      maxQuantity: "",
      startTime: formatDateForInput(oneHourLater),
      endTime: formatDateForInput(oneDayLater),
      intervalMinutes: "60",
      enableMaxPrice: false,
      enableMaxQuantity: false,
    },
  });

  const enableMaxPrice = form.watch("enableMaxPrice");
  const enableMaxQuantity = form.watch("enableMaxQuantity");

  const createMutation = useMutation({
    mutationFn: async (values: FormValues) => {
      const payload = {
        walletAddress: address,
        collectionAddress: values.collectionAddress,
        collectionName: values.collectionName || null,
        totalBudget: values.totalBudget,
        maxPricePerItem: values.enableMaxPrice && values.maxPricePerItem ? values.maxPricePerItem : null,
        maxQuantity: values.enableMaxQuantity && values.maxQuantity ? parseInt(values.maxQuantity) : null,
        startTime: new Date(values.startTime).toISOString(),
        endTime: new Date(values.endTime).toISOString(),
        intervalMinutes: parseInt(values.intervalMinutes),
        status: "pending" as const,
      };
      const res = await apiRequest("POST", "/api/sweeps", payload);
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/sweeps"] });
      toast({ title: "Sweep created", description: "Your sweep has been configured. Deposit funds to activate." });
      navigate(`/sweep/${data.id}`);
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const onSubmit = (values: FormValues) => {
    createMutation.mutate(values);
  };

  if (!isConnected) {
    return <WalletRequiredPrompt />;
  }

  return (
    <div className="max-w-2xl mx-auto pt-8 space-y-6">
      <div>
        <Link href="/">
          <Button variant="ghost" size="sm" className="gap-1.5 mb-4 text-muted-foreground" data-testid="button-back">
            <ArrowLeft className="w-3.5 h-3.5" />
            Back
          </Button>
        </Link>
        <div className="flex items-center gap-2 mb-1">
          <Zap className="w-5 h-5 text-primary" />
          <h1 className="text-2xl font-bold text-foreground tracking-tight" data-testid="text-create-title">
            Create New Sweep
          </h1>
        </div>
        <p className="text-sm text-muted-foreground">
          Configure your automated sweep for an NFT collection on ApeChain
        </p>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
          <Card>
            <CardContent className="p-5 space-y-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <Target className="w-4 h-4 text-primary" />
                Collection
              </div>

              <FormField
                control={form.control}
                name="collectionAddress"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Contract Address</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="0x..."
                        className="font-mono text-sm"
                        data-testid="input-collection-address"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>The NFT collection contract address on ApeChain</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="collectionName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Collection Name (optional)</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g. Bored Ape Yacht Club"
                        data-testid="input-collection-name"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5 space-y-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <Coins className="w-4 h-4 text-primary" />
                Budget
              </div>

              <FormField
                control={form.control}
                name="totalBudget"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Total Budget (APE)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        step="0.01"
                        placeholder="1000"
                        data-testid="input-budget"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>Maximum amount of APE to spend on this sweep</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5 space-y-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <Clock className="w-4 h-4 text-primary" />
                Timing
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="startTime"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Start Time</FormLabel>
                      <FormControl>
                        <Input
                          type="datetime-local"
                          data-testid="input-start-time"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="endTime"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>End Time</FormLabel>
                      <FormControl>
                        <Input
                          type="datetime-local"
                          data-testid="input-end-time"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="intervalMinutes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Purchase Interval</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-interval">
                          <SelectValue placeholder="Select interval" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="5">Every 5 minutes</SelectItem>
                        <SelectItem value="15">Every 15 minutes</SelectItem>
                        <SelectItem value="30">Every 30 minutes</SelectItem>
                        <SelectItem value="60">Every hour</SelectItem>
                        <SelectItem value="120">Every 2 hours</SelectItem>
                        <SelectItem value="360">Every 6 hours</SelectItem>
                        <SelectItem value="720">Every 12 hours</SelectItem>
                        <SelectItem value="1440">Every 24 hours</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormDescription>How often the sweep bot will attempt purchases</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5 space-y-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <Settings2 className="w-4 h-4 text-primary" />
                Parameters
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <Label className="text-sm font-medium">Max Price Per Item</Label>
                    <p className="text-xs text-muted-foreground mt-0.5">Set a maximum price you're willing to pay per NFT</p>
                  </div>
                  <FormField
                    control={form.control}
                    name="enableMaxPrice"
                    render={({ field }) => (
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        data-testid="switch-max-price"
                      />
                    )}
                  />
                </div>

                {enableMaxPrice && (
                  <FormField
                    control={form.control}
                    name="maxPricePerItem"
                    render={({ field }) => (
                      <FormItem>
                        <FormControl>
                          <Input
                            type="number"
                            step="0.01"
                            placeholder="Max price in APE"
                            data-testid="input-max-price"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}

                <Separator />

                <div className="flex items-center justify-between gap-4">
                  <div>
                    <Label className="text-sm font-medium">Max Quantity</Label>
                    <p className="text-xs text-muted-foreground mt-0.5">Limit the total number of items to acquire</p>
                  </div>
                  <FormField
                    control={form.control}
                    name="enableMaxQuantity"
                    render={({ field }) => (
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        data-testid="switch-max-quantity"
                      />
                    )}
                  />
                </div>

                {enableMaxQuantity && (
                  <FormField
                    control={form.control}
                    name="maxQuantity"
                    render={({ field }) => (
                      <FormItem>
                        <FormControl>
                          <Input
                            type="number"
                            min="1"
                            placeholder="Maximum number of items"
                            data-testid="input-max-quantity"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="glow-blue">
            <CardContent className="p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-foreground mb-3">
                <Shield className="w-4 h-4 text-primary" />
                Escrow & Deposit
              </div>
              <p className="text-sm text-muted-foreground mb-4">
                After creating this sweep, you'll be prompted to deposit your funds into an escrow smart contract.
                The funds will be held securely until the sweep completes according to your timing and parameter settings.
                You can cancel and withdraw unspent funds at any time.
              </p>

              <div className="flex items-center gap-3 flex-wrap">
                <Button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="gap-2"
                  data-testid="button-create-sweep"
                >
                  {createMutation.isPending ? (
                    <div className="w-4 h-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
                  ) : (
                    <Zap className="w-4 h-4" />
                  )}
                  {createMutation.isPending ? "Creating..." : "Create Sweep"}
                </Button>
                <Link href="/">
                  <Button variant="outline" type="button" data-testid="button-cancel-create">
                    Cancel
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </form>
      </Form>
    </div>
  );
}
