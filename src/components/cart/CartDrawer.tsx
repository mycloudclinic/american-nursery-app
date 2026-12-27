'use client';

import React, { useState } from 'react';
import { useSession } from 'next-auth/react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { 
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { Separator } from '@/components/ui/separator';
import { useCart, type CartItem } from './CartContext';
import { formatCurrency } from '@/lib/pricing';
import { 
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  X,
  Users,
  Tag,
  AlertTriangle,
  CheckCircle,
  CreditCard,
  Truck,
  Package,
  Info
} from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

interface CartDrawerProps {
  children: React.ReactNode;
}

/**
 * Cart Drawer Component with Dual Pricing Support
 * Displays cart items with appropriate pricing based on user role
 * Features: Role-based pricing display, quantity adjustments, wholesale notifications
 */
export function CartDrawer({ children }: CartDrawerProps) {
  const { data: session } = useSession();
  const {
    state,
    updateQuantity,
    removeItem,
    clearCart,
    getItemCount,
    getSubtotal,
    getTotalSavings
  } = useCart();
  const [isOpen, setIsOpen] = useState(false);

  const itemCount = getItemCount();
  const subtotal = getSubtotal();
  const totalSavings = getTotalSavings();

  const isWholesaleUser = session?.user?.role === 'WHOLESALE_CUSTOMER' && 
                         session?.user?.wholesaleStatus === 'APPROVED';

  const canCheckout = state.items.length > 0;

  const handleQuantityChange = (itemId: string, newQuantity: number) => {
    if (newQuantity >= 1 && newQuantity <= 999) {
      updateQuantity(itemId, newQuantity);
    }
  };

  const handleCheckout = () => {
    if (canCheckout) {
      setIsOpen(false);
      if (session?.user) {
        // Navigate to checkout
        window.location.href = '/checkout';
      } else {
        // Navigate to sign in
        window.location.href = '/auth/signin';
      }
    }
  };

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetTrigger asChild>
        {children}
      </SheetTrigger>
      <SheetContent className="w-full sm:max-w-lg">
        <SheetHeader>
          <SheetTitle className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <ShoppingCart className="h-5 w-5" />
              <span>Shopping Cart</span>
              {itemCount > 0 && (
                <Badge variant="secondary">{itemCount}</Badge>
              )}
            </div>
            {isWholesaleUser && (
              <Badge variant="outline" className="bg-blue-50 text-blue-700">
                <Users className="h-3 w-3 mr-1" />
                Wholesale
              </Badge>
            )}
          </SheetTitle>
          <SheetDescription>
            {itemCount === 0 ? 'Your cart is empty' : `${itemCount} item${itemCount !== 1 ? 's' : ''} in your cart`}
          </SheetDescription>
        </SheetHeader>

        <div className="flex flex-col h-full max-h-[calc(100vh-8rem)]">
          {/* Scrollable Content */}
          <div className="flex-1 overflow-y-auto px-1">
            {state.items.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center space-y-4 py-8">
                <Package className="h-16 w-16 text-gray-300" />
                <div>
                  <h3 className="font-medium text-gray-900 mb-1">Your cart is empty</h3>
                  <p className="text-sm text-gray-500">Add some items to get started!</p>
                </div>
                <Button onClick={() => setIsOpen(false)}>
                  Continue Shopping
                </Button>
              </div>
            ) : (
              <div className="space-y-3 py-2">
                {/* Cart Items */}
                {state.items.map((item) => (
                  <CartItemCard
                    key={item.id}
                    item={item}
                    onQuantityChange={(quantity) => handleQuantityChange(item.id, quantity)}
                    onRemove={() => removeItem(item.id)}
                  />
                ))}

                {/* Cart Summary */}
                <Separator className="my-3" />
                
                {/* Price Breakdown */}
                <div className="space-y-2 px-1">
                  {/* Subtotal */}
                  <div className="flex justify-between items-center">
                    <span className="text-sm">Subtotal ({itemCount} items)</span>
                    <span className="font-medium">{formatCurrency(subtotal)}</span>
                  </div>

                  {/* Savings */}
                  {totalSavings > 0 && (
                    <div className="flex justify-between items-center text-green-600">
                      <span className="text-sm">Total Savings</span>
                      <span className="font-medium">-{formatCurrency(totalSavings)}</span>
                    </div>
                  )}

                  {/* Wholesale Message */}
                  {isWholesaleUser && (
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-2">
                      <div className="flex items-start space-x-2">
                        <Users className="h-3 w-3 text-blue-600 mt-0.5 flex-shrink-0" />
                        <div>
                          <p className="text-xs font-medium text-blue-900">Wholesale Pricing Active</p>
                          <p className="text-xs text-blue-700">
                            You're getting wholesale prices on eligible items
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Shipping Info */}
                  <div className="bg-gray-50 rounded-lg p-2">
                    <div className="flex items-center space-x-2">
                      <Truck className="h-3 w-3 text-gray-600" />
                      <span className="text-xs text-gray-700">
                        {subtotal >= 50 ? (
                          <span className="text-green-600 font-medium">Free shipping!</span>
                        ) : (
                          <span>Free shipping on orders $50+</span>
                        )}
                      </span>
                    </div>
                    {subtotal < 50 && (
                      <p className="text-xs text-gray-600 mt-1">
                        Add {formatCurrency(50 - subtotal)} more for free shipping
                      </p>
                    )}
                  </div>

                  <Separator className="my-2" />

                  {/* Final Total */}
                  <div className="flex justify-between items-center text-base font-semibold">
                    <span>Total</span>
                    <span>{formatCurrency(subtotal)}</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Fixed Footer with Buttons */}
          {state.items.length > 0 && (
            <div className="border-t bg-background p-3 mt-auto">
              <div className="flex space-x-2">
                {/* Clear Cart */}
                <Button variant="outline" onClick={clearCart} className="flex-1 h-10">
                  <Trash2 className="h-3 w-3 mr-1" />
                  <span className="text-sm">Clear Cart</span>
                </Button>

                {/* Checkout Button */}
                <Button 
                  onClick={handleCheckout} 
                  disabled={!canCheckout}
                  className="flex-1 h-10"
                >
                  <CreditCard className="h-3 w-3 mr-1" />
                  <span className="text-sm">
                    {!session?.user ? 'Sign In to Checkout' : 'Proceed to Checkout'}
                  </span>
                </Button>
              </div>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

// Individual Cart Item Component
interface CartItemCardProps {
  item: CartItem;
  onQuantityChange: (quantity: number) => void;
  onRemove: () => void;
}

function CartItemCard({ item, onQuantityChange, onRemove }: CartItemCardProps) {
  const primaryImage = item.product.images?.find(img => img.isPrimary) || item.product.images?.[0];

  return (
    <TooltipProvider>
      <div className="flex space-x-3 p-3 border rounded-lg hover:bg-gray-50 transition-colors">
        {/* Product Image */}
        <div className="relative w-16 h-16 bg-gray-100 rounded-md overflow-hidden flex-shrink-0">
          {primaryImage ? (
            <img
              src={primaryImage.url}
              alt={primaryImage.alt || item.product.name}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <Package className="h-6 w-6 text-gray-400" />
            </div>
          )}
        </div>

        {/* Product Details */}
        <div className="flex-1 min-w-0">
          <div className="flex justify-between items-start mb-2">
            <div className="flex-1 min-w-0">
              <h4 className="text-sm font-medium text-gray-900 truncate">
                {item.product.name}
              </h4>
              <p className="text-xs text-gray-500">{item.product.sku}</p>
              {item.product.category && (
                <p className="text-xs text-gray-400">
                  {typeof item.product.category === 'string' ? item.product.category : item.product.category.name}
                </p>
              )}
            </div>
            
            <button
              onClick={onRemove}
              className="ml-2 p-1 hover:bg-gray-100 rounded text-gray-400 hover:text-gray-600"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Pricing Information */}
          <div className="space-y-1 mb-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <span className="font-medium text-green-600">
                  {formatCurrency(item.unitPrice)}
                </span>
                {item.originalUnitPrice && (
                  <span className="text-xs text-gray-500 line-through">
                    {formatCurrency(item.originalUnitPrice)}
                  </span>
                )}
              </div>
              
              {/* Price Type Badge */}
              <div className="flex items-center space-x-1">
                {item.priceType === 'wholesale' && (
                  <Tooltip>
                    <TooltipTrigger>
                      <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200">
                        <Users className="h-2 w-2 mr-1" />
                        Wholesale
                      </Badge>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p>Wholesale pricing applied</p>
                    </TooltipContent>
                  </Tooltip>
                )}
                
                {item.isOnSale && (
                  <Badge variant="outline" className="text-xs bg-red-50 text-red-700 border-red-200">
                    <Tag className="h-2 w-2 mr-1" />
                    Sale
                  </Badge>
                )}
              </div>
            </div>

            {/* Savings Display */}
            {item.savingsAmount && (
              <p className="text-xs text-green-600">
                Save {formatCurrency(item.savingsAmount)} per item
              </p>
            )}

            {/* Wholesale Quantity Warning */}
            {item.priceType === 'retail' && item.product.minQuantityWholesale && 
             item.quantity < item.product.minQuantityWholesale && (
              <div className="text-xs text-amber-600 bg-amber-50 px-2 py-1 rounded">
                <AlertTriangle className="h-3 w-3 inline mr-1" />
                Add {item.product.minQuantityWholesale - item.quantity} more for wholesale pricing
              </div>
            )}
          </div>

          {/* Quantity Controls */}
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => onQuantityChange(item.quantity - 1)}
                disabled={item.quantity <= 1}
                className="h-8 w-8 p-0"
              >
                <Minus className="h-3 w-3" />
              </Button>
              
              <Input
                type="number"
                value={item.quantity}
                onChange={(e) => onQuantityChange(parseInt(e.target.value) || 1)}
                className="w-16 h-8 text-center text-sm"
                min="1"
                max="999"
              />
              
              <Button
                variant="outline"
                size="sm"
                onClick={() => onQuantityChange(item.quantity + 1)}
                disabled={item.quantity >= 999}
                className="h-8 w-8 p-0"
              >
                <Plus className="h-3 w-3" />
              </Button>
            </div>

            {/* Item Total */}
            <div className="text-right">
              <div className="font-medium text-sm">
                {formatCurrency(item.totalPrice)}
              </div>
              {item.quantity > 1 && (
                <div className="text-xs text-gray-500">
                  {formatCurrency(item.unitPrice)} each
                </div>
              )}
            </div>
          </div>

          {/* Stock Warning */}
          {item.product.stockLevel && item.product.stockLevel <= 5 && (
            <div className="mt-2 text-xs text-orange-600 bg-orange-50 px-2 py-1 rounded">
              <AlertTriangle className="h-3 w-3 inline mr-1" />
              Only {item.product.stockLevel} left in stock
            </div>
          )}
        </div>
      </div>
    </TooltipProvider>
  );
}
