'use client';

import React, { useState } from 'react';
import { useSession } from 'next-auth/react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AlertTriangle, FileSearch, RotateCcw, Database } from 'lucide-react';
import { InvoiceUploader } from '@/components/admin/InvoiceUploader';
import {
  InvoiceResultsTable,
  type InvoiceItem,
  type InvoiceMeta,
  type ImportResult,
} from '@/components/admin/InvoiceResultsTable';
import { CatalogExport } from '@/components/admin/CatalogExport';

/**
 * Invoice Analyzer & Catalog Export — admin tool.
 *
 * Tab 1: Upload invoice photos → GPT-4o Vision extracts data → review → import.
 * Tab 2: Browse full product catalog, filter by vendor/year/category, download CSV.
 */
export default function InvoiceAnalyzerPage() {
  const { data: session } = useSession();

  const [items, setItems] = useState<InvoiceItem[]>([]);
  const [meta, setMeta] = useState<InvoiceMeta | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const hasAccess = session?.user?.role &&
    ['ADMIN', 'MANAGER', 'ORDERING_MANAGER', 'INVENTORY_MANAGER'].includes(session.user.role);

  const analyzeImages = async (base64Images: string[]) => {
    setIsAnalyzing(true);
    setError(null);
    setImportResult(null);
    try {
      const res = await fetch('/api/admin/invoice-analyzer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ images: base64Images }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || `Analysis failed (${res.status})`);
      }
      const data = await res.json();
      // Ensure total_cost field exists on every item
      const enriched = (data.items || []).map((item: any) => ({
        ...item,
        total_cost: item.total_cost ?? null,
      }));
      setItems(enriched);
      setMeta(data.invoice_meta || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Analysis failed');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const importItems = async (selectedItems: InvoiceItem[]) => {
    setIsImporting(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/invoice-analyzer/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: selectedItems }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || `Import failed (${res.status})`);
      }
      setImportResult(await res.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed');
    } finally {
      setIsImporting(false);
    }
  };

  const reset = () => {
    setItems([]);
    setMeta(null);
    setError(null);
    setImportResult(null);
  };

  if (!hasAccess) {
    return (
      <AppLayout>
        <div className="container mx-auto px-4 py-8">
          <Alert><AlertTriangle className="h-4 w-4" /><AlertDescription>You do not have permission to access this tool.</AlertDescription></Alert>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="container mx-auto px-4 py-8 max-w-7xl">
        {/* Header */}
        <div className="mb-6 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
            <FileSearch className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Invoice Analyzer & Catalog</h1>
            <p className="text-sm text-muted-foreground">Extract data from vendor invoices or browse your full product catalog</p>
          </div>
        </div>

        {error && (
          <Alert variant="destructive" className="mb-6">
            <AlertTriangle className="h-4 w-4" /><AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <Tabs defaultValue="analyze" className="space-y-6">
          <TabsList>
            <TabsTrigger value="analyze">
              <FileSearch className="h-4 w-4 mr-2" />Analyze Invoice
            </TabsTrigger>
            <TabsTrigger value="catalog">
              <Database className="h-4 w-4 mr-2" />Product Catalog
            </TabsTrigger>
          </TabsList>

          {/* Tab 1: Invoice Analyzer */}
          <TabsContent value="analyze" className="space-y-6">
            {items.length === 0 ? (
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-lg">Upload Invoice Images</CardTitle>
                      <CardDescription>
                        Photos of vendor invoices, packing slips, or order confirmations. Any image format works.
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <InvoiceUploader onImagesReady={analyzeImages} isAnalyzing={isAnalyzing} />
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Badge variant="secondary">{items.length} line items extracted</Badge>
                    <p className="text-sm text-muted-foreground">Review, edit, then import.</p>
                  </div>
                  <Button variant="ghost" size="sm" onClick={reset}>
                    <RotateCcw className="h-4 w-4 mr-2" />Start Over
                  </Button>
                </div>
                <InvoiceResultsTable
                  items={items}
                  meta={meta}
                  onItemsChange={setItems}
                  onImport={importItems}
                  isImporting={isImporting}
                  importResult={importResult}
                />
              </div>
            )}
          </TabsContent>

          {/* Tab 2: Product Catalog */}
          <TabsContent value="catalog">
            <CatalogExport />
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}
