'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { 
  calculatePrice, 
  calculateBulkPricing, 
  formatCurrency, 
  formatPriceWithSavings,
  getPriceComparison,
  canViewWholesalePrices,
  isWholesaleEligible,
  type Product as PricingProduct
} from '@/lib/pricing';
import { 
  Heart,
  ShoppingCart,
  Plus,
  Minus,
  Info,
  Users,
  Star,
  Package,
  Truck,
  Tag
} from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { useCart } from '@/components/cart/CartContext';

interface Product extends PricingProduct {
  id: string;
  slug: string;
  description?: string;
  shortDescription?: string;
  sku: string;
  barcode?: string;
  category?: {
    id: string;
    name: string;
    slug: string;
  } | string;
  images?: Array<{ id?: string; url: string; alt?: string; isPrimary?: boolean }>;
  plantType?: string;
  isActive?: boolean;
  averageRating?: number | null;
  reviewCount?: number | null;
  inStock: boolean;
  stockLevel?: number;
}

interface ProductCardProps {
  product: Product;
  onAddToCart?: (productId: string, quantity: number) => void;
  onAddToWishlist?: (productId: string) => void;
  isInWishlist?: boolean;
  className?: string;
  showCompactView?: boolean;
}

/**
 * Product Card Component with Dual Pricing
 * Displays appropriate pricing based on user role and wholesale status
 * Features: Role-based pricing, bulk discounts, wholesale messaging, quantity selection
 */
export function ProductCard({
  product,
  onAddToCart,
  onAddToWishlist,
  isInWishlist = false,
  className = '',
  showCompactView = false
}: ProductCardProps) {
  const { data: session } = useSession();
  const { addItem, isInCart, getCartItem } = useCart();
  const [quantity, setQuantity] = useState(1);
  const [showPriceBreakdown, setShowPriceBreakdown] = useState(false);

  // Calculate pricing based on user role and quantity
  const priceInfo = calculatePrice(product, session?.user, quantity);
  const priceComparison = getPriceComparison(product, session?.user, quantity);
  const bulkPricing = calculateBulkPricing(product, session?.user);
  const formattedPrice = formatPriceWithSavings(priceInfo);

  // User permissions
  const canViewWholesale = canViewWholesalePrices(session?.user);
  const isWholesaleUser = isWholesaleEligible(session?.user);

  // Primary product image with Cloudinary optimization
  const primaryImage = product.images?.find(img => img.isPrimary) || product.images?.[0];
  
  // Optimize Cloudinary images for better performance
  const getOptimizedImageUrl = (url: string, width = 400, height = 400) => {
    if (url.includes('cloudinary.com')) {
      return url.replace('/upload/', `/upload/w_${width},h_${height},c_fill,q_auto,f_auto/`);
    }
    return url;
  };

  const handleQuantityChange = (newQuantity: number) => {
    if (newQuantity >= 1 && newQuantity <= 999) {
      setQuantity(newQuantity);
    }
  };

  const handleAddToCart = () => {
    if (priceInfo.canPurchase) {
      addItem(product, quantity);
      // Also call the prop callback if provided (for compatibility)
      if (onAddToCart) {
        onAddToCart(product.id, quantity);
      }
    }
  };

  const handleAddToWishlist = () => {
    if (onAddToWishlist) {
      onAddToWishlist(product.id);
    }
  };

  if (showCompactView) {
    return (
      <Card className={`group hover:shadow-md transition-shadow ${className}`}>
        <CardContent className="p-4">
          <div className="flex items-center space-x-4">
            {/* Product Image */}
            <div className="relative w-16 h-16 bg-gray-100 rounded-lg overflow-hidden flex-shrink-0">
              {primaryImage ? (
                <img
                  src={getOptimizedImageUrl(primaryImage.url, 64, 64)}
                  alt={primaryImage.alt || product.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <Package className="h-6 w-6 text-gray-400" />
                </div>
              )}
              <Link
                href={`/products/${product.slug}`}
                aria-label={product.name}
                className="absolute inset-0"
              />
            </div>

            {/* Product Info */}
            <div className="flex-1 min-w-0">
              <Link href={`/products/${product.slug}`} className="font-medium text-sm truncate text-[#2a3e1f] hover:text-[#1a2e12]">
                {product.name}
              </Link>
              <p className="text-xs text-muted-foreground">{product.sku}</p>
              
              {/* Price */}
              <div className="mt-1">
                <span className="font-bold text-[#2a3e1f]">{formattedPrice.display}</span>
                {formattedPrice.original && (
                  <span className="ml-2 text-xs text-gray-500 line-through">
                    {formattedPrice.original}
                  </span>
                )}
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center space-x-2">
              <Button size="sm" onClick={handleAddToCart} disabled={!priceInfo.canPurchase}>
                <ShoppingCart className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <TooltipProvider>
      <Card className={`group hover:shadow-lg transition-all duration-200 rounded-xl overflow-hidden border bg-card ${className}`}>
        <CardContent className="p-0">
          {/* Product Image */}
          <div className="relative aspect-square bg-muted overflow-hidden">
            {primaryImage ? (
              <img
                src={getOptimizedImageUrl(primaryImage.url, 400, 400)}
                alt={primaryImage.alt || product.name}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <Package className="h-16 w-16 text-gray-400" />
              </div>
            )}
            {/* Clickable overlay to navigate to details */}
            <Link
              href={`/products/${product.slug}`}
              aria-label={product.name}
              className="absolute inset-0 z-10"
            />
            
            {/* Ribbon / badges */}
            <div className="absolute top-2 left-2 flex flex-col space-y-1 z-20">
              {priceInfo.isOnSale && (
                <div className="relative">
                  <span className="bg-destructive text-destructive-foreground text-xs font-semibold px-2 py-1 rounded">
                    Sale
                  </span>
                </div>
              )}
              {priceInfo.priceType === 'wholesale' && (
                <Badge variant="secondary" className="text-xs">
                  Wholesale
                </Badge>
              )}
              {!product.inStock && (
                <Badge variant="outline" className="text-xs bg-background">
                  Out of Stock
                </Badge>
              )}
            </div>

            {/* Wishlist button */}
            <div className="absolute top-2 right-2 z-20">
              <Button
                variant="ghost"
                size="sm"
                className="bg-background/80 hover:bg-background"
                onClick={handleAddToWishlist}
              >
                <Heart 
                  className={`h-4 w-4 ${isInWishlist ? 'fill-red-500 text-red-500' : 'text-gray-600'}`} 
                />
              </Button>
            </div>

            {/* Stock level indicator */}
            {product.inStock && product.stockLevel && product.stockLevel <= 5 && (
              <div className="absolute bottom-2 left-2">
                <Badge variant="outline" className="text-xs bg-orange-50 text-orange-600 border-orange-200">
                  Only {product.stockLevel} left
                </Badge>
              </div>
            )}

            {/* Quick Add overlay */}
            {product.inStock && priceInfo.canPurchase && (
              <div className="pointer-events-none absolute inset-x-0 bottom-0 p-3 opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-gradient-to-t from-black/30 to-transparent z-30">
                <div className="pointer-events-auto flex justify-center">
                  <Button size="sm" onClick={handleAddToCart} className="shadow">
                    <ShoppingCart className="h-4 w-4 mr-2" /> Quick Add
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* Product Details */}
          <div className="p-4">
            {/* Category and Rating */}
            <div className="flex items-center justify-between mb-2">
              {product.category && (
                <Badge variant="outline" className="text-xs">
                  {typeof product.category === 'string' ? product.category : product.category.name}
                </Badge>
              )}
              {product.averageRating && (
                <div className="flex items-center space-x-1">
                  <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                  <span className="text-xs text-gray-600">
                    {product.averageRating.toFixed(1)} ({product.reviewCount})
                  </span>
                </div>
              )}
            </div>

            {/* Product Name */}
            <Link href={`/products/${product.slug}`} className="font-semibold text-sm mb-1 line-clamp-2 text-[#2a3e1f] hover:text-[#1a2e12]">
              {product.name}
            </Link>
            
            {/* Short Description — only show if it adds info beyond the product name */}
            {product.shortDescription && !product.name.toLowerCase().startsWith(product.shortDescription.toLowerCase()) && (
              <p className="text-xs text-muted-foreground mb-3 line-clamp-2">
                {product.shortDescription}
              </p>
            )}

            {/* Pricing Section */}
            <div className="mb-4">
              {/* Main Price Display */}
              <div className="flex items-center justify-between mb-2">
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="text-lg font-bold text-[#2a3e1f]">
                      {formattedPrice.display}
                    </span>
                    {formattedPrice.original && (
                      <span className="text-sm text-muted-foreground line-through">
                        {formattedPrice.original}
                      </span>
                    )}
                  </div>
                  
                  {/* Price Type Label */}
                  <div className="flex items-center space-x-2">
                    <span className="text-xs text-muted-foreground">{priceInfo.priceLabel}</span>
                    {priceInfo.priceType === 'wholesale' && priceInfo.minQuantity && (
                      <span className="text-xs text-primary">
                        Min: {priceInfo.minQuantity}
                      </span>
                    )}
                  </div>
                </div>

                {/* Price Breakdown Button */}
                {(canViewWholesale || bulkPricing.length > 1) && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setShowPriceBreakdown(!showPriceBreakdown)}
                      >
                        <Info className="h-4 w-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p>View pricing details</p>
                    </TooltipContent>
                  </Tooltip>
                )}
              </div>

              {/* Savings Display */}
              {formattedPrice.savings && (
                <div className="text-xs text-primary font-medium">
                  {formattedPrice.savings}
                </div>
              )}

              {/* Price Breakdown */}
              {showPriceBreakdown && (
                <div className="mt-3 p-3 bg-gray-50 rounded-lg text-xs space-y-2">
                  <div className="font-medium text-gray-700">Pricing Options:</div>
                  
                  {bulkPricing.map((tier, index) => (
                    <div key={index} className="flex justify-between">
                      <span>{tier.label}:</span>
                      <div className="text-right">
                        <div>{formatCurrency(tier.pricePerUnit)}/unit</div>
                        {tier.savings && (
                          <div className="text-[#7fb069]">
                            Save {formatCurrency(tier.savings)}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                  
                  {/* Wholesale Info for Retail Users */}
                  {!isWholesaleUser && priceComparison.wholesale && (
                    <div className="pt-2 border-t border-gray-200">
                      <div className="text-blue-600 font-medium">
                        Wholesale Available: {formatCurrency(priceComparison.wholesale.displayPrice)}
                      </div>
                      <div className="text-gray-600">
                        Apply for wholesale pricing to save{' '}
                        {priceComparison.savings && formatCurrency(priceComparison.savings.amount)}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Messages */}
              {priceInfo.message && (
                <div className="mt-2 text-xs text-blue-600 bg-blue-50 p-2 rounded">
                  {priceInfo.message}
                </div>
              )}
            </div>

            {/* Quantity and Add to Cart */}
            <div className="space-y-3">
              {/* Quantity Selector */}
              <div className="flex items-center justify-between">
                <Label htmlFor={`quantity-${product.id}`} className="text-xs font-medium">
                  Quantity:
                </Label>
                <div className="flex items-center space-x-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleQuantityChange(quantity - 1)}
                    disabled={quantity <= 1}
                    className="h-8 w-8 p-0"
                  >
                    <Minus className="h-3 w-3" />
                  </Button>
                  <Input
                    id={`quantity-${product.id}`}
                    type="number"
                    value={quantity}
                    onChange={(e) => handleQuantityChange(parseInt(e.target.value) || 1)}
                    className="w-16 h-8 text-center text-sm"
                    min="1"
                    max="999"
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleQuantityChange(quantity + 1)}
                    disabled={quantity >= 999}
                    className="h-8 w-8 p-0"
                  >
                    <Plus className="h-3 w-3" />
                  </Button>
                </div>
              </div>

              {/* Add to Cart Button */}
              <Button 
                onClick={handleAddToCart}
                disabled={!priceInfo.canPurchase || !product.inStock}
                className="w-full"
                size="sm"
              >
                <ShoppingCart className="h-4 w-4 mr-2" />
                {!priceInfo.canPurchase ? 'Sign In to Purchase' : 
                 !product.inStock ? 'Out of Stock' : 
                 `Add to Cart • ${formatCurrency(priceInfo.displayPrice * quantity)}`}
              </Button>

              {/* Additional Info */}
              <div className="flex items-center justify-between text-xs text-gray-500">
                <div className="flex items-center space-x-1">
                  <Truck className="h-3 w-3" />
                  <span>Free shipping on $50+</span>
                </div>
                {priceInfo.priceType === 'wholesale' && (
                  <div className="flex items-center space-x-1">
                    <Users className="h-3 w-3" />
                    <span>Wholesale Price</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </TooltipProvider>
  );
}
