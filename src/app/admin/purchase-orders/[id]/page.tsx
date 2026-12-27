'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ArrowLeft, Package, AlertTriangle, Loader2, Calendar, DollarSign, User, FileText } from 'lucide-react';
import Link from 'next/link';

interface PurchaseOrder {
  id: string;
  poNumber: string;
  status: string;
  orderDate: string;
  expectedDate: string | null;
  receivedDate: string | null;
  subtotal: number;
  total: number;
  paymentTerms: number | null;
  notes: string | null;
  supplier: {
    name: string;
    businessName: string | null;
    email: string | null;
    phone: string | null;
    contactPerson: string | null;
  };
  items: Array<{
    id: string;
    quantity: number;
    quantityReceived: number;
    unitCost: number;
    totalCost: number;
    product: {
      id: string;
      name: string;
      sku: string;
    };
  }>;
}

export default function PurchaseOrderDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [loading, setLoading] = useState(true);
  const [po, setPo] = useState<PurchaseOrder | null>(null);
  const [error, setError] = useState<string | null>(null);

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
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load purchase order');
    } finally {
      setLoading(false);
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

  if (error || !po) {
    return (
      <AppLayout>
        <div className="container mx-auto px-4 py-8">
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>{error || 'Purchase order not found'}</AlertDescription>
          </Alert>
        </div>
      </AppLayout>
    );
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'DRAFT': return 'secondary';
      case 'PENDING': return 'default';
      case 'ORDERED': return 'default';
      case 'PARTIAL': return 'secondary';
      case 'RECEIVED': return 'default';
      case 'CANCELLED': return 'destructive';
      default: return 'secondary';
    }
  };

  const totalItems = po.items.reduce((sum, item) => sum + item.quantity, 0);
  const receivedItems = po.items.reduce((sum, item) => sum + item.quantityReceived, 0);

  return (
    <AppLayout>
      <div className="container mx-auto px-4 py-8 max-w-5xl">
        <Link href="/admin/purchase-orders">
          <Button variant="ghost" size="sm" className="mb-4">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Purchase Orders
          </Button>
        </Link>

        {/* Header */}
        <div className="flex items-start justify-between mb-8">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <h1 className="text-3xl font-bold">{po.poNumber}</h1>
              <Badge variant={getStatusColor(po.status)} className="text-lg">
                {po.status}
              </Badge>
            </div>
            <p className="text-muted-foreground">
              Created {new Date(po.orderDate).toLocaleDateString()}
            </p>
          </div>
          
          {(po.status === 'ORDERED' || po.status === 'PARTIAL') && (
            <Link href={`/admin/purchase-orders/${po.id}/receive`}>
              <Button size="lg">
                <Package className="h-5 w-5 mr-2" />
                Receive Items
              </Button>
            </Link>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-6">
            {/* Items */}
            <Card>
              <CardHeader>
                <CardTitle>Items ({po.items.length})</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {po.items.map(item => (
                    <div key={item.id} className="border rounded-lg p-4">
                      <div className="flex justify-between mb-2">
                        <div>
                          <p className="font-medium">{item.product.name}</p>
                          <p className="text-sm text-muted-foreground">SKU: {item.product.sku}</p>
                        </div>
                        <p className="text-lg font-semibold">${Number(item.totalCost).toFixed(2)}</p>
                      </div>
                      
                      <div className="grid grid-cols-3 gap-4 text-sm">
                        <div>
                          <p className="text-muted-foreground">Ordered</p>
                          <p className="font-medium">{item.quantity}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Received</p>
                          <p className="font-medium text-green-600">{item.quantityReceived}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Unit Cost</p>
                          <p className="font-medium">${Number(item.unitCost).toFixed(2)}</p>
                        </div>
                      </div>

                      {item.quantity > item.quantityReceived && (
                        <div className="mt-2 text-sm text-amber-600">
                          {item.quantity - item.quantityReceived} items pending
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Notes */}
            {po.notes && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <FileText className="h-5 w-5" />
                    Notes
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm">{po.notes}</p>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Summary */}
            <Card>
              <CardHeader>
                <CardTitle>Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span>${Number(po.subtotal).toFixed(2)}</span>
                </div>
                <div className="border-t pt-3 flex justify-between font-bold text-lg">
                  <span>Total</span>
                  <span>${Number(po.total).toFixed(2)}</span>
                </div>
                <div className="border-t pt-3 space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Items</span>
                    <span>{receivedItems} / {totalItems} received</span>
                  </div>
                  {po.paymentTerms && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Payment Terms</span>
                      <span>{po.paymentTerms} days</span>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Supplier */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <User className="h-5 w-5" />
                  Supplier
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <p className="font-medium">{po.supplier.businessName || po.supplier.name}</p>
                {po.supplier.contactPerson && (
                  <p className="text-muted-foreground">{po.supplier.contactPerson}</p>
                )}
                {po.supplier.email && (
                  <p className="text-muted-foreground">{po.supplier.email}</p>
                )}
                {po.supplier.phone && (
                  <p className="text-muted-foreground">{po.supplier.phone}</p>
                )}
              </CardContent>
            </Card>

            {/* Dates */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="h-5 w-5" />
                  Dates
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div>
                  <p className="text-muted-foreground">Ordered</p>
                  <p className="font-medium">{new Date(po.orderDate).toLocaleDateString()}</p>
                </div>
                {po.expectedDate && (
                  <div>
                    <p className="text-muted-foreground">Expected</p>
                    <p className="font-medium">{new Date(po.expectedDate).toLocaleDateString()}</p>
                  </div>
                )}
                {po.receivedDate && (
                  <div>
                    <p className="text-muted-foreground">Received</p>
                    <p className="font-medium text-green-600">{new Date(po.receivedDate).toLocaleDateString()}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}

