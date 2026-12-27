'use client';

import React, { useState } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useCart } from '@/components/cart/CartContext';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { 
  CreditCard, Loader2, AlertTriangle, ShoppingCart, 
  MapPin, FileText, DollarSign, Package 
} from 'lucide-react';
import { formatCurrency } from '@/lib/pricing';

export default function CheckoutPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const { state, clearCart, getSubtotal, getTotalSavings } = useCart();
  
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Form state
  const [paymentMethod, setPaymentMethod] = useState<string>('CREDIT_CARD');
  const [customerNotes, setCustomerNotes] = useState('');
  const [shippingMethod, setShippingMethod] = useState<string>('STANDARD');
  const [deliveryDate, setDeliveryDate] = useState('');
  const [deliveryInstructions, setDeliveryInstructions] = useState('');

  // Redirect if not logged in
  React.useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/auth/signin?callbackUrl=/checkout');
    }
  }, [status]);

  // Redirect if cart is empty
  React.useEffect(() => {
    if (state.items.length === 0 && status === 'authenticated') {
      router.push('/cart');
    }
  }, [state.items.length, status]);

  const subtotal = getSubtotal();
  const totalSavings = getTotalSavings();
  const taxRate = 0.07; // 7% tax
  const taxAmount = subtotal * taxRate;
  
  // Calculate shipping based on method
  let shippingAmount = 0;
  if (shippingMethod === 'STANDARD') {
    shippingAmount = subtotal >= 50 ? 0 : 10;
  } else if (shippingMethod === 'EXPRESS') {
    shippingAmount = 25;
  } else if (shippingMethod === 'LOCAL_DELIVERY') {
    shippingAmount = 15;
  } else if (shippingMethod === 'PICKUP') {
    shippingAmount = 0;
  }
  
  const total = subtotal + taxAmount + shippingAmount;

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (state.items.length === 0) {
      setError('Your cart is empty');
      return;
    }

    setProcessing(true);
    setError(null);

    try {
      // Create order
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: state.items.map(item => ({
            productId: item.productId,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            productName: item.product.name,
            productSku: item.product.sku,
          })),
          customerNotes,
          paymentMethod,
          shippingMethod,
          deliveryDate: deliveryDate || undefined,
          deliveryInstructions,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to create order');
      }

      const order = await response.json();
      
      // Clear cart
      clearCart();
      
      // Redirect to success page
      router.push(`/checkout/success?orderId=${order.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process checkout');
    } finally {
      setProcessing(false);
    }
  };

  if (status === 'loading' || state.items.length === 0) {
    return (
      <AppLayout>
        <div className="container mx-auto px-4 py-8">
          <Loader2 className="h-12 w-12 animate-spin mx-auto" />
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="container mx-auto px-4 py-8 max-w-5xl">
        <h1 className="text-3xl font-bold mb-8">Checkout</h1>

        {error && (
          <Alert variant="destructive" className="mb-6">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <form onSubmit={handleCheckout}>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Main Form */}
            <div className="lg:col-span-2 space-y-6">
              {/* Shipping Method */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Package className="h-5 w-5" />
                    Delivery Method
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Select value={shippingMethod} onValueChange={setShippingMethod}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="STANDARD">
                        Standard Shipping (Free over $50) - 5-7 business days
                      </SelectItem>
                      <SelectItem value="EXPRESS">
                        Express Shipping ($25) - 2-3 business days
                      </SelectItem>
                      <SelectItem value="LOCAL_DELIVERY">
                        Local Delivery ($15) - Schedule delivery date
                      </SelectItem>
                      <SelectItem value="PICKUP">
                        Store Pickup (Free) - Ready in 2 hours
                      </SelectItem>
                    </SelectContent>
                  </Select>

                  {shippingMethod === 'LOCAL_DELIVERY' && (
                    <div className="space-y-4 pt-4 border-t">
                      <div>
                        <Label htmlFor="deliveryDate">Preferred Delivery Date</Label>
                        <Input
                          id="deliveryDate"
                          type="date"
                          value={deliveryDate}
                          onChange={(e) => setDeliveryDate(e.target.value)}
                          min={new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0]}
                        />
                      </div>
                      <div>
                        <Label htmlFor="deliveryInstructions">Delivery Instructions</Label>
                        <Textarea
                          id="deliveryInstructions"
                          value={deliveryInstructions}
                          onChange={(e) => setDeliveryInstructions(e.target.value)}
                          placeholder="Gate code, preferred location, etc."
                          rows={3}
                        />
                      </div>
                    </div>
                  )}

                  {shippingMethod === 'PICKUP' && (
                    <Alert>
                      <MapPin className="h-4 w-4" />
                      <AlertDescription>
                        <strong>Pickup Location:</strong> Twinbrook Farms, 123 Garden Lane, Green Valley
                        <br />
                        <strong>Hours:</strong> Mon-Sat 8am-6pm, Sun 10am-4pm
                      </AlertDescription>
                    </Alert>
                  )}
                </CardContent>
              </Card>

              {/* Payment Method */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <CreditCard className="h-5 w-5" />
                    Payment Method
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="CREDIT_CARD">Credit Card</SelectItem>
                      <SelectItem value="DEBIT_CARD">Debit Card</SelectItem>
                      <SelectItem value="CASH">Cash on Delivery</SelectItem>
                      <SelectItem value="CHECK">Check</SelectItem>
                      {(session?.user as any)?.role === 'WHOLESALE_CUSTOMER' && (
                        <SelectItem value="ACCOUNT">Pay on Account</SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                </CardContent>
              </Card>

              {/* Order Notes */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <FileText className="h-5 w-5" />
                    Order Notes
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <Textarea
                    value={customerNotes}
                    onChange={(e) => setCustomerNotes(e.target.value)}
                    placeholder="Special instructions or requests..."
                    rows={4}
                  />
                </CardContent>
              </Card>
            </div>

            {/* Order Summary Sidebar */}
            <div className="space-y-6">
              {/* Summary */}
              <Card>
                <CardHeader>
                  <CardTitle>Order Summary</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Subtotal</span>
                      <span>{formatCurrency(subtotal)}</span>
                    </div>
                    
                    {totalSavings > 0 && (
                      <div className="flex justify-between text-sm text-green-600">
                        <span>Savings</span>
                        <span>-{formatCurrency(totalSavings)}</span>
                      </div>
                    )}

                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Tax (7%)</span>
                      <span>{formatCurrency(taxAmount)}</span>
                    </div>

                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Shipping</span>
                      <span>{shippingAmount === 0 ? 'FREE' : formatCurrency(shippingAmount)}</span>
                    </div>

                    {subtotal < 50 && (
                      <p className="text-xs text-muted-foreground">
                        Add {formatCurrency(50 - subtotal)} more for free shipping
                      </p>
                    )}
                  </div>

                  <Separator />

                  <div className="flex justify-between text-lg font-bold">
                    <span>Total</span>
                    <span>{formatCurrency(total)}</span>
                  </div>

                  <Button 
                    type="submit" 
                    className="w-full" 
                    size="lg"
                    disabled={processing || state.items.length === 0}
                  >
                    {processing ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Processing...
                      </>
                    ) : (
                      <>
                        <CreditCard className="h-4 w-4 mr-2" />
                        Place Order ({formatCurrency(total)})
                      </>
                    )}
                  </Button>
                </CardContent>
              </Card>

              {/* Cart Items */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <ShoppingCart className="h-5 w-5" />
                    Items ({state.items.length})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {state.items.map(item => (
                      <div key={item.id} className="flex gap-3">
                        <div className="flex-1">
                          <p className="font-medium text-sm">{item.product.name}</p>
                          <p className="text-xs text-muted-foreground">
                            Qty: {item.quantity} × {formatCurrency(item.unitPrice)}
                          </p>
                        </div>
                        <p className="font-medium text-sm">
                          {formatCurrency(item.totalPrice)}
                        </p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </form>
      </div>
    </AppLayout>
  );
}

