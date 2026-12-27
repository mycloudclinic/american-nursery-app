'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Table, TableHeader, TableBody, TableHead, TableRow, TableCell,
} from '@/components/ui/table';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Download, Loader2, ArrowUpDown, Package } from 'lucide-react';

interface CatalogItem {
  id: string;
  sku: string;
  name: string;
  description: string | null;
  sizeLabel: string | null;
  retailPrice: number;
  wholesalePrice: number | null;
  cost: number | null;
  status: string;
  plantType: string | null;
  vendor: string;
  category: string;
  stockQty: number;
  unitCost: number | null;
  lastRestocked: string | null;
  createdAt: string;
  year: number;
}

interface Filters {
  vendors: string[];
  categories: string[];
  years: number[];
  statuses: string[];
}

type SortField = 'name' | 'vendor' | 'category' | 'retailPrice' | 'wholesalePrice' | 'stockQty' | 'createdAt';

/**
 * Full product catalog viewer with filters, sorting, and CSV download.
 */
export function CatalogExport() {
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [filters, setFilters] = useState<Filters | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Active filters
  const [vendorFilter, setVendorFilter] = useState('all');
  const [yearFilter, setYearFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortField, setSortField] = useState<SortField>('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  useEffect(() => { fetchCatalog(); }, []);

  const fetchCatalog = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/catalog-export');
      if (!res.ok) throw new Error('Failed to load catalog');
      const data = await res.json();
      setCatalog(data.catalog);
      setFilters(data.filters);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load catalog');
    } finally {
      setLoading(false);
    }
  };

  // Client-side filter + sort for instant interaction
  const filtered = useMemo(() => {
    let result = [...catalog];
    if (vendorFilter !== 'all') result = result.filter((p) => p.vendor === vendorFilter);
    if (yearFilter !== 'all') result = result.filter((p) => p.year === Number(yearFilter));
    if (categoryFilter !== 'all') result = result.filter((p) => p.category === categoryFilter);
    if (statusFilter !== 'all') result = result.filter((p) => p.status === statusFilter);

    result.sort((a, b) => {
      let av = a[sortField] ?? '', bv = b[sortField] ?? '';
      if (typeof av === 'number' && typeof bv === 'number') return sortDir === 'asc' ? av - bv : bv - av;
      return sortDir === 'asc' ? String(av).localeCompare(String(bv)) : String(bv).localeCompare(String(av));
    });
    return result;
  }, [catalog, vendorFilter, yearFilter, categoryFilter, statusFilter, sortField, sortDir]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else { setSortField(field); setSortDir('asc'); }
  };

  const SortHeader = ({ field, children }: { field: SortField; children: React.ReactNode }) => (
    <button className="flex items-center gap-1 hover:text-foreground transition-colors" onClick={() => toggleSort(field)}>
      {children}
      <ArrowUpDown className={`h-3 w-3 ${sortField === field ? 'text-primary' : 'text-muted-foreground/50'}`} />
    </button>
  );

  const downloadCSV = () => {
    const header = 'SKU,Name,Size,Vendor,Category,Status,Retail,Wholesale,Cost,Stock,Plant Type,Year,Last Restocked';
    const rows = filtered.map((p) =>
      [p.sku, `"${p.name}"`, p.sizeLabel || '', `"${p.vendor}"`, p.category, p.status, p.retailPrice, p.wholesalePrice ?? '', p.cost ?? '', p.stockQty, p.plantType || '', p.year, p.lastRestocked ? new Date(p.lastRestocked).toLocaleDateString() : ''].join(','),
    );
    const blob = new Blob([header + '\n' + rows.join('\n')], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `catalog-export-${Date.now()}.csv`;
    a.click();
  };

  if (loading) {
    return (
      <Card><CardContent className="py-16 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground mx-auto mb-3" />
        <p className="text-muted-foreground">Loading catalog...</p>
      </CardContent></Card>
    );
  }

  if (error) {
    return <Card><CardContent className="py-8 text-center text-destructive">{error}</CardContent></Card>;
  }

  return (
    <div className="space-y-4">
      {/* Filter bar */}
      <Card>
        <CardContent className="py-3 flex flex-wrap items-end gap-4">
          <FilterSelect label="Vendor" value={vendorFilter} onChange={setVendorFilter} options={filters?.vendors || []} />
          <FilterSelect label="Year" value={yearFilter} onChange={setYearFilter} options={(filters?.years || []).map(String)} />
          <FilterSelect label="Category" value={categoryFilter} onChange={setCategoryFilter} options={filters?.categories || []} />
          <FilterSelect label="Status" value={statusFilter} onChange={setStatusFilter} options={filters?.statuses || []} />
          <div className="flex items-end gap-2 ml-auto">
            <Badge variant="secondary" className="h-8 px-3">{filtered.length} products</Badge>
            <Button size="sm" onClick={downloadCSV} disabled={!filtered.length}>
              <Download className="h-4 w-4 mr-2" />Download CSV
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Catalog table */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
            <Table>
              <TableHeader className="sticky top-0 bg-background z-10">
                <TableRow>
                  <TableHead><SortHeader field="name">Name</SortHeader></TableHead>
                  <TableHead>SKU</TableHead>
                  <TableHead>Size</TableHead>
                  <TableHead><SortHeader field="vendor">Vendor</SortHeader></TableHead>
                  <TableHead><SortHeader field="category">Category</SortHeader></TableHead>
                  <TableHead className="text-right"><SortHeader field="retailPrice">Retail</SortHeader></TableHead>
                  <TableHead className="text-right"><SortHeader field="wholesalePrice">Wholesale</SortHeader></TableHead>
                  <TableHead className="text-right">Cost</TableHead>
                  <TableHead className="text-right"><SortHeader field="stockQty">Stock</SortHeader></TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={10} className="text-center py-12 text-muted-foreground">
                      <Package className="h-10 w-10 mx-auto mb-2 opacity-40" />
                      No products match current filters
                    </TableCell>
                  </TableRow>
                ) : (
                  filtered.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="font-medium max-w-[220px] truncate">{p.name}</TableCell>
                      <TableCell className="font-mono text-xs">{p.sku}</TableCell>
                      <TableCell className="text-sm">{p.sizeLabel || '–'}</TableCell>
                      <TableCell className="text-sm">{p.vendor}</TableCell>
                      <TableCell className="text-sm">{p.category}</TableCell>
                      <TableCell className="text-right font-mono text-sm">${p.retailPrice.toFixed(2)}</TableCell>
                      <TableCell className="text-right font-mono text-sm">{p.wholesalePrice != null ? `$${p.wholesalePrice.toFixed(2)}` : '–'}</TableCell>
                      <TableCell className="text-right font-mono text-sm">{p.cost != null ? `$${p.cost.toFixed(2)}` : '–'}</TableCell>
                      <TableCell className="text-right">{p.stockQty}</TableCell>
                      <TableCell><StatusBadge status={p.status} /></TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function FilterSelect({ label, value, onChange, options }: {
  label: string; value: string; onChange: (v: string) => void; options: string[];
}) {
  return (
    <div>
      <label className="text-xs font-medium text-muted-foreground">{label}</label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="w-[160px] mt-1 h-8 text-sm">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All {label}s</SelectItem>
          {options.map((opt) => (
            <SelectItem key={opt} value={opt}>{opt}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const variant = status === 'PUBLISHED' ? 'default' : status === 'DRAFT' ? 'secondary' : 'outline';
  return <Badge variant={variant} className="text-xs">{status}</Badge>;
}
