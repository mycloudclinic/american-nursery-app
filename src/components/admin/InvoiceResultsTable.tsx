'use client';

import React, { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Table, TableHeader, TableBody, TableHead, TableRow, TableCell,
} from '@/components/ui/table';
import { Download, Upload, Loader2, Trash2, CheckCircle2, CopyCheck } from 'lucide-react';

export interface InvoiceItem {
  vendor_name: string;
  product_id: string;
  description: string;
  size: string;
  units_ordered: number | null;
  units_shipped: number | null;
  units_backordered: number | null;
  wholesale_price: number | null;
  retail_price: number | null;
  total_cost: number | null;
  order_date: string | null;
  delivery_date: string | null;
  invoice_number: string | null;
}

export interface InvoiceMeta {
  vendor_name?: string;
  invoice_number?: string;
  invoice_date?: string;
  total_amount?: number;
}

export interface ImportResult {
  success: boolean;
  created: number;
  updated: number;
  skipped: number;
  suppliers_created: number;
  errors: string[];
}

interface InvoiceResultsTableProps {
  items: InvoiceItem[];
  meta: InvoiceMeta | null;
  onItemsChange: (items: InvoiceItem[]) => void;
  onImport: (items: InvoiceItem[]) => void;
  isImporting: boolean;
  importResult: ImportResult | null;
}

/**
 * Editable table with bulk "Fill All" for vendor/date, shipped + cost columns,
 * inline editing, CSV export, and DB import.
 */
export function InvoiceResultsTable({
  items, meta, onItemsChange, onImport, isImporting, importResult,
}: InvoiceResultsTableProps) {
  const [selected, setSelected] = useState<Set<number>>(new Set(items.map((_, i) => i)));
  const [fillVendor, setFillVendor] = useState(meta?.vendor_name || '');
  const [fillDate, setFillDate] = useState(meta?.invoice_date || '');

  const toggleRow = (idx: number) => {
    setSelected((prev) => { const n = new Set(prev); n.has(idx) ? n.delete(idx) : n.add(idx); return n; });
  };

  const toggleAll = () => {
    setSelected((prev) => (prev.size === items.length ? new Set() : new Set(items.map((_, i) => i))));
  };

  const removeRow = (idx: number) => {
    const next = items.filter((_, i) => i !== idx);
    onItemsChange(next);
    setSelected((prev) => {
      const u = new Set<number>();
      prev.forEach((i) => { if (i < idx) u.add(i); else if (i > idx) u.add(i - 1); });
      return u;
    });
  };

  const updateField = (idx: number, field: keyof InvoiceItem, value: string) => {
    const next = [...items];
    const numFields: (keyof InvoiceItem)[] = ['units_ordered', 'units_shipped', 'units_backordered', 'wholesale_price', 'retail_price', 'total_cost'];
    (next[idx] as any)[field] = numFields.includes(field)
      ? (value === '' ? null : Number(value))
      : value;
    onItemsChange(next);
  };

  // Fill All: apply a value to every row for a given field
  const fillAll = (field: keyof InvoiceItem, value: string) => {
    const next = items.map((item) => ({ ...item, [field]: value }));
    onItemsChange(next);
  };

  const exportCSV = () => {
    const header = 'vendor_name,product_id,description,size,units_ordered,units_shipped,wholesale_price,retail_price,total_cost,order_date,delivery_date,invoice_number';
    const rows = items
      .filter((_, i) => selected.has(i))
      .map((r) => {
        const cost = r.total_cost ?? ((r.wholesale_price ?? 0) * (r.units_shipped ?? r.units_ordered ?? 0));
        return [r.vendor_name, r.product_id, `"${r.description}"`, r.size, r.units_ordered ?? '', r.units_shipped ?? '', r.wholesale_price ?? '', r.retail_price ?? '', cost || '', r.order_date ?? '', r.delivery_date ?? '', r.invoice_number ?? ''].join(',');
      });
    const blob = new Blob([header + '\n' + rows.join('\n')], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `invoice-extract-${Date.now()}.csv`;
    a.click();
  };

  const handleImport = () => {
    const sel = items.filter((_, i) => selected.has(i));
    if (sel.length) onImport(sel);
  };

  const inputClass = 'w-full bg-transparent border-b border-transparent hover:border-muted-foreground/30 focus:border-primary focus:outline-none text-sm py-0.5';

  return (
    <div className="space-y-4">
      {/* Meta badges */}
      {meta && (
        <div className="flex flex-wrap gap-3">
          {meta.vendor_name && <Badge variant="secondary">{meta.vendor_name}</Badge>}
          {meta.invoice_number && <Badge variant="outline">Invoice #{meta.invoice_number}</Badge>}
          {meta.invoice_date && <Badge variant="outline">{meta.invoice_date}</Badge>}
          {meta.total_amount != null && <Badge variant="outline">Total: ${meta.total_amount.toFixed(2)}</Badge>}
        </div>
      )}

      {/* Import result banner */}
      {importResult && (
        <Card className={importResult.success ? 'border-green-300 bg-green-50' : 'border-red-300 bg-red-50'}>
          <CardContent className="py-4">
            <div className="flex items-center gap-2 mb-2">
              <CheckCircle2 className="h-5 w-5 text-green-600" />
              <span className="font-medium">Import Complete</span>
            </div>
            <div className="flex flex-wrap gap-4 text-sm">
              <span><strong>{importResult.created}</strong> created</span>
              <span><strong>{importResult.updated}</strong> updated</span>
              <span><strong>{importResult.skipped}</strong> skipped</span>
              {importResult.suppliers_created > 0 && <span><strong>{importResult.suppliers_created}</strong> new suppliers</span>}
            </div>
            {importResult.errors.length > 0 && (
              <div className="mt-2 text-sm text-red-700">{importResult.errors.map((e, i) => <p key={i}>{e}</p>)}</div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Bulk fill controls */}
      <Card>
        <CardContent className="py-3 flex flex-wrap items-end gap-4">
          <div className="flex items-end gap-2">
            <div>
              <label className="text-xs font-medium text-muted-foreground">Fill All — Vendor</label>
              <input
                className="block w-48 text-sm border rounded-md px-2 py-1.5 mt-1"
                placeholder="Vendor name..."
                value={fillVendor}
                onChange={(e) => setFillVendor(e.target.value)}
              />
            </div>
            <Button size="sm" variant="outline" onClick={() => fillAll('vendor_name', fillVendor)} disabled={!fillVendor}>
              <CopyCheck className="h-3.5 w-3.5 mr-1" /> Apply
            </Button>
          </div>
          <div className="flex items-end gap-2">
            <div>
              <label className="text-xs font-medium text-muted-foreground">Fill All — Order Date</label>
              <input
                type="date"
                className="block w-40 text-sm border rounded-md px-2 py-1.5 mt-1"
                value={fillDate}
                onChange={(e) => setFillDate(e.target.value)}
              />
            </div>
            <Button size="sm" variant="outline" onClick={() => fillAll('order_date', fillDate)} disabled={!fillDate}>
              <CopyCheck className="h-3.5 w-3.5 mr-1" /> Apply
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Toolbar */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <p className="text-sm text-muted-foreground">{selected.size} of {items.length} selected</p>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={exportCSV} disabled={!selected.size}>
            <Download className="h-4 w-4 mr-2" />Export CSV
          </Button>
          <Button size="sm" onClick={handleImport} disabled={!selected.size || isImporting}>
            {isImporting ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Importing...</> : <><Upload className="h-4 w-4 mr-2" />Import {selected.size} Items</>}
          </Button>
        </div>
      </div>

      {/* Data table */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10"><Checkbox checked={selected.size === items.length} onCheckedChange={toggleAll} /></TableHead>
                  <TableHead>Vendor</TableHead>
                  <TableHead>SKU</TableHead>
                  <TableHead className="min-w-[180px]">Description</TableHead>
                  <TableHead>Size</TableHead>
                  <TableHead className="text-right">Ordered</TableHead>
                  <TableHead className="text-right">Shipped</TableHead>
                  <TableHead className="text-right">Wholesale</TableHead>
                  <TableHead className="text-right">Retail</TableHead>
                  <TableHead className="text-right">Total Cost</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item, idx) => {
                  const cost = item.total_cost ?? ((item.wholesale_price ?? 0) * (item.units_shipped ?? item.units_ordered ?? 0));
                  return (
                    <TableRow key={idx} className={selected.has(idx) ? '' : 'opacity-50'}>
                      <TableCell><Checkbox checked={selected.has(idx)} onCheckedChange={() => toggleRow(idx)} /></TableCell>
                      <TableCell>
                        <input className={inputClass} defaultValue={item.vendor_name} onBlur={(e) => updateField(idx, 'vendor_name', e.target.value)} />
                      </TableCell>
                      <TableCell>
                        <input className={`${inputClass} font-mono`} defaultValue={item.product_id} onBlur={(e) => updateField(idx, 'product_id', e.target.value)} />
                      </TableCell>
                      <TableCell>
                        <input className={inputClass} defaultValue={item.description} onBlur={(e) => updateField(idx, 'description', e.target.value)} />
                      </TableCell>
                      <TableCell>
                        <input className={`${inputClass} w-20`} defaultValue={item.size} onBlur={(e) => updateField(idx, 'size', e.target.value)} />
                      </TableCell>
                      <TableCell className="text-right">
                        <input type="number" className={`${inputClass} w-16 text-right`} defaultValue={item.units_ordered ?? ''} onBlur={(e) => updateField(idx, 'units_ordered', e.target.value)} />
                      </TableCell>
                      <TableCell className="text-right">
                        <input type="number" className={`${inputClass} w-16 text-right`} defaultValue={item.units_shipped ?? ''} onBlur={(e) => updateField(idx, 'units_shipped', e.target.value)} />
                      </TableCell>
                      <TableCell className="text-right">
                        <input type="number" step="0.01" className={`${inputClass} w-20 text-right`} defaultValue={item.wholesale_price ?? ''} onBlur={(e) => updateField(idx, 'wholesale_price', e.target.value)} />
                      </TableCell>
                      <TableCell className="text-right">
                        <input type="number" step="0.01" className={`${inputClass} w-20 text-right`} defaultValue={item.retail_price ?? ''} onBlur={(e) => updateField(idx, 'retail_price', e.target.value)} />
                      </TableCell>
                      <TableCell className="text-right font-mono text-sm text-muted-foreground">${cost.toFixed(2)}</TableCell>
                      <TableCell className="text-sm text-muted-foreground whitespace-nowrap">{item.order_date || item.delivery_date || '–'}</TableCell>
                      <TableCell>
                        <button onClick={() => removeRow(idx)} className="text-muted-foreground hover:text-destructive transition-colors">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
