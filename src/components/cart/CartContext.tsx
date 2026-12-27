'use client';

import React, { createContext, useContext, useReducer, useEffect, useCallback } from 'react';
import { useSession } from 'next-auth/react';
import { calculatePrice, formatCurrency, type Product as PricingProduct } from '@/lib/pricing';
import { toast } from '@/hooks/use-toast';

interface Product extends PricingProduct {
  slug: string;
  name: string;
  sku: string;
  category?: string | { id: string; name: string; slug: string };
  images?: Array<{ url: string; alt?: string; isPrimary?: boolean }>;
  inStock: boolean;
  stockLevel?: number;
}

export interface CartItem {
  id: string; // Unique cart item ID
  productId: string;
  product: Product;
  quantity: number;
  addedAt: Date;
  
  // Pricing information (calculated at time of addition/update)
  unitPrice: number;
  totalPrice: number;
  originalUnitPrice?: number; // If on sale
  priceType: 'retail' | 'wholesale' | 'guest';
  isOnSale: boolean;
  savingsAmount?: number;
  priceLabel: string;
  
  // Wholesale specific
  minQuantityMet?: boolean;
  wholesaleEligible?: boolean;
}

interface CartState {
  items: CartItem[];
  totalItems: number;
  subtotal: number;
  totalSavings: number;
  isLoading: boolean;
  lastUpdated: Date | null;
}

type CartAction =
  | { type: 'ADD_ITEM'; payload: { product: Product; quantity: number } }
  | { type: 'UPDATE_QUANTITY'; payload: { itemId: string; quantity: number } }
  | { type: 'REMOVE_ITEM'; payload: { itemId: string } }
  | { type: 'CLEAR_CART' }
  | { type: 'RECALCULATE_PRICING' }
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'HYDRATE_CART'; payload: CartItem[] };

interface CartContextType {
  state: CartState;
  addItem: (product: Product, quantity?: number) => void;
  updateQuantity: (itemId: string, quantity: number) => void;
  removeItem: (itemId: string) => void;
  clearCart: () => void;
  getItemCount: () => number;
  getSubtotal: () => number;
  getTotalSavings: () => number;
  isInCart: (productId: string) => boolean;
  getCartItem: (productId: string) => CartItem | undefined;
  recalculatePricing: () => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case 'ADD_ITEM': {
      const { product, quantity } = action.payload;
      const existingItemIndex = state.items.findIndex(item => item.productId === product.id);
      
      if (existingItemIndex >= 0) {
        // Update existing item quantity
        const updatedItems = [...state.items];
        const existingItem = updatedItems[existingItemIndex];
        const newQuantity = existingItem.quantity + quantity;
        
        updatedItems[existingItemIndex] = {
          ...existingItem,
          quantity: newQuantity
        };
        
        return {
          ...state,
          items: updatedItems,
          lastUpdated: new Date()
        };
      } else {
        // Add new item with basic pricing
        const retailPrice = typeof product.retailPrice === 'number' ? product.retailPrice : parseFloat(product.retailPrice.toString()) || 0;
        const newItem: CartItem = {
          id: `${product.id}-${Date.now()}`,
          productId: product.id,
          product,
          quantity,
          addedAt: new Date(),
          unitPrice: retailPrice,
          totalPrice: retailPrice * quantity,
          priceType: 'guest',
          isOnSale: false,
          priceLabel: 'Price'
        };
        
        return {
          ...state,
          items: [...state.items, newItem],
          lastUpdated: new Date()
        };
      }
    }
    
    case 'UPDATE_QUANTITY': {
      const { itemId, quantity } = action.payload;
      
      if (quantity <= 0) {
        return {
          ...state,
          items: state.items.filter(item => item.id !== itemId),
          lastUpdated: new Date()
        };
      }
      
      const updatedItems = state.items.map(item => 
        item.id === itemId 
          ? { ...item, quantity }
          : item
      );
      
      return {
        ...state,
        items: updatedItems,
        lastUpdated: new Date()
      };
    }
    
    case 'REMOVE_ITEM': {
      return {
        ...state,
        items: state.items.filter(item => item.id !== action.payload.itemId),
        lastUpdated: new Date()
      };
    }
    
    case 'CLEAR_CART': {
      return {
        ...state,
        items: [],
        totalItems: 0,
        subtotal: 0,
        totalSavings: 0,
        lastUpdated: new Date()
      };
    }
    
    case 'RECALCULATE_PRICING': {
      // This will be handled by the component to recalculate all items
      return {
        ...state,
        lastUpdated: new Date()
      };
    }
    
    case 'SET_LOADING': {
      return {
        ...state,
        isLoading: action.payload
      };
    }
    
    case 'HYDRATE_CART': {
      const items = action.payload;
      const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
      const subtotal = items.reduce((sum, item) => sum + item.totalPrice, 0);
      const totalSavings = items.reduce((sum, item) => sum + (item.savingsAmount || 0) * item.quantity, 0);
      
      return {
        ...state,
        items,
        totalItems,
        subtotal,
        totalSavings,
        isLoading: false,
        lastUpdated: new Date()
      };
    }
    
    default:
      return state;
  }
}

const initialState: CartState = {
  items: [],
  totalItems: 0,
  subtotal: 0,
  totalSavings: 0,
  isLoading: false,
  lastUpdated: null
};

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { data: session } = useSession();
  const [state, dispatch] = useReducer(cartReducer, initialState);

  // Load cart from localStorage on mount
  useEffect(() => {
    const savedCart = localStorage.getItem('garden-center-cart');
    if (savedCart) {
      try {
        const items = JSON.parse(savedCart);
        dispatch({ type: 'HYDRATE_CART', payload: items });
      } catch (error) {
        console.error('Failed to parse saved cart:', error);
        localStorage.removeItem('garden-center-cart');
      }
    }
  }, []);

  // Save cart to localStorage whenever it changes
  useEffect(() => {
    if (state.lastUpdated) {
      localStorage.setItem('garden-center-cart', JSON.stringify(state.items));
    }
  }, [state.items, state.lastUpdated]);

  // Recalculate pricing when user session changes
  useEffect(() => {
    if (state.items.length > 0 && session) {
      const updatedItems = state.items.map(item => {
        const priceInfo = calculatePrice(item.product, session?.user, item.quantity);
        
        return {
          ...item,
          unitPrice: priceInfo.displayPrice,
          totalPrice: priceInfo.displayPrice * item.quantity,
          originalUnitPrice: priceInfo.originalPrice,
          priceType: priceInfo.priceType,
          isOnSale: priceInfo.isOnSale,
          savingsAmount: priceInfo.savingsAmount,
          priceLabel: priceInfo.priceLabel,
          minQuantityMet: item.quantity >= (priceInfo.minQuantity || 1),
          wholesaleEligible: priceInfo.priceType === 'wholesale'
        };
      });

      dispatch({ type: 'HYDRATE_CART', payload: updatedItems });
    }
  }, [session?.user?.role, session?.user?.wholesaleStatus]);

  const addItem = (product: Product, quantity: number = 1) => {
    dispatch({ type: 'ADD_ITEM', payload: { product, quantity } });
    
    // Show toast notification
    toast({
      variant: "success",
      title: "Added to Cart",
      description: `${quantity} ${quantity === 1 ? 'item' : 'items'} of ${product.name} added to your cart`,
      duration: 3000,
    });
  };

  const updateQuantity = (itemId: string, quantity: number) => {
    dispatch({ type: 'UPDATE_QUANTITY', payload: { itemId, quantity } });
  };

  const removeItem = (itemId: string) => {
    dispatch({ type: 'REMOVE_ITEM', payload: { itemId } });
  };

  const clearCart = () => {
    dispatch({ type: 'CLEAR_CART' });
    localStorage.removeItem('garden-center-cart');
  };

  const recalculatePricing = () => {
    if (state.items.length > 0) {
      const updatedItems = state.items.map(item => {
        const priceInfo = calculatePrice(item.product, session?.user, item.quantity);
        
        return {
          ...item,
          unitPrice: priceInfo.displayPrice,
          totalPrice: priceInfo.displayPrice * item.quantity,
          originalUnitPrice: priceInfo.originalPrice,
          priceType: priceInfo.priceType,
          isOnSale: priceInfo.isOnSale,
          savingsAmount: priceInfo.savingsAmount,
          priceLabel: priceInfo.priceLabel,
          minQuantityMet: item.quantity >= (priceInfo.minQuantity || 1),
          wholesaleEligible: priceInfo.priceType === 'wholesale'
        };
      });

      dispatch({ type: 'HYDRATE_CART', payload: updatedItems });
    }
  };

  const getItemCount = () => {
    return state.items.reduce((total, item) => total + item.quantity, 0);
  };

  const getSubtotal = () => {
    return state.items.reduce((total, item) => {
      const priceInfo = calculatePrice(item.product, session?.user, item.quantity);
      return total + (priceInfo.displayPrice * item.quantity);
    }, 0);
  };

  const getTotalSavings = () => {
    return state.items.reduce((total, item) => {
      const priceInfo = calculatePrice(item.product, session?.user, item.quantity);
      return total + ((priceInfo.savingsAmount || 0) * item.quantity);
    }, 0);
  };

  const isInCart = (productId: string) => {
    return state.items.some(item => item.productId === productId);
  };

  const getCartItem = (productId: string) => {
    return state.items.find(item => item.productId === productId);
  };

  const value: CartContextType = {
    state,
    addItem,
    updateQuantity,
    removeItem,
    clearCart,
    getItemCount,
    getSubtotal,
    getTotalSavings,
    isInCart,
    getCartItem,
    recalculatePricing
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}

// Helper hook for cart item count (for header badge)
export function useCartItemCount() {
  const { getItemCount } = useCart();
  return getItemCount();
}
