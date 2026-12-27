'use client';

import React, { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { 
  Tabs, 
  TabsContent, 
  TabsList, 
  TabsTrigger 
} from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { 
  calculatePrice, 
  calculateBulkPricing, 
  formatCurrency, 
  formatPriceWithSavings,
  getPriceComparison,
  isWholesaleEligible 
} from '@/lib/pricing';
import { useCart } from '@/components/cart/CartContext';
import { ProductReviews } from './ProductReviews';
import { 
  Heart,
  ShoppingCart,
  Share2,
  Plus,
  Minus,
  Star,
  Package,
  Truck,
  Shield,
  Info,
  ChevronLeft,
  ChevronRight,
  Users,
  Tag,
  Calendar,
  Ruler,
  Droplets,
  Sun,
  Thermometer,
  MapPin,
  CheckCircle,
  AlertTriangle,
  Phone,
  Mail,
  Camera,
  Leaf,
  Award,
  TrendingUp,
  Clock,
  Target
} from 'lucide-react';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from '@/components/ui/carousel';

interface Product {
  id: string;
  name: string;
  slug: string;
  description?: string;
  shortDescription?: string;
  sku: string;
  barcode?: string;
  category?: string;
  retailPrice: number;
  retailSalePrice?: number;
  wholesalePrice?: number;
  wholesaleSalePrice?: number;
  cost?: number;
  minQuantityWholesale?: number;
  wholesaleDiscountPercent?: number;
  priceValidUntil?: string;
  
  // Plant-specific attributes
  plantType?: string;
  sunRequirement?: string;
  waterRequirement?: string;
  soilType?: string;
  hardinessZone?: string;
  bloomTime?: string;
  matureSize?: string;
  plantSpacing?: string;
  plantDepth?: string;
  
  // Care instructions
  careInstructions?: string;
  fertilizingInstructions?: string;
  pruningInstructions?: string;
  winterCare?: string;
  
  // Media and content
  images?: Array<{ url: string; alt?: string; isPrimary?: boolean }>;
  videos?: Array<{ url: string; title?: string; thumbnail?: string }>;
  
  // Commerce attributes
  weight?: number;
  dimensions?: string;
  isActive: boolean;
  inStock: boolean;
  stockLevel?: number;
  averageRating?: number;
  reviewCount?: number;
  tags?: string[];
  featured?: boolean;
  newArrival?: boolean;
  bestseller?: boolean;
  variants?: Array<{
    id: string;
    variantId?: string;
    name: string;
    sku: string;
    sizeLabel?: string | null;
    sortOrder?: number;
    availableQuantity?: number;
    retailPrice?: number | null;
    wholesalePrice?: number | null;
  }>;
  
  // Timestamps
  createdAt: string;
  updatedAt: string;
}

interface Review {
  id: string;
  userId: string;
  userName: string;
  userImage?: string;
  rating: number;
  title: string;
  comment: string;
  verified: boolean;
  helpful: number;
  createdAt: string;
  images?: string[];
}

interface RelatedProduct {
  id: string;
  name: string;
  retailPrice: number;
  wholesalePrice?: number;
  image?: string;
  slug: string;
  averageRating?: number;
  inStock: boolean;
}

interface ProductDetailProps {
  product: Product;
  reviews?: Review[];
  relatedProducts?: RelatedProduct[];
  onAddToCart?: (productId: string, quantity: number) => void;
  onAddToWishlist?: (productId: string) => void;
  isInWishlist?: boolean;
  className?: string;
}

/**
 * Product Detail Component
 * Comprehensive product page with dual pricing, care information, and reviews
 * Features: Image gallery, detailed specs, care guides, reviews, related products
 */
export function ProductDetail({
  product,
  reviews = [],
  relatedProducts = [],
  onAddToCart,
  onAddToWishlist,
  isInWishlist = false,
  className = ''
}: ProductDetailProps) {
  const { data: session } = useSession();
  const { addItem, isInCart, getCartItem } = useCart();
  const [quantity, setQuantity] = useState(1);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [activeTab, setActiveTab] = useState('overview');
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);

  // Derive available sizes from variants (if any)
  const sizeOptions = (product.variants || [])
    .map(v => ({ id: v.id, label: v.sizeLabel || v.name, available: (v.availableQuantity || 0) > 0 }))
    .filter(v => v.label);

  useEffect(() => {
    if (sizeOptions.length && !selectedVariantId) {
      setSelectedVariantId(sizeOptions[0].id);
    }
  }, [product.id]);

  // Parse a size token from a string when no variants are present
  const parseSizeFromString = (name?: string): string | null => {
    if (!name) return null;
    const n = name.toLowerCase();
    const heightRange = n.match(/(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)\s*(?:'|ft|feet)/);
    if (heightRange) return `${heightRange[1]}-${heightRange[2]}'`;
    const singleFeet = n.match(/(\d+(?:\.\d+)?)\s*(?:'|ft|feet)/);
    if (singleFeet) return `${singleFeet[1]}'`;
    const inches = n.match(/(\d+(?:\.\d+)?)\s*(?:"|in|inch)/);
    if (inches) return `${inches[1]}"`;
    const hash = n.match(/#\s?(\d+(?:\.\d+)?)/);
    if (hash) return `#${hash[1]}`;
    const gal = n.match(/(\d+(?:\.\d+)?)\s*(?:g|gal|gallon)s?/);
    if (gal) return `${gal[1]} gal`;
    return null;
  };

  const selectedVariant = (product.variants || []).find(v => v.id === selectedVariantId) || null;
  const baseSizeLabel = parseSizeFromString(product.name || '') || null;
  const activeSizeLabel = selectedVariant?.sizeLabel || baseSizeLabel;

  // Variant-aware effective product for pricing/cart
  const buildEffectiveProduct = () => {
    if (!selectedVariant) return product as any;
    // Merge variant pricing into a product-shaped object and make id unique per variant
    return {
      ...product,
      id: `${product.id}:${selectedVariant.sku}`,
      retailPrice: selectedVariant.retailPrice ?? product.retailPrice,
      retailSalePrice: selectedVariant.retailPrice && selectedVariant.retailPrice < (product.retailPrice || 0) ? selectedVariant.retailPrice : (product.retailSalePrice ?? product.retailPrice),
      wholesalePrice: selectedVariant.wholesalePrice ?? product.wholesalePrice,
      wholesaleSalePrice: selectedVariant.wholesalePrice && selectedVariant.wholesalePrice < (product.wholesalePrice || 0) ? selectedVariant.wholesalePrice : (product.wholesaleSalePrice ?? product.wholesalePrice),
    } as any;
  };
  const effectiveProduct = buildEffectiveProduct();

  // Calculate pricing information (variant-aware)
  const priceInfo = calculatePrice(effectiveProduct as any, session?.user, quantity);
  const priceComparison = getPriceComparison(effectiveProduct as any, session?.user, quantity);
  const bulkPricing = calculateBulkPricing(effectiveProduct as any, session?.user);
  const formattedPrice = formatPriceWithSavings(priceInfo);

  // User context
  const isWholesaleUser = isWholesaleEligible(session?.user);
  const currentCartKey = (effectiveProduct as any).id || product.id;
  const cartItem = getCartItem(currentCartKey);

  // Handle quantity changes
  const handleQuantityChange = (newQuantity: number) => {
    if (newQuantity >= 1 && newQuantity <= (product.stockLevel || 999)) {
      setQuantity(newQuantity);
    }
  };

  // Add to cart with smart pricing
  const handleAddToCart = () => {
    if (priceInfo.canPurchase) {
      addItem(effectiveProduct as any, quantity);
      if (onAddToCart) {
        onAddToCart((effectiveProduct as any).id, quantity);
      }
    }
  };

  // Handle wishlist
  const handleWishlist = () => {
    if (onAddToWishlist) {
      onAddToWishlist(product.id);
    }
  };

  // Share product
  const handleShare = async () => {
    if (navigator.share) {
      await navigator.share({
        title: product.name,
        text: product.shortDescription || product.description,
        url: window.location.href
      });
    } else {
      // Fallback: copy to clipboard
      await navigator.clipboard.writeText(window.location.href);
      // TODO: Show toast notification
    }
  };

  // Get average rating display
  const renderStarRating = (rating: number, size: 'sm' | 'md' | 'lg' = 'md') => {
    const stars = [];
    const fullStars = Math.floor(rating);
    const hasHalfStar = rating % 1 !== 0;
    
    const starSize = size === 'sm' ? 'h-3 w-3' : size === 'md' ? 'h-4 w-4' : 'h-5 w-5';
    
    for (let i = 0; i < 5; i++) {
      if (i < fullStars) {
        stars.push(
          <Star key={i} className={`${starSize} fill-yellow-400 text-yellow-400`} />
        );
      } else if (i === fullStars && hasHalfStar) {
        stars.push(
          <Star key={i} className={`${starSize} fill-yellow-400/50 text-yellow-400`} />
        );
      } else {
        stars.push(
          <Star key={i} className={`${starSize} text-gray-300`} />
        );
      }
    }
    
    return (
      <div className="flex space-x-1">
        {stars}
      </div>
    );
  };

  const images = product.images || [];
  const primaryImage = images.find(img => img.isPrimary) || images[0];

  return (
    <div className={`max-w-7xl mx-auto space-y-8 ${className}`}>
      {/* Breadcrumb */}
      <div className="flex items-center space-x-2 text-sm text-gray-500">
        <span>Home</span>
        <ChevronRight className="h-4 w-4" />
        <span>Products</span>
        {product.category && (
          <>
            <ChevronRight className="h-4 w-4" />
            <span>{product.category}</span>
          </>
        )}
        <ChevronRight className="h-4 w-4" />
        <span className="text-[#2a3e1f] font-medium">{product.name}</span>
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        {/* Product Images */}
        <div className="space-y-4">
          {/* Main Image */}
          <Card className="overflow-hidden">
            <CardContent className="p-0">
              <div className="relative aspect-square bg-gray-100">
                {primaryImage ? (
                  <img
                    src={primaryImage.url}
                    alt={primaryImage.alt || product.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Package className="h-16 w-16 text-gray-400" />
                  </div>
                )}
                
                {/* Image Badges */}
                <div className="absolute top-4 left-4 flex flex-col space-y-2">
                  {product.newArrival && (
                    <Badge className="bg-blue-500">New</Badge>
                  )}
                  {product.bestseller && (
                    <Badge className="bg-orange-500">Best Seller</Badge>
                  )}
                  {product.featured && (
                    <Badge className="bg-purple-500">Featured</Badge>
                  )}
                  {priceInfo.isOnSale && (
                    <Badge variant="destructive">Sale</Badge>
                  )}
                  {!product.inStock && (
                    <Badge variant="outline" className="bg-white">Out of Stock</Badge>
                  )}
                </div>

                {/* Stock Level Warning */}
                {product.inStock && product.stockLevel && product.stockLevel <= 5 && (
                  <div className="absolute bottom-4 left-4">
                    <Badge variant="outline" className="bg-orange-50 text-orange-600 border-orange-200">
                      <AlertTriangle className="h-3 w-3 mr-1" />
                      Only {product.stockLevel} left
                    </Badge>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Thumbnail Gallery */}
          {images.length > 1 && (
            <div className="grid grid-cols-4 gap-2">
              {images.map((image, index) => (
                <button
                  key={index}
                  onClick={() => setSelectedImageIndex(index)}
                  className={`relative aspect-square bg-gray-100 rounded-lg overflow-hidden border-2 transition-colors ${
                    index === selectedImageIndex ? 'border-primary' : 'border-transparent hover:border-gray-300'
                  }`}
                >
                  <img
                    src={image.url}
                    alt={image.alt || `${product.name} ${index + 1}`}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Information */}
        <div className="space-y-6">
          {/* Header */}
          <div>
            <div className="flex items-start justify-between mb-2">
              <div className="flex-1">
                <h1 className="text-3xl font-bold tracking-tight text-[#2a3e1f]">{product.name}</h1>
                  <div className="flex items-center gap-3 mt-1 text-muted-foreground">
                    <p>SKU: {product.sku}</p>
                    {activeSizeLabel && (
                      // White-bg chip lifts the size pill off the cream page
                      // with a subtle Apple-style shadow + leaf-green border.
                      <Badge
                        variant="outline"
                        className="text-xs bg-white shadow-sm border-[#344C3D]/20 text-[#344C3D]"
                      >
                        Size: {activeSizeLabel}
                      </Badge>
                    )}
                  </div>
              </div>

              <div className="flex items-center space-x-2 ml-4">
                {/* Wishlist + Share — white capsule buttons with soft elevation
                    so they feel like floating action chips on the cream canvas. */}
                <Button
                  variant="outline"
                  size="icon"
                  onClick={handleWishlist}
                  className="bg-white shadow-sm border-[#344C3D]/20 hover:bg-[#344C3D]/5 hover:border-[#344C3D]/40 transition-colors"
                >
                  <Heart className={`h-4 w-4 ${isInWishlist ? 'fill-red-500 text-red-500' : 'text-[#344C3D]'}`} />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={handleShare}
                  className="bg-white shadow-sm border-[#344C3D]/20 hover:bg-[#344C3D]/5 hover:border-[#344C3D]/40 transition-colors"
                >
                  <Share2 className="h-4 w-4 text-[#344C3D]" />
                </Button>
              </div>
            </div>

            {/* Category and Rating */}
            <div className="flex items-center space-x-4 mb-4">
              {product.category && (
                // Same white-chip treatment as the size pill so the two
                // metadata chips feel like a unified set.
                <Badge
                  variant="outline"
                  className="bg-white shadow-sm border-[#344C3D]/20 text-[#344C3D] font-barlow font-semibold"
                >
                  {product.category}
                </Badge>
              )}
              
              {product.averageRating && (
                <div className="flex items-center space-x-2">
                  {renderStarRating(product.averageRating)}
                  <span className="text-sm text-gray-600">
                    {product.averageRating.toFixed(1)} ({product.reviewCount} reviews)
                  </span>
                </div>
              )}
            </div>

            {/* Short Description */}
            {product.shortDescription && (
              <p className="text-lg text-gray-700 leading-relaxed">
                {product.shortDescription}
              </p>
            )}
          </div>

          {/* Pricing Section */}
          <Card>
            <CardContent className="p-6">
              <div className="space-y-4">
                {/* Main Price Display */}
                <div className="flex items-center justify-between">
                  <div>
                    <div className="flex items-center space-x-3">
                      <span className="text-3xl font-bold text-[#2a3e1f]">
                        {formattedPrice.display}
                      </span>
                      {formattedPrice.original && (
                        <span className="text-xl text-muted-foreground line-through">
                          {formattedPrice.original}
                        </span>
                      )}
                    </div>
                    
                    <div className="flex items-center space-x-2 mt-1">
                      <span className="text-sm text-gray-600">{priceInfo.priceLabel}</span>
                      {priceInfo.priceType === 'wholesale' && (
                        <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">
                          <Users className="h-3 w-3 mr-1" />
                          Wholesale
                        </Badge>
                      )}
                    </div>
                  </div>

                  {/* Price Type Switch */}
                  {isWholesaleUser && priceComparison.wholesale && (
                    <div className="text-right">
                      <div className="text-sm text-gray-600 mb-1">Your savings:</div>
                      <div className="text-lg font-bold text-[#7fb069]">
                        {formatCurrency(priceComparison.savings?.amount || 0)}
                      </div>
                      <div className="text-xs text-gray-500">
                        ({priceComparison.savings?.percentage}% off retail)
                      </div>
                    </div>
                  )}
                </div>

                {/* Bulk Pricing Tiers */}
                {bulkPricing.length > 1 && (
                  <div className="bg-gray-50 p-4 rounded-lg">
                    <h4 className="font-medium mb-3 flex items-center">
                      <Target className="h-4 w-4 mr-2" />
                      Volume Pricing
                    </h4>
                    <div className="grid gap-2">
                      {bulkPricing.map((tier, index) => (
                        <div key={index} className="flex justify-between items-center text-sm">
                          <span>{tier.label}:</span>
                          <div className="text-right">
                            <span className="font-medium">{formatCurrency(tier.pricePerUnit)}</span>
                            {tier.savings && (
                              <div className="text-xs text-[#7fb069]">
                                Save {formatCurrency(tier.savings)}
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Wholesale Application CTA */}
                {!isWholesaleUser && (product.wholesalePrice || product.wholesaleDiscountPercent) && (
                  <Alert>
                    <Users className="h-4 w-4" />
                    <AlertDescription>
                      <div className="flex items-center justify-between">
                        <div>
                          <strong>Wholesale pricing available!</strong>
                          <br />
                          <span className="text-sm">
                            Save up to {product.wholesaleDiscountPercent ? 
                              `${product.wholesaleDiscountPercent}%` : 
                              formatCurrency((product.retailPrice - (product.wholesalePrice || 0)))} on bulk orders
                          </span>
                        </div>
                        <Button
                          size="sm"
                          onClick={() => window.location.href = '/wholesale/apply'}
                          className="bg-[#C2714F] hover:bg-[#A85D3F] text-white border-none"
                        >
                          Apply Now
                        </Button>
                      </div>
                    </AlertDescription>
                  </Alert>
                )}

                {/* Messages */}
                {priceInfo.message && (
                  <Alert>
                    <Info className="h-4 w-4" />
                    <AlertDescription>{priceInfo.message}</AlertDescription>
                  </Alert>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Add to Cart Section */}
          <Card>
            <CardContent className="p-6">
              <div className="space-y-4">
                {/* Available Sizes Selector */}
                {sizeOptions.length > 0 && (
                  <div className="space-y-2">
                    <Label className="font-medium">Available sizes</Label>
                    <div className="flex flex-wrap gap-2">
                      {sizeOptions.map(opt => (
                        <Button
                          key={opt.id}
                          type="button"
                          variant={selectedVariantId === opt.id ? 'default' : 'outline'}
                          size="sm"
                          onClick={() => setSelectedVariantId(opt.id)}
                          disabled={!opt.available}
                          className={!opt.available ? 'opacity-50' : ''}
                          title={opt.label}
                        >
                          {opt.label}
                        </Button>
                      ))}
                    </div>
                  </div>
                )}
                {/* Quantity Selector */}
                <div className="flex items-center justify-between">
                  <Label htmlFor="quantity" className="font-medium">Quantity:</Label>
                  <div className="flex items-center space-x-3">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleQuantityChange(quantity - 1)}
                      disabled={quantity <= 1}
                      className="h-10 w-10 p-0"
                    >
                      <Minus className="h-4 w-4" />
                    </Button>
                    <Input
                      id="quantity"
                      type="number"
                      value={quantity}
                      onChange={(e) => handleQuantityChange(parseInt(e.target.value) || 1)}
                      className="w-20 h-10 text-center"
                      min="1"
                      max={product.stockLevel || 999}
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleQuantityChange(quantity + 1)}
                      disabled={quantity >= (product.stockLevel || 999)}
                      className="h-10 w-10 p-0"
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                {/* Total Price Display */}
                <div className="bg-gray-50 p-4 rounded-lg">
                  <div className="flex justify-between items-center">
                    <span className="font-medium">Total for {quantity} item{quantity !== 1 ? 's' : ''}:</span>
                    <span className="text-xl font-bold text-[#2a3e1f]">
                      {formatCurrency(priceInfo.displayPrice * quantity)}
                    </span>
                  </div>
                  {priceInfo.savingsAmount && (
                    <div className="text-sm text-[#7fb069] mt-1">
                      Total savings: {formatCurrency(priceInfo.savingsAmount * quantity)}
                    </div>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="grid gap-3">
                  <Button 
                    onClick={handleAddToCart}
                    disabled={!priceInfo.canPurchase || !product.inStock}
                    size="lg"
                    className="w-full"
                  >
                    <ShoppingCart className="h-5 w-5 mr-2" />
                    {!priceInfo.canPurchase ? 'Sign In to Purchase' : 
                     !product.inStock ? 'Out of Stock' : 
                     cartItem ? `Update Cart (${cartItem.quantity} in cart)` : 
                     'Add to Cart'}
                  </Button>

                  {product.inStock && (
                    <Button variant="outline" size="lg" className="w-full">
                      <Package className="h-5 w-5 mr-2" />
                      Buy It Now
                    </Button>
                  )}
                </div>

                {/* Shipping & Return Info */}
                <div className="text-sm text-gray-600 space-y-2 pt-4 border-t">
                  <div className="flex items-center space-x-2">
                    <Truck className="h-4 w-4" />
                    <span>Free shipping on orders over $50</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Shield className="h-4 w-4" />
                    <span>30-day return policy</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <CheckCircle className="h-4 w-4" />
                    <span>Plant guarantee included</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Stock & Availability */}
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <div className={`w-2 h-2 rounded-full ${
                    product.inStock ? 'bg-green-500' : 'bg-red-500'
                  }`} />
                  <span className="text-sm font-medium">
                    {product.inStock ? 'In Stock' : 'Out of Stock'}
                  </span>
                  {product.stockLevel && (
                    <span className="text-sm text-gray-500">
                      ({product.stockLevel} available)
                    </span>
                  )}
                </div>
                
                <div className="text-sm text-gray-500">
                  <MapPin className="h-3 w-3 inline mr-1" />
                  Ships from our nursery
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Product Details Tabs */}
      <Card>
        <CardHeader>
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            {/*
              Branded tab strip — uses the leaf-green sampled from the logo.
              Inactive: muted olive text on a faint leaf-tinted strip.
              Active:   solid leaf-green pill (#344C3D) with cream text,
                        soft elevation shadow and a spring-easing transition.
              Sized at h-12 with uppercase Barlow micro-letterspacing to feel
              kin to the header nav typography.
            */}
            <TabsList
              className="grid w-full grid-cols-4 h-12 p-1 rounded-lg gap-1"
              style={{ backgroundColor: 'rgba(52, 76, 61, 0.08)' }}
            >
              {[
                { value: 'overview', label: 'Overview' },
                { value: 'care', label: 'Plant Care' },
                { value: 'reviews', label: `Reviews (${reviews.length})` },
                { value: 'specs', label: 'Specifications' },
              ].map((t) => (
                <TabsTrigger
                  key={t.value}
                  value={t.value}
                  className="
                    h-full rounded-md
                    text-[12px] font-barlow font-semibold uppercase tracking-[0.12em]
                    text-[#344C3D]/70
                    transition-all duration-300
                    hover:text-[#1f3329]
                    data-[state=active]:bg-[#344C3D]
                    data-[state=active]:text-[#f8ecdf]
                    data-[state=active]:shadow-[0_2px_8px_-2px_rgba(52,76,61,0.4)]
                  "
                  style={{ transitionTimingFunction: 'cubic-bezier(0.34, 1.56, 0.64, 1)' }}
                >
                  {t.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </CardHeader>

        <CardContent>
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            {/* Overview Tab */}
            <TabsContent value="overview" className="space-y-6">
              {product.description && (
                <div>
                  <h3 className="font-semibold text-lg mb-3">About This Plant</h3>
                  <p className="text-gray-700 leading-relaxed">{product.description}</p>
                </div>
              )}

              {/* Key Features */}
              <div>
                <h3 className="font-semibold text-lg mb-3">Key Features</h3>
                <div className="grid gap-3 md:grid-cols-2">
                  {product.sunRequirement && (
                    <div className="flex items-center space-x-2">
                      <Sun className="h-4 w-4 text-yellow-500" />
                      <span className="text-sm">
                        <span className="font-medium">Sun:</span> {product.sunRequirement.replace('_', ' ')}
                      </span>
                    </div>
                  )}
                  
                  {product.waterRequirement && (
                    <div className="flex items-center space-x-2">
                      <Droplets className="h-4 w-4 text-blue-500" />
                      <span className="text-sm">
                        <span className="font-medium">Water:</span> {product.waterRequirement}
                      </span>
                    </div>
                  )}
                  
                  {product.hardinessZone && (
                    <div className="flex items-center space-x-2">
                      <Thermometer className="h-4 w-4 text-green-500" />
                      <span className="text-sm">
                        <span className="font-medium">Zone:</span> {product.hardinessZone}
                      </span>
                    </div>
                  )}
                  
                  {product.matureSize && (
                    <div className="flex items-center space-x-2">
                      <Ruler className="h-4 w-4 text-purple-500" />
                      <span className="text-sm">
                        <span className="font-medium">Size:</span> {product.matureSize}
                      </span>
                    </div>
                  )}

                  {activeSizeLabel && (
                    <div className="flex items-center space-x-2">
                      <Ruler className="h-4 w-4 text-purple-500" />
                      <span className="text-sm">
                        <span className="font-medium">Container/Height:</span> {activeSizeLabel}
                      </span>
                    </div>
                  )}
                  
                  {product.bloomTime && (
                    <div className="flex items-center space-x-2">
                      <Calendar className="h-4 w-4 text-pink-500" />
                      <span className="text-sm">
                        <span className="font-medium">Bloom:</span> {product.bloomTime}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Tags */}
              {product.tags && product.tags.length > 0 && (
                <div>
                  <h3 className="font-semibold text-lg mb-3">Tags</h3>
                  <div className="flex flex-wrap gap-2">
                    {product.tags.map(tag => (
                      <Badge key={tag} variant="outline" className="text-xs">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </TabsContent>

            {/* Care Tab */}
            <TabsContent value="care" className="space-y-6">
              <div className="grid gap-6 md:grid-cols-2">
                {product.careInstructions && (
                  <div>
                    <h3 className="font-semibold text-lg mb-3 flex items-center">
                      <Leaf className="h-5 w-5 mr-2 text-green-500" />
                      General Care
                    </h3>
                    <p className="text-gray-700 leading-relaxed">{product.careInstructions}</p>
                  </div>
                )}

                {product.fertilizingInstructions && (
                  <div>
                    <h3 className="font-semibold text-lg mb-3 flex items-center">
                      <TrendingUp className="h-5 w-5 mr-2 text-blue-500" />
                      Fertilizing
                    </h3>
                    <p className="text-gray-700 leading-relaxed">{product.fertilizingInstructions}</p>
                  </div>
                )}

                {product.pruningInstructions && (
                  <div>
                    <h3 className="font-semibold text-lg mb-3 flex items-center">
                      <Clock className="h-5 w-5 mr-2 text-orange-500" />
                      Pruning
                    </h3>
                    <p className="text-gray-700 leading-relaxed">{product.pruningInstructions}</p>
                  </div>
                )}

                {product.winterCare && (
                  <div>
                    <h3 className="font-semibold text-lg mb-3 flex items-center">
                      <Thermometer className="h-5 w-5 mr-2 text-cyan-500" />
                      Winter Care
                    </h3>
                    <p className="text-gray-700 leading-relaxed">{product.winterCare}</p>
                  </div>
                )}
              </div>
            </TabsContent>

            {/* Reviews Tab */}
            <TabsContent value="reviews" className="space-y-6">
              {reviews.length === 0 ? (
                <div className="text-center py-8">
                  <Star className="h-12 w-12 mx-auto text-gray-300 mb-4" />
                  <h3 className="text-lg font-medium text-gray-600 mb-2">No reviews yet</h3>
                  <p className="text-gray-500">Be the first to review this product!</p>
                  <Button className="mt-4">Write a Review</Button>
                </div>
              ) : (
                <div className="space-y-4">
                  {reviews.map(review => (
                    <Card key={review.id}>
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex items-center space-x-3">
                            <div className="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center">
                              {review.userImage ? (
                                <img src={review.userImage} alt={review.userName} className="w-full h-full rounded-full" />
                              ) : (
                                <span className="text-sm font-medium">
                                  {review.userName.charAt(0).toUpperCase()}
                                </span>
                              )}
                            </div>
                            <div>
                              <p className="font-medium text-sm">{review.userName}</p>
                              <div className="flex items-center space-x-2">
                                {renderStarRating(review.rating, 'sm')}
                                <span className="text-xs text-gray-500">
                                  {new Date(review.createdAt).toLocaleDateString()}
                                </span>
                              </div>
                            </div>
                          </div>
                          
                          {review.verified && (
                            <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                              <CheckCircle className="h-3 w-3 mr-1" />
                              Verified
                            </Badge>
                          )}
                        </div>
                        
                        <h4 className="font-medium mb-2">{review.title}</h4>
                        <p className="text-gray-700 text-sm leading-relaxed">{review.comment}</p>
                        
                        {review.helpful > 0 && (
                          <div className="mt-3 text-xs text-gray-500">
                            {review.helpful} people found this helpful
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>

            {/* Specifications Tab */}
            <TabsContent value="specs" className="space-y-6">
              <div className="grid gap-6 md:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Plant Information</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3 text-sm">
                      {[
                        { label: 'Plant Type', value: product.plantType },
                        { label: 'Mature Size', value: product.matureSize },
                        { label: 'Hardiness Zone', value: product.hardinessZone },
                        { label: 'Bloom Time', value: product.bloomTime },
                        { label: 'Sun Requirement', value: product.sunRequirement },
                        { label: 'Water Requirement', value: product.waterRequirement },
                        { label: 'Soil Type', value: product.soilType },
                        { label: 'Plant Spacing', value: product.plantSpacing },
                        { label: 'Plant Depth', value: product.plantDepth },
                      ].filter(item => item.value).map(item => (
                        <div key={item.label} className="flex justify-between">
                          <span className="text-gray-600">{item.label}:</span>
                          {/* Strip underscores from DB enum values (e.g. WELL_DRAINING → Well Draining,
                              PARTIAL_SUN → Partial Sun) and title-case each word for display. */}
                          <span className="font-medium">
                            {item.value!
                              .replace(/_/g, ' ')
                              .toLowerCase()
                              .replace(/\b\w/g, c => c.toUpperCase())}
                          </span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Product Details</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3 text-sm">
                      {[
                        { label: 'SKU', value: product.sku },
                        { label: 'Barcode', value: product.barcode },
                        { label: 'Weight', value: product.weight ? `${product.weight} lbs` : undefined },
                        { label: 'Dimensions', value: product.dimensions },
                        { label: 'Category', value: product.category },
                        { label: 'Stock Level', value: product.stockLevel?.toString() },
                      ].filter(item => item.value).map(item => (
                        <div key={item.label} className="flex justify-between">
                          <span className="text-gray-600">{item.label}:</span>
                          <span className="font-medium">{item.value}</span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Reviews Section */}
      <ProductReviews
        productId={product.id}
        reviews={reviews.map(review => ({
          id: review.id,
          rating: review.rating,
          title: review.title,
          comment: review.comment,
          isVerified: review.verified,
          createdAt: review.createdAt,
          user: { name: review.userName },
        }))}
        averageRating={product.averageRating ?? 0}
      />

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>You Might Also Like</CardTitle>
            <CardDescription>Other customers also viewed these products</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {relatedProducts.slice(0, 4).map(relatedProduct => (
                <div key={relatedProduct.id} className="border rounded-lg p-4 hover:shadow-md transition-shadow">
                  <div className="aspect-square bg-gray-100 rounded-md mb-3 overflow-hidden">
                    {relatedProduct.image ? (
                      <img 
                        src={relatedProduct.image} 
                        alt={relatedProduct.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Package className="h-8 w-8 text-gray-400" />
                      </div>
                    )}
                  </div>
                  
                  <h4 className="font-medium text-sm mb-1 line-clamp-2">{relatedProduct.name}</h4>
                  
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-[#2a3e1f]">
                      {formatCurrency(relatedProduct.retailPrice)}
                    </span>
                    {relatedProduct.averageRating && (
                      <div className="flex items-center space-x-1">
                        <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                        <span className="text-xs text-gray-600">
                          {relatedProduct.averageRating.toFixed(1)}
                        </span>
                      </div>
                    )}
                  </div>
                  
                  <Button 
                    size="sm" 
                    className="w-full"
                    onClick={() => window.location.href = `/products/${relatedProduct.slug}`}
                  >
                    View Details
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
