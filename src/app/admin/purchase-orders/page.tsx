'use client';

import React, { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { 
  ClipboardList, Plus, AlertTriangle, Package, Calendar, DollarSign, 
  Check, X, Eye, Loader2
} from 'lucide-react';
import Link from 'next/link';

/**
 * Purchase Orders Management Page
 * 
 * View and manage purchase orders
 * Features: PO list, create new PO, track status
 */

interface PurchaseOrder {
  id: string;
  poNumber: string;
  status: string;
  orderDate: string;
  expectedDate: string | null;
  total: number;
  supplier: {
    id: string;
    name: string;
    businessName: string | null;
  };
  items: Array<{
    id: string;
    quantity: number;
    quantityReceived: number;
    product: {
      name: string;
    };
  }>;
}

export default function PurchaseOrdersPage() {
  const { data: session } = useSession();
  const [loading, setLoading] = useState(true);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Check if user has PO management permissions
  const hasPOAccess = session?.user?.role && 
    ['ORDERING_MANAGER', 'INVENTORY_MANAGER', 'MANAGER', 'ADMIN'].includes(session.user.role as string);

  useEffect(() => {
    if (hasPOAccess) {
      fetchPurchaseOrders();
    }
  }, [hasPOAccess]);

  const fetchPurchaseOrders = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/admin/purchase-orders');
      if (!response.ok) throw new Error('Failed to fetch purchase orders');
      
      const data = await response.json();
      setPurchaseOrders(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load purchase orders');
    } finally {
      setLoading(false);
    }
  };

  if (!hasPOAccess) {
    return (
      <AppLayout>
        <div className="container mx-auto px-4 py-8">
          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              You do not have permission to access purchase orders.
            </AlertDescription>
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

  const stats = {
    total: purchaseOrders.length,
    pending: purchaseOrders.filter(po => po.status === 'PENDING' || po.status === 'ORDERED').length,
    inTransit: purchaseOrders.filter(po => po.status === 'ORDERED').length,
    received: purchaseOrders.filter(po => po.status === 'RECEIVED').length,
  };

  return (
    <AppLayout>
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-3xl font-bold flex items-center gap-2">
                <ClipboardList className="h-8 w-8" />
                Purchase Orders
              </h1>
              <p className="text-muted-foreground mt-2">
                Manage purchase orders and supplier deliveries
              </p>
            </div>
            <Link href="/admin/purchase-orders/create">
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                New Purchase Order
              </Button>
            </Link>
          </div>
        </div>

        {error && (
          <Alert variant="destructive" className="mb-6">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Total POs
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{stats.total}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Pending
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-yellow-600">{stats.pending}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                In Transit
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-blue-600">{stats.inTransit}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Received
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-green-600">{stats.received}</div>
            </CardContent>
          </Card>
        </div>

        {/* PO List */}
        {loading ? (
          <Card>
            <CardContent className="py-12 text-center">
              <Loader2 className="h-12 w-12 animate-spin text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">Loading purchase orders...</p>
            </CardContent>
          </Card>
        ) : purchaseOrders.length === 0 ? (
          <Card>
            <CardHeader>
              <CardTitle>Recent Purchase Orders</CardTitle>
              <CardDescription>
                View and manage your purchase orders
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="py-12 text-center">
                <ClipboardList className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-2">No purchase orders yet</h3>
                <p className="text-muted-foreground mb-4">
                  Create your first purchase order to get started
                </p>
                <Link href="/admin/purchase-orders/create">
                  <Button>
                    <Plus className="h-4 w-4 mr-2" />
                    Create Purchase Order
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>Recent Purchase Orders</CardTitle>
              <CardDescription>
                View and manage your purchase orders
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {purchaseOrders.map((po) => {
                  const totalItems = po.items.reduce((sum, item) => sum + item.quantity, 0);
                  const receivedItems = po.items.reduce((sum, item) => sum + item.quantityReceived, 0);
                  
                  return (
                    <div key={po.id} className="border rounded-lg p-4 hover:shadow-md transition-shadow">
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <h3 className="font-semibold text-lg">{po.poNumber}</h3>
                            <Badge variant={getStatusColor(po.status)}>
                              {po.status}
                            </Badge>
                          </div>
                          <p className="text-sm text-muted-foreground mb-1">
                            <strong>Supplier:</strong> {po.supplier.businessName || po.supplier.name}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            <strong>Ordered:</strong> {new Date(po.orderDate).toLocaleDateString()}
                            {po.expectedDate && (
                              <> • <strong>Expected:</strong> {new Date(po.expectedDate).toLocaleDateString()}</>
                            )}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-2xl font-bold">${Number(po.total).toFixed(2)}</p>
                          <p className="text-sm text-muted-foreground mt-1">
                            {receivedItems}/{totalItems} items received
                          </p>
                        </div>
                      </div>
                      
                      <div className="flex gap-2 pt-3 border-t">
                        <Link href={`/admin/purchase-orders/${po.id}`} className="flex-1">
                          <Button variant="outline" size="sm" className="w-full">
                            <Eye className="h-4 w-4 mr-2" />
                            View Details
                          </Button>
                        </Link>
                        {(po.status === 'ORDERED' || po.status === 'PARTIAL') && (
                          <Link href={`/admin/purchase-orders/${po.id}/receive`} className="flex-1">
                            <Button size="sm" className="w-full">
                              <Package className="h-4 w-4 mr-2" />
                              Receive Items
                            </Button>
                          </Link>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </AppLayout>
  );
}
