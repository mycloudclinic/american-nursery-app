'use client';

import React, { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useParams, useRouter } from 'next/navigation';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Package, Save, ArrowLeft, AlertTriangle, Loader2, ImageIcon } from 'lucide-react';
import Link from 'next/link';

/**
 * Admin Inventory Edit Page
 * 
 * Edit individual inventory items
 * Features: Update quantities, location, condition, and lifecycle data
 */

interface InventoryItem {
  id: string;
  productId: string;
  variantId: string | null;
  quantity: number;
  reservedQuantity: number;
  reorderLevel: number;
  reorderQuantity: number;
  location: string | null;
  zone: string | null;
  supplierId: string | null;
  supplierSku: string | null;
  unitCost: number | null;
  condition: string;
  expirationDate: string | null;
  lotNumber: string | null;
  managerId: string | null;
  isActive: boolean;
  notes: string | null;
  product: {
    id: string;
    name: string;
    slug: string;
    sku: string;
    images: Array<{ url: string; alt: string }>;
  };
  lifecycle: {
    healthStatus: string;
    alertThreshold: number;
    careNotes: string | null;
    needsAttention: boolean;
    markedForSale: boolean;
    lastWatered: string | null;
    lastFertilized: string | null;
    lastTrimmed: string | null;
  } | null;
}

export default function AdminInventoryEditPage() {
  const { data: session } = useSession();
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [inventoryItem, setInventoryItem] = useState<InventoryItem | null>(null);

  // Form state
  const [quantity, setQuantity] = useState(0);
  const [reservedQuantity, setReservedQuantity] = useState(0);
  const [reorderLevel, setReorderLevel] = useState(10);
  const [reorderQuantity, setReorderQuantity] = useState(50);
  const [location, setLocation] = useState('');
  const [zone, setZone] = useState('');
  const [condition, setCondition] = useState('EXCELLENT');
  const [notes, setNotes] = useState('');

  // Lifecycle state
  const [healthStatus, setHealthStatus] = useState('EXCELLENT');
  const [alertThreshold, setAlertThreshold] = useState(7);
  const [careNotes, setCareNotes] = useState('');
  const [needsAttention, setNeedsAttention] = useState(false);
  const [markedForSale, setMarkedForSale] = useState(true);

  useEffect(() => {
    fetchInventoryItem();
  }, [id]);

  const fetchInventoryItem = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/inventory/${id}`);
      
      if (!response.ok) {
        throw new Error('Failed to fetch inventory item');
      }

      const data = await response.json();
      setInventoryItem(data);

      // Set form values
      setQuantity(data.quantity);
      setReservedQuantity(data.reservedQuantity);
      setReorderLevel(data.reorderLevel);
      setReorderQuantity(data.reorderQuantity);
      setLocation(data.location || '');
      setZone(data.zone || '');
      setCondition(data.condition);
      setNotes(data.notes || '');

      // Set lifecycle values
      if (data.lifecycle) {
        setHealthStatus(data.lifecycle.healthStatus);
        setAlertThreshold(data.lifecycle.alertThreshold);
        setCareNotes(data.lifecycle.careNotes || '');
        setNeedsAttention(data.lifecycle.needsAttention);
        setMarkedForSale(data.lifecycle.markedForSale);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load inventory item');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      setError(null);

      const response = await fetch(`/api/inventory/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          quantity,
          reservedQuantity,
          reorderLevel,
          reorderQuantity,
          location: location || null,
          zone: zone || null,
          condition,
          notes: notes || null,
          lifecycle: {
            healthStatus,
            alertThreshold,
            careNotes: careNotes || null,
            needsAttention,
            markedForSale,
          },
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to update inventory item');
      }

      // Redirect back to inventory list
      router.push('/inventory');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save changes');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="container mx-auto px-4 py-8">
          <div className="flex items-center justify-center h-64">
            <div className="text-center">
              <Loader2 className="h-12 w-12 text-muted-foreground mx-auto mb-4 animate-spin" />
              <p className="text-muted-foreground">Loading inventory item...</p>
            </div>
          </div>
        </div>
      </AppLayout>
    );
  }

  if (error && !inventoryItem) {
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

  if (!inventoryItem) {
    return (
      <AppLayout>
        <div className="container mx-auto px-4 py-8">
          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>Inventory item not found</AlertDescription>
          </Alert>
        </div>
      </AppLayout>
    );
  }

  const availableQuantity = Math.max(0, quantity - reservedQuantity);

  return (
    <AppLayout>
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        {/* Header */}
        <div className="mb-8">
          <Link href="/inventory">
            <Button variant="ghost" size="sm" className="mb-4">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Inventory
            </Button>
          </Link>
          
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold flex items-center gap-2">
                <Package className="h-8 w-8" />
                Edit Inventory
              </h1>
              <p className="text-muted-foreground mt-2">
                {inventoryItem.product.name}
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

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Form */}
          <div className="lg:col-span-2 space-y-6">
            {/* Stock Information */}
            <Card>
              <CardHeader>
                <CardTitle>Stock Information</CardTitle>
                <CardDescription>Manage inventory quantities and levels</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="quantity">On Hand Quantity</Label>
                    <Input
                      id="quantity"
                      type="number"
                      min="0"
                      value={quantity}
                      onChange={(e) => setQuantity(parseInt(e.target.value) || 0)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="reservedQuantity">Reserved Quantity</Label>
                    <Input
                      id="reservedQuantity"
                      type="number"
                      min="0"
                      value={reservedQuantity}
                      onChange={(e) => setReservedQuantity(parseInt(e.target.value) || 0)}
                    />
                  </div>
                </div>

                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                  <p className="text-sm text-blue-900">
                    <strong>Available:</strong> {availableQuantity} units
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="reorderLevel">Reorder Level</Label>
                    <Input
                      id="reorderLevel"
                      type="number"
                      min="0"
                      value={reorderLevel}
                      onChange={(e) => setReorderLevel(parseInt(e.target.value) || 0)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="reorderQuantity">Reorder Quantity</Label>
                    <Input
                      id="reorderQuantity"
                      type="number"
                      min="1"
                      value={reorderQuantity}
                      onChange={(e) => setReorderQuantity(parseInt(e.target.value) || 1)}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Location & Condition */}
            <Card>
              <CardHeader>
                <CardTitle>Location & Condition</CardTitle>
                <CardDescription>Physical location and item condition</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="location">Location</Label>
                    <Input
                      id="location"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="e.g., Greenhouse 1"
                    />
                  </div>
                  <div>
                    <Label htmlFor="zone">Zone</Label>
                    <Input
                      id="zone"
                      value={zone}
                      onChange={(e) => setZone(e.target.value)}
                      placeholder="e.g., Zone 7"
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="condition">Condition</Label>
                  <Select value={condition} onValueChange={setCondition}>
                    <SelectTrigger id="condition">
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

                <div>
                  <Label htmlFor="notes">Notes</Label>
                  <Textarea
                    id="notes"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Additional notes..."
                    rows={3}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Plant Lifecycle */}
            <Card>
              <CardHeader>
                <CardTitle>Plant Lifecycle Management</CardTitle>
                <CardDescription>Track plant health and care</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="healthStatus">Health Status</Label>
                  <Select value={healthStatus} onValueChange={setHealthStatus}>
                    <SelectTrigger id="healthStatus">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="EXCELLENT">Excellent</SelectItem>
                      <SelectItem value="GOOD">Good</SelectItem>
                      <SelectItem value="FAIR">Fair</SelectItem>
                      <SelectItem value="POOR">Poor</SelectItem>
                      <SelectItem value="CRITICAL">Critical</SelectItem>
                      <SelectItem value="NEEDS_ATTENTION">Needs Attention</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="alertThreshold">Alert Threshold (days)</Label>
                  <Input
                    id="alertThreshold"
                    type="number"
                    min="1"
                    value={alertThreshold}
                    onChange={(e) => setAlertThreshold(parseInt(e.target.value) || 7)}
                  />
                </div>

                <div>
                  <Label htmlFor="careNotes">Care Notes</Label>
                  <Textarea
                    id="careNotes"
                    value={careNotes}
                    onChange={(e) => setCareNotes(e.target.value)}
                    placeholder="Care instructions and notes..."
                    rows={3}
                  />
                </div>

                <div className="flex items-center gap-6">
                  <div className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      id="needsAttention"
                      checked={needsAttention}
                      onChange={(e) => setNeedsAttention(e.target.checked)}
                      className="rounded"
                    />
                    <Label htmlFor="needsAttention">Needs Attention</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      id="markedForSale"
                      checked={markedForSale}
                      onChange={(e) => setMarkedForSale(e.target.checked)}
                      className="rounded"
                    />
                    <Label htmlFor="markedForSale">Marked for Sale</Label>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Product Info */}
            <Card>
              <CardHeader>
                <CardTitle>Product Info</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div>
                  <p className="text-sm text-muted-foreground">SKU</p>
                  <p className="font-medium">{inventoryItem.product.sku}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Product</p>
                  <p className="font-medium">{inventoryItem.product.name}</p>
                </div>
                <div className="flex flex-col gap-2 mt-4">
                  <Link href={`/products/${inventoryItem.product.slug}`}>
                    <Button variant="outline" size="sm" className="w-full">
                      View Product
                    </Button>
                  </Link>
                  <Link href={`/admin/products/${inventoryItem.productId}/images`}>
                    <Button variant="outline" size="sm" className="w-full">
                      <ImageIcon className="h-4 w-4 mr-2" />
                      Manage Images
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>

            {/* Actions */}
            <Card>
              <CardHeader>
                <CardTitle>Actions</CardTitle>
              </CardHeader>
              <CardContent>
                <Button
                  onClick={handleSave}
                  disabled={saving}
                  className="w-full"
                >
                  {saving ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="h-4 w-4 mr-2" />
                      Save Changes
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}

