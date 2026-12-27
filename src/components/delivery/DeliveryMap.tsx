'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Truck, MapPin, Navigation, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { GoogleMap, LoadScript, Marker, InfoWindow } from '@react-google-maps/api';

interface DriverLocation {
  deliveryId: string;
  driverId: string;
  driverName: string;
  orderNumber: string;
  customerName: string;
  status: string;
  scheduledDate: string | null;
  location: {
    latitude: number;
    longitude: number;
    timestamp: string;
  };
}

/**
 * Delivery Map Component
 * 
 * Displays real-time driver locations on Google Maps
 * Features: Driver markers, route visualization, auto-refresh
 */

// Map container styles
const mapContainerStyle = {
  width: '100%',
  height: '500px',
  borderRadius: '0.5rem',
};

// Default center (you can adjust this to your garden center location)
const defaultCenter = {
  lat: 40.7128, // New York City as default - adjust to your location
  lng: -74.0060,
};

// Map options for styling
const mapOptions = {
  zoomControl: true,
  streetViewControl: false,
  mapTypeControl: true,
  fullscreenControl: true,
  styles: [
    {
      featureType: 'poi',
      elementType: 'labels',
      stylers: [{ visibility: 'off' }],
    },
  ],
};

export function DeliveryMap() {
  const [locations, setLocations] = useState<DriverLocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDriver, setSelectedDriver] = useState<string | null>(null);
  const [mapCenter, setMapCenter] = useState(defaultCenter);
  const [isMapLoaded, setIsMapLoaded] = useState(false);

  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  
  // Debug: Log if API key is available (remove in production)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      console.log('=== GOOGLE MAPS DEBUG ===');
      console.log('API Key available:', !!apiKey);
      console.log('API Key length:', apiKey?.length || 0);
      console.log('API Key first 10 chars:', apiKey?.substring(0, 10) || 'undefined');
      console.log('Full API Key:', apiKey); // TEMPORARY - REMOVE IN PRODUCTION
      if (!apiKey) {
        console.error('❌ NEXT_PUBLIC_GOOGLE_MAPS_API_KEY is not set!');
      } else {
        console.log('✅ API Key is set');
      }
      console.log('========================');
    }
  }, [apiKey]);

  useEffect(() => {
    fetchLocations();
    
    // Auto-refresh every 30 seconds
    const interval = setInterval(fetchLocations, 30000);
    return () => clearInterval(interval);
  }, []);

  // Update map center when locations change
  useEffect(() => {
    if (locations.length > 0 && locations[0].location) {
      const firstLocation = locations[0].location;
      setMapCenter({
        lat: firstLocation.latitude,
        lng: firstLocation.longitude,
      });
    }
  }, [locations]);

  const fetchLocations = async () => {
    try {
      const response = await fetch('/api/delivery/driver-location');
      if (response.ok) {
        const data = await response.json();
        setLocations(data.locations || []);
      }
    } catch (error) {
      console.error('Error fetching driver locations:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'SCHEDULED': return '#3b82f6'; // blue
      case 'IN_TRANSIT': return '#10b981'; // green
      case 'DELIVERED': return '#9ca3af'; // gray
      default: return '#6b7280'; // gray
    }
  };

  const getMarkerIcon = (status: string): google.maps.Symbol | undefined => {
    if (!isMapLoaded || typeof window === 'undefined' || !window.google) {
      return undefined;
    }
    
    const color = getStatusColor(status);
    // Create a custom circular marker icon
    return {
      path: window.google.maps.SymbolPath.CIRCLE,
      scale: 10,
      fillColor: color,
      fillOpacity: 1,
      strokeColor: '#ffffff',
      strokeWeight: 2,
    };
  };

  const onMapLoad = useCallback((map: google.maps.Map) => {
    setIsMapLoaded(true);
  }, []);

  // If no API key, show a message
  if (!apiKey || apiKey.trim() === '') {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapPin className="h-5 w-5" />
            Delivery Map
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="bg-yellow-50 border border-yellow-200 p-4 rounded-lg space-y-2">
            <p className="text-sm text-yellow-900 font-semibold">
              Google Maps API Key Required
            </p>
            <p className="text-sm text-yellow-900">
              Please add <code className="bg-yellow-100 px-1 rounded">NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> to your <code className="bg-yellow-100 px-1 rounded">.env.local</code> file.
            </p>
            <div className="text-xs text-yellow-800 mt-2 space-y-1">
              <p><strong>Steps to fix:</strong></p>
              <ol className="list-decimal list-inside space-y-1 ml-2">
                <li>Open your <code className="bg-yellow-100 px-1 rounded">.env.local</code> file</li>
                <li>Add: <code className="bg-yellow-100 px-1 rounded">NEXT_PUBLIC_GOOGLE_MAPS_API_KEY="your-api-key-here"</code></li>
                <li>Save the file and restart the dev server</li>
                <li>Make sure the API key is complete (starts with AIzaSy...)</li>
              </ol>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
      {/* Map Area */}
      <Card className="lg:col-span-3">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <MapPin className="h-5 w-5" />
              Delivery Map
            </CardTitle>
            <Button variant="outline" size="sm" onClick={fetchLocations} disabled={loading}>
              <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <LoadScript 
            googleMapsApiKey={apiKey}
            onLoad={() => console.log('✅ Google Maps script loaded successfully')}
            onError={(error) => console.error('❌ Google Maps script failed to load:', error)}
          >
            <GoogleMap
              mapContainerStyle={mapContainerStyle}
              center={mapCenter}
              zoom={locations.length > 0 ? 12 : 10}
              options={mapOptions}
              onLoad={onMapLoad}
            >
              {locations.map((loc) => {
                if (!loc.location) return null;
                
                return (
                  <Marker
                    key={loc.deliveryId}
                    position={{
                      lat: loc.location.latitude,
                      lng: loc.location.longitude,
                    }}
                    icon={getMarkerIcon(loc.status)}
                    onClick={() => setSelectedDriver(selectedDriver === loc.deliveryId ? null : loc.deliveryId)}
                  >
                    {selectedDriver === loc.deliveryId && (
                      <InfoWindow
                        onCloseClick={() => setSelectedDriver(null)}
                      >
                        <div className="p-2">
                          <h3 className="font-semibold text-sm mb-1">{loc.driverName}</h3>
                          <p className="text-xs text-muted-foreground mb-2">{loc.orderNumber}</p>
                          <p className="text-xs"><strong>Customer:</strong> {loc.customerName}</p>
                          <p className="text-xs"><strong>Status:</strong> {loc.status}</p>
                          {loc.scheduledDate && (
                            <p className="text-xs"><strong>Scheduled:</strong> {new Date(loc.scheduledDate).toLocaleDateString()}</p>
                          )}
                          {loc.location && (
                            <p className="text-xs mt-1 text-muted-foreground">
                              Updated {new Date(loc.location.timestamp).toLocaleTimeString()}
                            </p>
                          )}
                        </div>
                      </InfoWindow>
                    )}
                  </Marker>
                );
              })}
            </GoogleMap>
          </LoadScript>

          {/* Legend */}
          <div className="mt-4 flex items-center gap-6 text-sm">
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded-full bg-blue-500" />
              <span>Scheduled</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded-full bg-green-500" />
              <span>In Transit</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded-full bg-gray-400" />
              <span>Delivered</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Driver List Sidebar */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Truck className="h-5 w-5" />
            Active Drivers
          </CardTitle>
        </CardHeader>
        <CardContent>
          {locations.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              No active deliveries
            </p>
          ) : (
            <div className="space-y-3">
              {locations.map(loc => (
                <div
                  key={loc.deliveryId}
                  className={`
                    p-3 border rounded-lg cursor-pointer transition-colors
                    ${selectedDriver === loc.deliveryId ? 'border-blue-500 bg-blue-50' : 'hover:bg-accent'}
                  `}
                  onClick={() => setSelectedDriver(selectedDriver === loc.deliveryId ? null : loc.deliveryId)}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1">
                      <p className="font-semibold text-sm">{loc.driverName}</p>
                      <p className="text-xs text-muted-foreground">{loc.orderNumber}</p>
                    </div>
                    <Badge 
                      variant="outline" 
                      className="text-xs border-0"
                      style={{ 
                        backgroundColor: getStatusColor(loc.status),
                        color: 'white'
                      }}
                    >
                      {loc.status}
                    </Badge>
                  </div>
                  
                  <div className="text-xs text-muted-foreground">
                    <p><strong>Customer:</strong> {loc.customerName}</p>
                    {loc.scheduledDate && (
                      <p><strong>Scheduled:</strong> {new Date(loc.scheduledDate).toLocaleDateString()}</p>
                    )}
                    {loc.location && (
                      <p className="mt-1 text-xs flex items-center gap-1">
                        <Navigation className="h-3 w-3" />
                        Updated {new Date(loc.location.timestamp).toLocaleTimeString()}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
