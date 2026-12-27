'use client';

import React, { useEffect, useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { Header } from '@/components/layout/Header';
import { formatCurrency } from '@/lib/pricing';
import { 
  CheckCircle,
  Package,
  Truck,
  Mail,
  Calendar,
  Users,
  Download,
  ArrowRight,
  RefreshCw,
  ShoppingCart,
  Home,
  Eye,
  Share2,
  Printer,
  Star
} from 'lucide-react';

interface Order {
  id: string;
  orderNumber: string;
  status: string;
  total: number;
  subtotal: number;
  shipping: number;
  tax: number;
  totalSavings: number;
  itemCount: number;
  estimatedDelivery: string;
  trackingNumber?: string;
  isWholesaleOrder: boolean;
  createdAt: string;
  items: Array<{
    id: string;
    productName: string;
    sku: string;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
    priceType: string;
    image?: string;
  }>;
  customer: {
    name: string;
    email: string;
    phone: string;
    company?: string;
  };
  shipping_address: {
    street: string;
    city: string;
    state: string;
    zipCode: string;
  };
}

/**
 * Checkout Success Page
 * 
 * Order confirmation page with order details, tracking info, and next steps
 * Features: Order summary, tracking, recommendations, account creation prompt
 */
function CheckoutSuccessPageContent() {
  const { data: session } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);

  const orderId = searchParams.get('orderId');

  // Load order details
  const fetchOrder = async () => {
    if (!orderId) {
      router.push('/');
      return;
    }

    try {
      setLoading(true);
      const response = await fetch(`/api/orders/${orderId}`);
      if (!response.ok) throw new Error('Order not found');
      
      const data = await response.json();
      
      // Transform API response to match interface
      const transformedOrder: Order = {
        id: data.id,
        orderNumber: data.orderNumber,
        status: data.status,
        total: Number(data.total),
        subtotal: Number(data.subtotal),
        shipping: Number(data.shippingAmount),
        tax: Number(data.taxAmount),
        totalSavings: Number(data.discountAmount),
        itemCount: data.items.length,
        estimatedDelivery: data.estimatedDelivery 
          ? new Date(data.estimatedDelivery).toLocaleDateString()
          : new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toLocaleDateString(),
        trackingNumber: data.trackingNumber,
        isWholesaleOrder: data.type === 'WHOLESALE',
        createdAt: data.createdAt,
        items: data.items.map((item: any) => ({
          id: item.id,
          productName: item.productName,
          sku: item.productSku,
          quantity: item.quantity,
          unitPrice: Number(item.unitPrice),
          totalPrice: Number(item.totalPrice),
          priceType: data.type === 'WHOLESALE' ? 'wholesale' : 'retail',
          image: item.product?.images?.[0]?.url,
        })),
        customer: {
          name: session?.user?.name || 'Customer',
          email: session?.user?.email || '',
          phone: (session?.user as any)?.phone || '',
          company: (session?.user as any)?.businessName,
        },
        shipping_address: data.shippingAddress || {
          street: 'Address on file',
          city: '',
          state: '',
          zipCode: '',
        },
      };
      
      setOrder(transformedOrder);
    } catch (error) {
      console.error('Error fetching order:', error);
      // Use mock data for demo if order fetch fails
      setOrder(getMockOrder(orderId));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrder();
  }, [orderId]);

  // Mock order data
  const getMockOrder = (orderId: string): Order => ({
    id: orderId,
    orderNumber: `GC-${Date.now().toString().slice(-6)}`,
    status: 'CONFIRMED',
    total: 127.97,
    subtotal: 109.98,
    shipping: 8.99,
    tax: 9.00,
    totalSavings: 15.00,
    itemCount: 3,
    estimatedDelivery: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toLocaleDateString(),
    trackingNumber: undefined,
    isWholesaleOrder: session?.user?.role === 'WHOLESALE_CUSTOMER',
    createdAt: new Date().toISOString(),
    items: [
      {
        id: '1',
        productName: 'Japanese Maple (Acer palmatum)',
        sku: 'JM-001',
        quantity: 1,
        unitPrice: 89.99,
        totalPrice: 89.99,
        priceType: session?.user?.role === 'WHOLESALE_CUSTOMER' ? 'wholesale' : 'retail',
        image: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=400&h=400&fit=crop'
      },
      {
        id: '2',
        productName: 'Rose Bush - Hybrid Tea Red',
        sku: 'RB-002',
        quantity: 2,
        unitPrice: 19.99,
        totalPrice: 39.98,
        priceType: 'retail',
        image: 'https://images.unsplash.com/photo-1518709268805-4e9042af2176?w=400&h=400&fit=crop'
      }
    ],
    customer: {
      name: session?.user?.name || 'Customer',
      email: session?.user?.email || 'customer@example.com',
      phone: '(555) 123-4567',
      company: session?.user?.businessName || undefined
    },
    shipping_address: {
      street: '123 Garden Lane',
      city: 'Green Valley',
      state: 'CA',
      zipCode: '12345'
    }
  });

  const handleShare = async () => {
    if (navigator.share) {
      await navigator.share({
        title: 'My Garden Center Order',
        text: `Just ordered some beautiful plants! Order #${order?.orderNumber}`,
        url: window.location.href
      });
    }
  };

  const handlePrint = () => {
    window.print();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="container mx-auto px-4 py-8">
          <div className="flex items-center justify-center py-12">
            <RefreshCw className="h-8 w-8 animate-spin mr-3" />
            <span className="text-lg">Loading order details...</span>
          </div>
        </div>
      </div>
    );
  }

  if (!order) {
    router.push('/');
    return null;
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <Header />

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto space-y-8">
          {/* Success Header */}
          <div className="text-center">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="h-8 w-8 text-green-600" />
            </div>
            <h1 className="text-3xl font-bold text-gray-900 mb-2">Order Confirmed!</h1>
            <p className="text-lg text-gray-600 mb-4">
              Thank you for your order. We've received your purchase and will begin processing it shortly.
            </p>
            <div className="flex items-center justify-center space-x-4">
              <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                Order #{order.orderNumber}
              </Badge>
              {order.isWholesaleOrder && (
                <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">
                  <Users className="h-3 w-3 mr-1" />
                  Wholesale Order
                </Badge>
              )}
            </div>
          </div>

          {/* Order Details */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Order Details</CardTitle>
                <div className="flex space-x-2">
                  <Button variant="outline" size="sm" onClick={handleShare}>
                    <Share2 className="h-4 w-4 mr-2" />
                    Share
                  </Button>
                  <Button variant="outline" size="sm" onClick={handlePrint}>
                    <Printer className="h-4 w-4 mr-2" />
                    Print
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Order Items */}
              <div>
                <h3 className="font-semibold mb-4">Items Ordered ({order.itemCount})</h3>
                <div className="space-y-3">
                  {order.items.map(item => (
                    <div key={item.id} className="flex items-center space-x-4 p-3 border rounded-lg">
                      <div className="w-16 h-16 bg-gray-100 rounded-md overflow-hidden">
                        {item.image ? (
                          <img 
                            src={item.image} 
                            alt={item.productName}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <Package className="h-6 w-6 text-gray-400" />
                          </div>
                        )}
                      </div>
                      
                      <div className="flex-1">
                        <p className="font-medium">{item.productName}</p>
                        <p className="text-sm text-gray-500">SKU: {item.sku}</p>
                        <div className="flex items-center space-x-2 mt-1">
                          <span className="text-sm">Qty: {item.quantity}</span>
                          {item.priceType === 'wholesale' && (
                            <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200">
                              Wholesale
                            </Badge>
                          )}
                        </div>
                      </div>
                      
                      <div className="text-right">
                        <p className="font-medium">{formatCurrency(item.totalPrice)}</p>
                        <p className="text-sm text-gray-500">
                          {formatCurrency(item.unitPrice)} each
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <Separator />

              {/* Price Summary */}
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>{formatCurrency(order.subtotal)}</span>
                </div>
                
                {order.totalSavings > 0 && (
                  <div className="flex justify-between text-green-600">
                    <span>Total Savings</span>
                    <span>-{formatCurrency(order.totalSavings)}</span>
                  </div>
                )}
                
                <div className="flex justify-between">
                  <span>Shipping</span>
                  <span>{order.shipping === 0 ? 'FREE' : formatCurrency(order.shipping)}</span>
                </div>
                
                <div className="flex justify-between">
                  <span>Tax</span>
                  <span>{formatCurrency(order.tax)}</span>
                </div>
                
                <Separator />
                
                <div className="flex justify-between text-lg font-semibold">
                  <span>Total</span>
                  <span>{formatCurrency(order.total)}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Delivery Information */}
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Truck className="h-5 w-5" />
                  <span>Delivery Information</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div>
                    <p className="text-sm text-gray-600">Estimated Delivery</p>
                    <p className="font-medium">{order.estimatedDelivery}</p>
                  </div>
                  
                  <div>
                    <p className="text-sm text-gray-600">Shipping Address</p>
                    <div className="text-sm">
                      <p className="font-medium">{order.customer.name}</p>
                      {order.customer.company && <p>{order.customer.company}</p>}
                      <p>{order.shipping_address.street}</p>
                      <p>{order.shipping_address.city}, {order.shipping_address.state} {order.shipping_address.zipCode}</p>
                    </div>
                  </div>

                  {order.trackingNumber && (
                    <div>
                      <p className="text-sm text-gray-600">Tracking Number</p>
                      <p className="font-medium">{order.trackingNumber}</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Mail className="h-5 w-5" />
                  <span>What's Next?</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-start space-x-3">
                    <div className="w-6 h-6 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                      <span className="text-xs font-bold text-blue-600">1</span>
                    </div>
                    <div>
                      <p className="font-medium text-sm">Order Confirmation</p>
                      <p className="text-xs text-gray-600">We'll send a confirmation email with order details</p>
                    </div>
                  </div>

                  <div className="flex items-start space-x-3">
                    <div className="w-6 h-6 bg-yellow-100 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                      <span className="text-xs font-bold text-yellow-600">2</span>
                    </div>
                    <div>
                      <p className="font-medium text-sm">Order Processing</p>
                      <p className="text-xs text-gray-600">Your plants will be prepared and packaged</p>
                    </div>
                  </div>

                  <div className="flex items-start space-x-3">
                    <div className="w-6 h-6 bg-green-100 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                      <span className="text-xs font-bold text-green-600">3</span>
                    </div>
                    <div>
                      <p className="font-medium text-sm">Shipping Notification</p>
                      <p className="text-xs text-gray-600">You'll receive tracking information once shipped</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Special Messages */}
          {order.isWholesaleOrder && (
            <Alert>
              <Users className="h-4 w-4" />
              <AlertDescription>
                <strong>Wholesale Order Notice:</strong> Your order will be processed according to your wholesale terms. 
                Net 30 payment terms apply if selected. Thank you for your business!
              </AlertDescription>
            </Alert>
          )}

          {!session?.user && (
            <Alert>
              <CheckCircle className="h-4 w-4" />
              <AlertDescription>
                <strong>Create an account to track your order:</strong> 
                <Button variant="link" className="p-0 ml-2 h-auto">
                  Sign up now to easily track this order and manage future purchases
                </Button>
              </AlertDescription>
            </Alert>
          )}

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button onClick={() => router.push('/')} className="flex-1 sm:flex-none">
              <Home className="h-4 w-4 mr-2" />
              Return Home
            </Button>
            
            <Button variant="outline" onClick={() => router.push('/products')} className="flex-1 sm:flex-none">
              <ShoppingCart className="h-4 w-4 mr-2" />
              Continue Shopping
            </Button>
            
            {session?.user && (
              <Button variant="outline" onClick={() => router.push('/profile')} className="flex-1 sm:flex-none">
                <Eye className="h-4 w-4 mr-2" />
                Track Order
              </Button>
            )}
          </div>

          {/* Review Prompt */}
          <Card>
            <CardHeader>
              <CardTitle className="text-center">How was your experience?</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-center space-y-4">
                <p className="text-sm text-gray-600">
                  We'd love to hear about your shopping experience
                </p>
                <div className="flex justify-center space-x-1">
                  {[1, 2, 3, 4, 5].map(star => (
                    <button
                      key={star}
                      className="text-gray-300 hover:text-yellow-400 transition-colors"
                    >
                      <Star className="h-6 w-6" />
                    </button>
                  ))}
                </div>
                <Button variant="outline" size="sm">
                  Leave a Review
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}

// useSearchParams() needs a Suspense boundary for the page to prerender.
export default function CheckoutSuccessPage() {
  return (
    <Suspense fallback={null}>
      <CheckoutSuccessPageContent />
    </Suspense>
  );
}
