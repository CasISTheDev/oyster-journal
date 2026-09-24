//Here we will create a form for the user to submit a trade
import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";

type Props = { //Props is a type that is used to pass data to the component
    loading: boolean;
    onCreate: (payload: {
        symbol: string;
        direction: "long" | "short";
        entry_price: number;
        exit_price: number;
        quantity?: number;
        result?: "win" | "loss" | "break-even";
        notes: string | null;
        screenshot_url: string | null;
        setup: string | null;
    }, screenshotFile?: File | null) => Promise<void>;
};

export function TradeForm({ loading, onCreate }: Props) {
    const [symbol, setSymbol] = useState("")
    const [direction, setDirection] = useState<"long" | "short">("long")
    const [entryPrice, setEntryPrice] = useState("")
    const [exitPrice, setExitPrice] = useState("")
    const [quantity, setQuantity] = useState("1")
    const [setup, setSetup] = useState("")
    const [notes, setNotes] = useState("")
    const [noteDraft, setNoteDraft] = useState("");
    const [isNoteDialogOpen, setIsNoteDialogOpen] = useState(false);
    const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
    const [screenshotPreviewUrl, setScreenshotPreviewUrl] = useState<string | null>(null);
    const [screenshotError, setScreenshotError] = useState<string | null>(null);
    const screenshotInputRef = useRef<HTMLInputElement | null>(null);
    const entryPriceNum = Number(entryPrice.trim());
    const exitPriceNum = Number(exitPrice.trim());
    const quantityNum = Number(quantity.trim());
    const isQuantityValid = quantity.trim().length > 0 && !isNaN(quantityNum) && quantityNum > 0;

    // Validation functions matching backend exactly
    const isSymbolValid = symbol.trim().length > 0;
    const isEntryPriceValid = entryPrice.trim().length > 0 && !isNaN(entryPriceNum) && entryPriceNum > 0;
    const isExitPriceValid = exitPrice.trim().length > 0 && !isNaN(exitPriceNum) && exitPriceNum > 0;
    const setupTrimmed = setup.trim();
    const setUpValue = setupTrimmed.length > 0 ? setupTrimmed : null;
    const isSetupValid = setUpValue === null || setUpValue.length <= 50;
    const notesTrimmed = notes.trim();
    const notesValue = notesTrimmed.length > 0 ? notesTrimmed : null;
    const canSubmit = 
        !loading && 
        isSymbolValid && 
        isEntryPriceValid && 
        isExitPriceValid &&
        isQuantityValid &&
        isSetupValid;
    
    // Get error message for each field (matches backend validation messages)
    const getSymbolError = () => {
        if (symbol.trim().length === 0) {
            return "Add the ticker (e.g. AAPL, SPY)";
        }
        return null;
    };
    
    const getEntryPriceError = () => {
        if (entryPrice.trim().length === 0) {
            return "Enter the price you got in at";
        }
        if (isNaN(entryPriceNum)) {
            return "Use a number (e.g. 150.25)";
        }
        if (entryPriceNum <= 0) {
            return "Price must be greater than 0";
        }
        return null;
    };
    const getSetupError = () => {
        if (setupTrimmed.length === 0) {
            return null;
        }
        if (setupTrimmed.length > 50) {
            return "Keep it under 50 characters";
        }
        return null;
    };
    const getExitPriceError = () => {
        if (exitPrice.trim().length === 0) {
            return "Enter the price you exited at";
        }
        if (isNaN(exitPriceNum)) {
            return "Use a number (e.g. 152.00)";
        }
        if (exitPriceNum <= 0) {
            return "Price must be greater than 0";
        }
        return null;
    };
    const getQuantityError = () => {
        if (quantity.trim().length === 0) return "Enter position size (e.g. 1)";
        if (isNaN(quantityNum)) return "Use a number";
        if (quantityNum <= 0) return "Must be greater than 0";
        return null;
    };

    useEffect(() => {
        if (!screenshotFile) {
            setScreenshotPreviewUrl(null);
            return;
        }
        const url = URL.createObjectURL(screenshotFile);
        setScreenshotPreviewUrl(url);
        return () => URL.revokeObjectURL(url);
    }, [screenshotFile]);

    async function handleSubmit(){ //handleSubmit is a function that is used to submit the form
        if (!canSubmit) return;

        try {
            const qty = quantityNum > 0 ? quantityNum : 1;
            await onCreate({
                symbol: symbol.trim(),
                direction,
                entry_price: entryPriceNum,
                exit_price: exitPriceNum,
                quantity: qty,
                notes: notesValue,
                screenshot_url: null,
                setup: setUpValue,
            }, screenshotFile);

            setSymbol("");
            setEntryPrice("");
            setExitPrice("");
            setQuantity("1");
            setSetup("");
            setNotes("");
            setNoteDraft("");
            setScreenshotFile(null);
            setDirection("long");
        } catch (error) {
            // Error is handled by parent component, don't clear form on error
        }
    }

    const openNoteDialog = () => {
        setNoteDraft(notes);
        setIsNoteDialogOpen(true);
    };

    const saveNote = () => {
        setNotes(noteDraft.trim());
        setIsNoteDialogOpen(false);
    };
       
    return (
        <div className="min-w-0 space-y-4">
            <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
                <div className="flex min-w-0 flex-col gap-2">
                    <label className="text-xs font-medium text-muted-foreground">Symbol (ticker)</label>
                    <Input
                        placeholder="e.g. AAPL, SPY, QQQ"
                        value={symbol}
                        onChange={(e) => setSymbol(e.target.value)}
                        aria-invalid={!!getSymbolError()}
                        className="min-w-0 border-border rounded-md"
                    />
                    {getSymbolError() && (
                        <span className="text-xs text-destructive">{getSymbolError()}</span>
                    )}
                </div>
                <div className="flex min-w-0 flex-col gap-2">
                    <label className="text-xs font-medium text-muted-foreground">Direction</label>
                    <Select
                        value={direction}
                        onChange={(event) => setDirection(event.target.value as "long" | "short")}
                        aria-label="Direction"
                    >
                        <option value="long">Long</option>
                        <option value="short">Short</option>
                    </Select>
                </div>
                <div className="flex min-w-0 flex-col gap-2">
                    <label className="text-xs font-medium text-muted-foreground">Entry price</label>
                    <Input
                        placeholder="Price you entered at"
                        type="number"
                        value={entryPrice}
                        onChange={(e) => setEntryPrice(e.target.value)}
                        aria-invalid={!!getEntryPriceError()}
                        className="min-w-0 border-border rounded-md"
                    />
                    {getEntryPriceError() && (
                        <span className="text-xs text-destructive">{getEntryPriceError()}</span>
                    )}
                </div>
                <div className="flex min-w-0 flex-col gap-2">
                    <label className="text-xs font-medium text-muted-foreground">Exit price</label>
                    <Input
                        placeholder="Price you exited at"
                        type="number"
                        value={exitPrice}
                        onChange={(e) => setExitPrice(e.target.value)}
                        aria-invalid={!!getExitPriceError()}
                        className="min-w-0 border-border rounded-md"
                    />
                    {getExitPriceError() && (
                        <span className="text-xs text-destructive">{getExitPriceError()}</span>
                    )}
                </div>
                <div className="flex min-w-0 flex-col gap-2">
                    <label className="text-xs font-medium text-muted-foreground">Quantity (size)</label>
                    <Input
                        placeholder="e.g. 1"
                        type="number"
                        min={0.0001}
                        step="any"
                        value={quantity}
                        onChange={(e) => setQuantity(e.target.value)}
                        aria-invalid={!!getQuantityError()}
                        className="min-w-0 border-border rounded-md"
                    />
                    {getQuantityError() && (
                        <span className="text-xs text-destructive">{getQuantityError()}</span>
                    )}
                    <p className="text-xs text-muted-foreground">P&L = (exit − entry) × quantity. Use 1 if entry/exit are total $.</p>
                </div>
                <div className="flex min-w-0 flex-col gap-2 sm:col-span-2 lg:col-span-1">
                    <label className="text-xs font-medium text-muted-foreground">Setup (optional)</label>
                    <Input
                        placeholder="e.g. Opening Range Breakout, Pullback"
                        value={setup}
                        onChange={(e) => setSetup(e.target.value)}
                        aria-invalid={!!getSetupError()}
                        className="min-w-0 border-border rounded-md"
                    />
                    {getSetupError() && (
                        <span className="text-xs text-destructive">{getSetupError()}</span>
                    )}
                </div>
            </div>
            <div className="flex flex-wrap items-center gap-4 border-t border-border/60 pt-4">
                <div className="flex flex-wrap items-center gap-4">
                    <Button type="button" variant="secondary" onClick={openNoteDialog}>
                        {notesTrimmed.length > 0 ? "Edit note" : "Add a note (optional)"}
                    </Button>
                    <Button type="button" variant="secondary" onClick={() => screenshotInputRef.current?.click()}>
                        Add screenshot (optional)
                    </Button>
                    <Input
                        ref={screenshotInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={(event) => {
                            const file = event.target.files?.[0] ?? null;
                            if (!file) {
                                setScreenshotFile(null);
                                setScreenshotError(null);
                                return;
                            }
                            const isValidType = ["image/png", "image/jpeg", "image/webp"].includes(file.type);
                            if (!isValidType) {
                                setScreenshotFile(null);
                                setScreenshotError("Please use a PNG, JPEG, or WebP image.");
                                if (event.target) event.target.value = "";
                                return;
                            }
                            setScreenshotError(null);
                            setScreenshotFile(file);
                        }}
                        className="hidden"
                    />
                    {screenshotPreviewUrl && (
                        <img
                            src={screenshotPreviewUrl}
                            alt="Screenshot preview"
                            className="h-16 w-16 shrink-0 rounded-md border border-border object-cover"
                        />
                    )}
                </div>
                {screenshotError && (
                    <span className="text-xs text-destructive">{screenshotError}</span>
                )}
                <Button variant="glass" onClick={handleSubmit} disabled={!canSubmit} className="ml-auto shrink-0">
                    {loading ? <Loader2 className="size-4 animate-spin" /> : null}
                    {loading ? "Saving..." : "Save trade"}
                </Button>
            </div>
            <Dialog open={isNoteDialogOpen} onOpenChange={setIsNoteDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{notesTrimmed.length > 0 ? "Edit your note" : "Add a note"}</DialogTitle>
                        <p className="text-sm text-muted-foreground font-normal">
                            Jot down why you took the trade, what you saw on the chart, or what you’d do differently. Helps when you review later.
                        </p>
                    </DialogHeader>
                    <Textarea
                        value={noteDraft}
                        onChange={(e) => setNoteDraft(e.target.value)}
                        placeholder="e.g. Broke above VWAP with volume, held the 9:45 high as support..."
                        className="text-foreground placeholder:text-muted-foreground"
                    />
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setIsNoteDialogOpen(false)}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            variant="default"
                            onClick={saveNote}
                        >
                            Save note
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>  
    ); //Returns the form and the button
}