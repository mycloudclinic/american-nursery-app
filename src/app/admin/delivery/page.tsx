'use client';

import React, { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Truck, Plus, AlertTriangle, MapPin, Calendar, Loader2, Eye } from 'lucide-react';
import Link from 'next/link';
import { DeliveryMap } from '@/components/delivery/DeliveryMap';

/**
 * Delivery Routes Management Page
 * 
 * View and manage delivery routes and schedules
 * Features: Route list, create new route, track deliveries
 */

interface Delivery {
  id: string;
  status: string;
  scheduledDate: string | null;
  deliveredAt: string | null;
  order: {
    orderNumber: string;
    user: {
      name: string;
    };
    shippingAddress: any;
  };
  driver: {
    name: string;
  } | null;
}

export default function DeliveryPage() {
  const { data: session } = useSession();
  const [loading, setLoading] = useState(true);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Check if user has delivery management permissions
  const hasDeliveryAccess = session?.user?.role && 
    ['DELIVERY_DRIVER', 'MANAGER', 'ADMIN', 'ORDER_FULFILLMENT'].includes(session.user.role as string);

  useEffect(() => {
    if (hasDeliveryAccess) {
      fetchDeliveries();
    }
  }, [hasDeliveryAccess]);

  const fetchDeliveries = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/delivery/routes');
      if (!response.ok) throw new Error('Failed to fetch deliveries');
      
      const data = await response.json();
      setDeliveries(data.routes || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load deliveries');
    } finally {
      setLoading(false);
    }
  };

  if (!hasDeliveryAccess) {
    return (
      <AppLayout>
        <div className="container mx-auto px-4 py-8">
          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              You do not have permission to access delivery management.
            </AlertDescription>
          </Alert>
        </div>
      </AppLayout>
    );
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'PENDING': return 'secondary';
      case 'SCHEDULED': return 'default';
      case 'IN_TRANSIT': return 'default';
      case 'DELIVERED': return 'default';
      case 'FAILED': return 'destructive';
      default: return 'secondary';
    }
  };

  const stats = {
    active: deliveries.filter(d => d.status === 'SCHEDULED' || d.status === 'IN_TRANSIT').length,
    pending: deliveries.filter(d => d.status === 'PENDING').length,
    inTransit: deliveries.filter(d => d.status === 'IN_TRANSIT').length,
    completedToday: deliveries.filter(d => {
      if (!d.deliveredAt) return false;
      const today = new Date().toDateString();
      return new Date(d.deliveredAt).toDateString() === today;
    }).length,
  };

  return (
    <AppLayout>
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-3xl font-bold flex items-center gap-2">
                <Truck className="h-8 w-8" />
                Delivery Management
              </h1>
              <p className="text-muted-foreground mt-2">
                Manage delivery routes and track shipments
              </p>
            </div>
          </div>
        </div>

        {error && (
          <Alert variant="destructive" className="mb-6">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* Real-Time Tracking Map */}
        <div className="mb-8">
          <DeliveryMap />
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Active Routes
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{stats.active}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Pending Deliveries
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
                Completed Today
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-green-600">{stats.completedToday}</div>
            </CardContent>
          </Card>
        </div>

        {/* Routes List */}
        {loading ? (
          <Card>
            <CardContent className="py-12 text-center">
              <Loader2 className="h-12 w-12 animate-spin text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">Loading deliveries...</p>
            </CardContent>
          </Card>
        ) : deliveries.length === 0 ? (
          <Card>
            <CardHeader>
              <CardTitle>Delivery Routes</CardTitle>
              <CardDescription>
                View and manage your delivery routes
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="py-12 text-center">
                <MapPin className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-2">No delivery routes yet</h3>
                <p className="text-muted-foreground mb-4">
                  Deliveries will appear here when orders are ready for shipment
                </p>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>Delivery Routes ({deliveries.length})</CardTitle>
              <CardDescription>
                View and manage your delivery routes
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {deliveries.map(delivery => (
                  <div key={delivery.id} className="border rounded-lg p-4 hover:shadow-md transition-shadow">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <h3 className="font-semibold">{delivery.order.orderNumber}</h3>
                          <Badge variant={getStatusColor(delivery.status)}>
                            {delivery.status}
                          </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground mb-1">
                          <strong>Customer:</strong> {delivery.order.user.name}
                        </p>
                        {delivery.driver && (
                          <p className="text-sm text-muted-foreground">
                            <strong>Driver:</strong> {delivery.driver.name}
                          </p>
                        )}
                        {delivery.scheduledDate && (
                          <p className="text-sm text-muted-foreground">
                            <strong>Scheduled:</strong> {new Date(delivery.scheduledDate).toLocaleDateString()}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </AppLayout>
  );
}

