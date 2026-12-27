'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ArrowLeft, Package, AlertTriangle, Loader2, Check } from 'lucide-react';
import Link from 'next/link';

interface POItem {
  id: string;
  quantity: number;
  quantityReceived: number;
  quantityDamaged: number;
  unitCost: number;
  product: {
    name: string;
    sku: string;
  };
}

interface PurchaseOrder {
  id: string;
  poNumber: string;
  status: string;
  supplier: {
    name: string;
    businessName: string | null;
  };
  items: POItem[];
}

interface ReceiveItem {
  itemId: string;
  quantityReceived: number;
  quantityDamaged: number;
  condition: string;
  qualityNotes: string;
}

export default function ReceiveItemsPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [po, setPo] = useState<PurchaseOrder | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [receiveItems, setReceiveItems] = useState<ReceiveItem[]>([]);

  useEffect(() => {
    fetchPO();
  }, [id]);

  const fetchPO = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/admin/purchase-orders/${id}`);
      
      if (!response.ok) throw new Error('Failed to fetch purchase order');
      
      const data = await response.json();
      setPo(data);
      
      // Initialize receive items with pending quantities
      setReceiveItems(data.items.map((item: POItem) => ({
        itemId: item.id,
        quantityReceived: item.quantity - item.quantityReceived,
        quantityDamaged: 0,
        condition: 'EXCELLENT',
        qualityNotes: '',
      })));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load purchase order');
    } finally {
      setLoading(false);
    }
  };

  const updateReceiveItem = (itemId: string, field: keyof ReceiveItem, value: any) => {
    setReceiveItems(items => items.map(item =>
      item.itemId === itemId ? { ...item, [field]: value } : item
    ));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Filter out items with no quantity received
    const itemsToReceive = receiveItems.filter(item => item.quantityReceived > 0);
    
    if (itemsToReceive.length === 0) {
      setError('Please enter quantities to receive');
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const response = await fetch(`/api/admin/purchase-orders/${id}/receive`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: itemsToReceive }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to receive items');
      }

      router.push(`/admin/purchase-orders/${id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to receive items');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="container mx-auto px-4 py-8">
          <Loader2 className="h-12 w-12 animate-spin mx-auto" />
        </div>
      </AppLayout>
    );
  }

  if (error && !po) {
    return (
      <AppLayout>
        <div className="container mx-auto px-4 py-8">
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        </div>
      </AppLayout>
    );
  }

  if (!po) return null;

  return (
    <AppLayout>
      <div className="container mx-auto px-4 py-8 max-w-5xl">
        <Link href={`/admin/purchase-orders/${id}`}>
          <Button variant="ghost" size="sm" className="mb-4">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to PO Details
          </Button>
        </Link>

        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-3xl font-bold">Receive Items</h1>
            <Badge>{po.poNumber}</Badge>
          </div>
          <p className="text-muted-foreground">
            {po.supplier.businessName || po.supplier.name}
          </p>
        </div>

        {error && (
          <Alert variant="destructive" className="mb-6">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <form onSubmit={handleSubmit}>
          <Card>
            <CardHeader>
              <CardTitle>Items to Receive</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                {po.items.map((poItem, index) => {
                  const receiveItem = receiveItems[index];
                  const pendingQty = poItem.quantity - poItem.quantityReceived;
                  
                  return (
                    <div key={poItem.id} className="border rounded-lg p-4 space-y-4">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-medium">{poItem.product.name}</p>
                          <p className="text-sm text-muted-foreground">SKU: {poItem.product.sku}</p>
                          <p className="text-sm text-muted-foreground mt-1">
                            Ordered: {poItem.quantity} | Received: {poItem.quantityReceived} | Pending: {pendingQty}
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                          <Label>Quantity Received</Label>
                          <Input
                            type="number"
                            min="0"
                            max={pendingQty}
                            value={receiveItem?.quantityReceived || 0}
                            onChange={(e) => updateReceiveItem(
                              poItem.id,
                              'quantityReceived',
                              parseInt(e.target.value) || 0
                            )}
                          />
                        </div>
                        <div>
                          <Label>Quantity Damaged</Label>
                          <Input
                            type="number"
                            min="0"
                            value={receiveItem?.quantityDamaged || 0}
                            onChange={(e) => updateReceiveItem(
                              poItem.id,
                              'quantityDamaged',
                              parseInt(e.target.value) || 0
                            )}
                          />
                        </div>
                        <div>
                          <Label>Condition</Label>
                          <Select
                            value={receiveItem?.condition || 'EXCELLENT'}
                            onValueChange={(value) => updateReceiveItem(poItem.id, 'condition', value)}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="EXCELLENT">Excellent</SelectItem>
                              <SelectItem value="GOOD">Good</SelectItem>
                              <SelectItem value="FAIR">Fair</SelectItem>
                              <SelectItem value="DAMAGED">Damaged</SelectItem>
                              <SelectItem value="EXPIRED">Expired</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      <div>
                        <Label>Quality Notes</Label>
                        <Textarea
                          value={receiveItem?.qualityNotes || ''}
                          onChange={(e) => updateReceiveItem(poItem.id, 'qualityNotes', e.target.value)}
                          placeholder="Optional notes about condition, packaging, etc."
                          rows={2}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex gap-4 mt-6 pt-6 border-t">
                <Link href={`/admin/purchase-orders/${id}`} className="flex-1">
                  <Button type="button" variant="outline" className="w-full">
                    Cancel
                  </Button>
                </Link>
                <Button type="submit" disabled={saving} className="flex-1">
                  {saving ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Receiving...
                    </>
                  ) : (
                    <>
                      <Check className="h-4 w-4 mr-2" />
                      Receive Items
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </form>
      </div>
    </AppLayout>
  );
}

