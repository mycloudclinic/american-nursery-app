'use client';

import React, { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  Truck, MapPin, Navigation, CheckCircle, AlertTriangle,
  Phone, Clock, Package, Camera
} from 'lucide-react';

interface Delivery {
  id: string;
  status: string;
  scheduledDate: string | null;
  deliveryInstructions: string | null;
  recipientName: string | null;
  recipientPhone: string | null;
  order: {
    orderNumber: string;
    user: {
      name: string;
      phone: string | null;
    };
    shippingAddress: any;
    items: Array<{
      productName: string;
      quantity: number;
    }>;
  };
}

export default function DriverRoutePage() {
  const { data: session } = useSession();
  const router = useRouter();
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [loading, setLoading] = useState(true);
  const [locationEnabled, setLocationEnabled] = useState(false);
  const [currentLocation, setCurrentLocation] = useState<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    // Check if user is a driver
    if (session?.user && (session.user as any).role !== 'DELIVERY_DRIVER') {
      router.push('/');
      return;
    }

    fetchMyDeliveries();
    startLocationTracking();
  }, [session]);

  const fetchMyDeliveries = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/delivery/routes');
      if (response.ok) {
        const data = await response.json();
        // Filter to only this driver's deliveries
        const myDeliveries = (data.routes || []).filter(
          (d: Delivery) => d.status === 'SCHEDULED' || d.status === 'IN_TRANSIT'
        );
        setDeliveries(myDeliveries);
      }
    } catch (error) {
      console.error('Error fetching deliveries:', error);
    } finally {
      setLoading(false);
    }
  };

  const startLocationTracking = () => {
    if ('geolocation' in navigator) {
      setLocationEnabled(true);
      
      // Get initial location
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setCurrentLocation({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          });
        },
        (error) => console.error('Location error:', error)
      );

      // Watch position every 30 seconds
      const watchId = navigator.geolocation.watchPosition(
        (position) => {
          const location = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          };
          setCurrentLocation(location);
          
          // Update server with current location for each active delivery
          deliveries.forEach(delivery => {
            if (delivery.status === 'IN_TRANSIT') {
              updateLocationOnServer(delivery.id, location.lat, location.lng);
            }
          });
        },
        (error) => console.error('Location error:', error),
        { enableHighAccuracy: true, maximumAge: 30000 }
      );

      return () => navigator.geolocation.clearWatch(watchId);
    }
  };

  const updateLocationOnServer = async (deliveryId: string, latitude: number, longitude: number) => {
    try {
      await fetch('/api/delivery/driver-location', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deliveryId, latitude, longitude }),
      });
    } catch (error) {
      console.error('Error updating location:', error);
    }
  };

  const updateDeliveryStatus = async (deliveryId: string, status: string) => {
    try {
      const response = await fetch(`/api/delivery/stops/${deliveryId}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });

      if (response.ok) {
        fetchMyDeliveries();
      }
    } catch (error) {
      console.error('Error updating status:', error);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'SCHEDULED': return 'secondary';
      case 'IN_TRANSIT': return 'default';
      case 'DELIVERED': return 'default';
      default: return 'secondary';
    }
  };

  return (
    <AppLayout>
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <div className="mb-6">
          <h1 className="text-2xl font-bold flex items-center gap-2 mb-2">
            <Truck className="h-6 w-6" />
            My Deliveries
          </h1>
          {locationEnabled && currentLocation && (
            <Alert className="mt-4 border-green-200 bg-green-50">
              <Navigation className="h-4 w-4 text-green-600" />
              <AlertDescription className="text-green-800">
                Location tracking enabled - Your location is being shared with dispatch
              </AlertDescription>
            </Alert>
          )}
        </div>

        {loading ? (
          <Card>
            <CardContent className="py-12 text-center">
              <Package className="h-12 w-12 text-muted-foreground mx-auto mb-4 animate-pulse" />
              <p className="text-muted-foreground">Loading your deliveries...</p>
            </CardContent>
          </Card>
        ) : deliveries.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <Package className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">No deliveries scheduled</h3>
              <p className="text-muted-foreground">
                Check back later for your delivery assignments
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {deliveries.map(delivery => (
              <Card key={delivery.id}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg">{delivery.order.orderNumber}</CardTitle>
                    <Badge variant={getStatusColor(delivery.status)}>
                      {delivery.status}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Customer Info */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <p className="font-medium">{delivery.order.user.name}</p>
                        {delivery.order.user.phone && (
                          <a href={`tel:${delivery.order.user.phone}`} className="text-sm text-blue-600">
                            <Phone className="h-3 w-3 inline mr-1" />
                            {delivery.order.user.phone}
                          </a>
                        )}
                      </div>
                    </div>
                    
                    {delivery.scheduledDate && (
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Clock className="h-4 w-4" />
                        <span>Scheduled: {new Date(delivery.scheduledDate).toLocaleString()}</span>
                      </div>
                    )}
                  </div>

                  {/* Items Summary */}
                  <div className="bg-gray-50 rounded-lg p-3">
                    <p className="text-sm font-medium mb-2">Items ({delivery.order.items.length})</p>
                    <div className="space-y-1">
                      {delivery.order.items.slice(0, 3).map((item, idx) => (
                        <p key={idx} className="text-xs text-muted-foreground">
                          {item.quantity}× {item.productName}
                        </p>
                      ))}
                      {delivery.order.items.length > 3 && (
                        <p className="text-xs text-muted-foreground">
                          +{delivery.order.items.length - 3} more items
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Delivery Instructions */}
                  {delivery.deliveryInstructions && (
                    <Alert>
                      <AlertDescription>
                        <strong>Instructions:</strong> {delivery.deliveryInstructions}
                      </AlertDescription>
                    </Alert>
                  )}

                  {/* Actions */}
                  <div className="flex gap-2 pt-4 border-t">
                    {delivery.status === 'SCHEDULED' && (
                      <Button 
                        className="flex-1"
                        onClick={() => updateDeliveryStatus(delivery.id, 'IN_TRANSIT')}
                      >
                        <Navigation className="h-4 w-4 mr-2" />
                        Start Delivery
                      </Button>
                    )}
                    
                    {delivery.status === 'IN_TRANSIT' && (
                      <>
                        <Button 
                          variant="outline"
                          className="flex-1"
                          onClick={() => {
                            // Open maps app
                            if (delivery.order.shippingAddress) {
                              window.open(`https://maps.google.com/?q=${encodeURIComponent(
                                `${delivery.order.shippingAddress.line1}, ${delivery.order.shippingAddress.city}`
                              )}`);
                            }
                          }}
                        >
                          <MapPin className="h-4 w-4 mr-2" />
                          Navigate
                        </Button>
                        <Button 
                          className="flex-1"
                          onClick={() => updateDeliveryStatus(delivery.id, 'DELIVERED')}
                        >
                          <CheckCircle className="h-4 w-4 mr-2" />
                          Mark Delivered
                        </Button>
                      </>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}

