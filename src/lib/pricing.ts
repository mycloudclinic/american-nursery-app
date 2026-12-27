import { UserRole, ExtendedUser } from '@/types/auth';

export interface Product {
  id: string;
  name: string;
  retailPrice: number | string;
  retailSalePrice?: number | string | null;
  wholesalePrice?: number | string | null;
  wholesaleSalePrice?: number | string | null;
  cost?: number | string | null;
  minQuantityWholesale?: number | null;
  wholesaleDiscountPercent?: number | null;
  priceValidUntil?: string | null;
  // Legacy field for backward compatibility
  price?: number | string;
}

// Use ExtendedUser from auth types
export type User = ExtendedUser;

export interface PriceInfo {
  displayPrice: number;
  originalPrice?: number;
  isOnSale: boolean;
  priceType: 'retail' | 'wholesale' | 'guest';
  savingsAmount?: number;
  savingsPercentage?: number;
  minQuantity?: number;
  priceLabel: string;
  canPurchase: boolean;
  requiresWholesaleApproval?: boolean;
  message?: string;
}

/**
 * Calculate the appropriate price to display based on user role and product pricing
 */
export function calculatePrice(product: Product, user?: User | null, quantity: number = 1): PriceInfo {
  // Handle guest users (not logged in)
  if (!user) {
    return getGuestPricing(product);
  }

  // Handle different user roles
  switch (user.role) {
    case 'WHOLESALE_CUSTOMER':
      return getWholesalePricing(product, user, quantity);
    
    case 'CUSTOMER':
      return getRetailPricing(product, user);
    
    case 'GUEST':
      return getGuestPricing(product);
    
    // Staff members see retail pricing by default (could be configurable)
    case 'ADMIN':
    case 'INVENTORY_MANAGER':
    case 'EMPLOYEE':
      return getStaffPricing(product, user);
    
    default:
      return getGuestPricing(product);
  }
}

/**
 * Get pricing for guest users (not logged in)
 */
function getGuestPricing(product: Product): PriceInfo {
  const retailPrice = parseFloat(String(product.retailPrice || product.price || 0));
  const salePrice = product.retailSalePrice ? parseFloat(String(product.retailSalePrice)) : undefined;
  
  return {
    displayPrice: salePrice || retailPrice,
    originalPrice: salePrice ? retailPrice : undefined,
    isOnSale: !!salePrice,
    priceType: 'guest',
    savingsAmount: salePrice ? retailPrice - salePrice : undefined,
    savingsPercentage: salePrice ? Math.round(((retailPrice - salePrice) / retailPrice) * 100) : undefined,
    priceLabel: 'Retail Price',
    canPurchase: true, // Allow guests to purchase
    message: undefined
  };
}

/**
 * Get pricing for retail customers
 */
function getRetailPricing(product: Product, user: User | null | undefined): PriceInfo {
  const retailPrice = parseFloat(String(product.retailPrice || product.price || 0));
  const salePrice = product.retailSalePrice ? parseFloat(String(product.retailSalePrice)) : undefined;
  
  // Check if user has applied for wholesale but not approved
  let message;
  if (user?.wholesaleStatus === 'APPLICATION_PENDING') {
    message = 'Wholesale application pending review';
  } else if (user?.wholesaleStatus === 'REJECTED') {
    message = 'Wholesale application was rejected';
  }
  
  return {
    displayPrice: salePrice || retailPrice,
    originalPrice: salePrice ? retailPrice : undefined,
    isOnSale: !!salePrice,
    priceType: 'retail' as const,
    savingsAmount: salePrice ? retailPrice - salePrice : undefined,
    savingsPercentage: salePrice ? Math.round(((retailPrice - salePrice) / retailPrice) * 100) : undefined,
    priceLabel: 'Retail Price',
    canPurchase: true, // Allow retail customers to purchase
    message: message || (user ? undefined : 'Sign in to purchase')
  };
}

/**
 * Get pricing for wholesale customers
 */
function getWholesalePricing(product: Product, user: User | null | undefined, quantity: number): PriceInfo {
  // Check wholesale approval status
  if (!user || user.wholesaleStatus !== 'APPROVED') {
    return getRetailPricing(product, user);
  }

  const retailPrice = parseFloat(String(product.retailPrice || product.price || 0));
  const retailSalePrice = product.retailSalePrice ? parseFloat(String(product.retailSalePrice)) : undefined;
  const wholesalePrice = product.wholesalePrice ? parseFloat(String(product.wholesalePrice)) : undefined;
  const wholesaleSalePrice = product.wholesaleSalePrice ? parseFloat(String(product.wholesaleSalePrice)) : undefined;
  const minQuantityWholesale = product.minQuantityWholesale || 1;
  
  // Check if quantity meets minimum for wholesale pricing
  if (quantity < minQuantityWholesale) {
    return {
      ...getRetailPricing(product, user),
      message: `Wholesale pricing available for orders of ${minQuantityWholesale}+ units`,
      requiresWholesaleApproval: false
    };
  }

  // Calculate wholesale price
  let finalWholesalePrice: number;
  let originalWholesalePrice: number | undefined;
  
  if (wholesalePrice) {
    // Fixed wholesale pricing
    finalWholesalePrice = wholesaleSalePrice || wholesalePrice;
    originalWholesalePrice = wholesaleSalePrice ? wholesalePrice : undefined;
  } else if (product.wholesaleDiscountPercent) {
    // Percentage-based wholesale pricing
    const basePrice = retailSalePrice || retailPrice;
    finalWholesalePrice = basePrice * (1 - product.wholesaleDiscountPercent / 100);
    originalWholesalePrice = undefined; // No "original" for percentage-based
  } else if (user.wholesaleDiscount) {
    // User-specific wholesale discount
    const basePrice = retailSalePrice || retailPrice;
    finalWholesalePrice = basePrice * (1 - user.wholesaleDiscount / 100);
    originalWholesalePrice = undefined;
  } else {
    // No wholesale pricing available, fall back to retail
    return {
      ...getRetailPricing(product, user),
      message: 'Wholesale pricing not available for this product'
    };
  }

  // Calculate savings compared to retail
  const retailComparePrice = retailSalePrice || retailPrice;
  const savingsAmount = retailComparePrice - finalWholesalePrice;
  const savingsPercentage = Math.round((savingsAmount / retailComparePrice) * 100);

  return {
    displayPrice: finalWholesalePrice,
    originalPrice: originalWholesalePrice,
    isOnSale: !!originalWholesalePrice,
    priceType: 'wholesale',
    savingsAmount,
    savingsPercentage,
    minQuantity: minQuantityWholesale,
    priceLabel: 'Wholesale Price',
    canPurchase: true,
    message: quantity >= minQuantityWholesale ? undefined : `Min quantity: ${minQuantityWholesale}`
  };
}

/**
 * Get pricing for staff members (shows both retail and wholesale info)
 */
function getStaffPricing(product: Product, user: User | null | undefined): PriceInfo {
  const retailInfo = getRetailPricing(product, user);
  // For staff, preview wholesale pricing regardless of approval status
  const pretendWholesaleUser: User = {
    id: user?.id || '',
    email: user?.email || '',
    role: 'WHOLESALE_CUSTOMER' as UserRole,
    wholesaleStatus: 'APPROVED',
    wholesaleDiscount: user?.wholesaleDiscount || null,
    isActive: true,
    loyaltyPoints: 0,
    totalSpent: 0,
  };
  const wholesaleInfo = getWholesalePricing(product, pretendWholesaleUser, product.minQuantityWholesale || 1);
  
  return {
    ...retailInfo,
    priceLabel: 'Staff View - Retail Price',
    message: wholesaleInfo.priceType === 'wholesale'
      ? `Wholesale: ${formatCurrency(wholesaleInfo.displayPrice)}${wholesaleInfo.minQuantity ? ` (min ${wholesaleInfo.minQuantity})` : ''}`
      : 'No wholesale pricing set'
  };
}

/**
 * Check if a user is eligible for wholesale pricing
 */
export function isWholesaleEligible(user?: User | null): boolean {
  if (!user) return false;
  return user.role === 'WHOLESALE_CUSTOMER' && user?.wholesaleStatus === 'APPROVED';
}

/**
 * Check if a user can see wholesale prices (even if not eligible to purchase)
 */
export function canViewWholesalePrices(user?: User | null): boolean {
  if (!user) return false;
  return ['ADMIN', 'INVENTORY_MANAGER', 'WHOLESALE_CUSTOMER'].includes(user.role);
}

/**
 * Get the minimum quantity required for wholesale pricing
 */
export function getMinWholesaleQuantity(product: Product): number {
  return product.minQuantityWholesale || 1;
}

/**
 * Calculate bulk pricing tiers
 */
export function calculateBulkPricing(product: Product, user?: User | null): Array<{
  quantity: number;
  pricePerUnit: number;
  totalPrice: number;
  savings?: number;
  label: string;
}> {
  const tiers = [];
  
  // Base pricing (quantity 1)
  const basePrice = calculatePrice(product, user, 1);
  tiers.push({
    quantity: 1,
    pricePerUnit: basePrice.displayPrice,
    totalPrice: basePrice.displayPrice,
    label: basePrice.priceLabel
  });

  // Wholesale tier (if applicable)
  if (product.minQuantityWholesale && product.minQuantityWholesale > 1) {
    const wholesalePrice = calculatePrice(product, user, product.minQuantityWholesale);
    if (wholesalePrice.priceType === 'wholesale') {
      const savings = (basePrice.displayPrice - wholesalePrice.displayPrice) * product.minQuantityWholesale;
      tiers.push({
        quantity: product.minQuantityWholesale,
        pricePerUnit: wholesalePrice.displayPrice,
        totalPrice: wholesalePrice.displayPrice * product.minQuantityWholesale,
        savings,
        label: `${product.minQuantityWholesale}+ units (Wholesale)`
      });
    }
  }

  return tiers;
}

/**
 * Format currency for display
 */
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);
}

/**
 * Format price with savings information
 */
export function formatPriceWithSavings(priceInfo: PriceInfo): {
  display: string;
  savings?: string;
  original?: string;
} {
  const result = {
    display: formatCurrency(priceInfo.displayPrice),
    savings: priceInfo.savingsAmount ? 
      `Save ${formatCurrency(priceInfo.savingsAmount)} (${priceInfo.savingsPercentage}%)` : 
      undefined,
    original: priceInfo.originalPrice ? 
      formatCurrency(priceInfo.originalPrice) : 
      undefined
  };

  return result;
}

/**
 * Get price comparison between retail and wholesale
 */
export function getPriceComparison(product: Product, user?: User | null, quantity: number = 1): {
  retail: PriceInfo;
  wholesale?: PriceInfo;
  savings?: {
    amount: number;
    percentage: number;
  };
} {
  const retail = getRetailPricing(product, user);
  
  if (!isWholesaleEligible(user) || quantity < (product.minQuantityWholesale || 1)) {
    return { retail };
  }

  const wholesale = getWholesalePricing(product, user!, quantity);
  
  if (wholesale.priceType !== 'wholesale') {
    return { retail };
  }

  const savings = {
    amount: retail.displayPrice - wholesale.displayPrice,
    percentage: Math.round(((retail.displayPrice - wholesale.displayPrice) / retail.displayPrice) * 100)
  };

  return { retail, wholesale, savings };
}
