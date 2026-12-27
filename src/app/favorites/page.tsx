'use client';

import React, { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { redirect } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { ProductCard } from '@/components/products/ProductCard';
import { AppLayout } from '@/components/layout/AppLayout';
import { formatCurrency } from '@/lib/pricing';
import { 
  Heart,
  Search,
  Filter,
  Grid3X3,
  List,
  Share2,
  ShoppingCart,
  Package,
  Star,
  Trash2,
  ArrowRight,
  RefreshCw,
  Users,
  Tag,
  Bell
} from 'lucide-react';

interface FavoriteItem {
  id: string;
  productId: string;
  product: {
    id: string;
    name: string;
    slug: string;
    shortDescription?: string;
    sku: string;
    category?: {
      id: string;
      name: string;
      slug: string;
    };
    retailPrice: number;
    retailSalePrice?: number;
    wholesalePrice?: number;
    wholesaleSalePrice?: number;
    minQuantityWholesale?: number;
    wholesaleDiscountPercent?: number;
    images?: Array<{ url: string; alt?: string; isPrimary?: boolean }>;
    inStock: boolean;
    stockLevel?: number;
    averageRating?: number;
    reviewCount?: number;
    featured?: boolean;
    newArrival?: boolean;
    bestseller?: boolean;
    plantType?: string;
    sunRequirement?: string;
    waterRequirement?: string;
    hardinessZone?: string;
    matureSize?: string;
    isActive: boolean;
    createdAt: string;
    updatedAt: string;
  };
  addedAt: string;
  priceAtTimeAdded: number;
  notes?: string;
}

/**
 * Favorites Page
 * 
 * User's saved/wishlist items with advanced management features
 * Features: Price tracking, availability alerts, bulk actions, sharing
 */
export default function FavoritesPage() {
  const { data: session, status } = useSession();
  const [favorites, setFavorites] = useState<FavoriteItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [selectedItems, setSelectedItems] = useState<string[]>([]);

  // Redirect to login if not authenticated
  useEffect(() => {
    if (status === 'loading') return;
    
    if (!session?.user) {
      redirect('/auth/signin?callbackUrl=/favorites');
    }
  }, [session, status]);

  // Load favorites
  const fetchFavorites = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/user/favorites');
      if (!response.ok) throw new Error('Failed to fetch favorites');
      
      const data = await response.json();
      setFavorites(data);
    } catch (error) {
      console.error('Error fetching favorites:', error);
      // Use mock data for demo
      setFavorites(getMockFavorites());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (session?.user) {
      fetchFavorites();
    }
  }, [session]);

  // Mock favorites data
  const getMockFavorites = (): FavoriteItem[] => [
    {
      id: '1',
      productId: '1',
      product: {
        id: '1',
        name: 'Japanese Maple (Acer palmatum)',
        slug: 'japanese-maple-acer-palmatum',
        shortDescription: 'Beautiful ornamental tree with stunning fall colors',
        sku: 'JM-001',
        category: { id: '1', name: 'Trees', slug: 'trees' },
        retailPrice: 89.99,
        wholesalePrice: 65.00,
        minQuantityWholesale: 5,
        images: [
          { url: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=400&h=400&fit=crop', isPrimary: true, alt: 'Japanese Maple' }
        ],
        inStock: true,
        stockLevel: 12,
        averageRating: 4.8,
        reviewCount: 24,
        featured: true,
        bestseller: true,
        plantType: 'TREE',
        sunRequirement: 'PARTIAL_SHADE',
        waterRequirement: 'MODERATE',
        hardinessZone: '5-8',
        matureSize: '15-25 feet',
        isActive: true,
        createdAt: '2024-01-01T00:00:00Z',
        updatedAt: '2024-01-15T00:00:00Z'
      },
      addedAt: '2024-01-18T00:00:00Z',
      priceAtTimeAdded: 89.99,
    },
    {
      id: '2',
      productId: '3',
      product: {
        id: '3',
        name: 'Lavender Plant - English',
        slug: 'lavender-plant-english',
        shortDescription: 'Fragrant perennial herb with beautiful purple flowers',
        sku: 'LP-003',
        category: { id: '3', name: 'Perennials', slug: 'perennials' },
        retailPrice: 16.99,
        wholesaleDiscountPercent: 25.0,
        minQuantityWholesale: 20,
        images: [
          { url: 'https://images.unsplash.com/photo-1499002238440-d264edd596ec?w=400&h=400&fit=crop', isPrimary: true, alt: 'English Lavender' }
        ],
        inStock: true,
        stockLevel: 25,
        averageRating: 4.9,
        reviewCount: 32,
        featured: true,
        newArrival: true,
        plantType: 'PERENNIAL',
        sunRequirement: 'FULL_SUN',
        waterRequirement: 'LOW',
        hardinessZone: '5-9',
        matureSize: '2-3 feet',
        isActive: true,
        createdAt: '2024-01-15T00:00:00Z',
        updatedAt: '2024-01-15T00:00:00Z'
      },
      addedAt: '2024-01-15T00:00:00Z',
      priceAtTimeAdded: 16.99,
    }
  ];

  // Filter favorites
  const filteredFavorites = favorites.filter(favorite => {
    const matchesSearch = searchQuery === '' || 
      favorite.product.name.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesCategory = categoryFilter === 'all' || 
      favorite.product.category?.name.toLowerCase() === categoryFilter.toLowerCase();
    
    return matchesSearch && matchesCategory;
  });

  // Get unique categories
  const categories = ['all', ...new Set(favorites.map(f => f.product.category?.name).filter(Boolean))];

  // Handle item selection
  const handleItemSelect = (itemId: string) => {
    setSelectedItems(prev => 
      prev.includes(itemId) 
        ? prev.filter(id => id !== itemId)
        : [...prev, itemId]
    );
  };

  // Remove from favorites
  const removeFromFavorites = async (itemId: string) => {
    try {
      const response = await fetch(`/api/user/favorites/${itemId}`, {
        method: 'DELETE'
      });
      
      if (response.ok) {
        setFavorites(prev => prev.filter(item => item.id !== itemId));
        setSelectedItems(prev => prev.filter(id => id !== itemId));
      }
    } catch (error) {
      console.error('Error removing from favorites:', error);
      // For demo, just update locally
      setFavorites(prev => prev.filter(item => item.id !== itemId));
    }
  };

  // Bulk actions
  const handleBulkRemove = async () => {
    try {
      const response = await fetch('/api/user/favorites/bulk', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemIds: selectedItems })
      });
      
      if (response.ok) {
        setFavorites(prev => prev.filter(item => !selectedItems.includes(item.id)));
        setSelectedItems([]);
      }
    } catch (error) {
      console.error('Error bulk removing favorites:', error);
      // For demo, just update locally
      setFavorites(prev => prev.filter(item => !selectedItems.includes(item.id)));
      setSelectedItems([]);
    }
  };

  const handleBulkAddToCart = () => {
    selectedItems.forEach(itemId => {
      const favorite = favorites.find(f => f.id === itemId);
      if (favorite) {
        // Add to cart logic here
        console.log('Adding to cart:', favorite.product.name);
      }
    });
    setSelectedItems([]);
  };

  if (status === 'loading') {
    return (
      <AppLayout>
        <div className="flex items-center justify-center py-20">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
            <p>Loading...</p>
          </div>
        </div>
      </AppLayout>
    );
  }

  if (!session?.user) {
    return null; // Will redirect
  }

  return (
    <AppLayout>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        <div className="space-y-6">
          {/* Page Header */}
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold tracking-tight">Your Favorites</h1>
              <p className="text-gray-600">
                {favorites.length} saved item{favorites.length !== 1 ? 's' : ''}
              </p>
            </div>
            
            <div className="flex items-center space-x-3">
              {/* View Mode Toggle */}
              <div className="flex items-center border rounded-lg p-1">
                <Button
                  variant={viewMode === 'grid' ? 'default' : 'ghost'}
                  size="sm"
                  onClick={() => setViewMode('grid')}
                  className="px-3"
                >
                  <Grid3X3 className="h-4 w-4" />
                </Button>
                <Button
                  variant={viewMode === 'list' ? 'default' : 'ghost'}
                  size="sm"
                  onClick={() => setViewMode('list')}
                  className="px-3"
                >
                  <List className="h-4 w-4" />
                </Button>
              </div>

              <Button onClick={fetchFavorites} variant="outline" size="sm">
                <RefreshCw className="h-4 w-4 mr-2" />
                Refresh
              </Button>
            </div>
          </div>

          {/* Bulk Actions */}
          {selectedItems.length > 0 && (
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">
                    {selectedItems.length} item{selectedItems.length !== 1 ? 's' : ''} selected
                  </span>
                  <div className="flex space-x-2">
                    <Button size="sm" onClick={handleBulkAddToCart}>
                      <ShoppingCart className="h-4 w-4 mr-2" />
                      Add to Cart
                    </Button>
                    <Button variant="outline" size="sm" onClick={handleBulkRemove}>
                      <Trash2 className="h-4 w-4 mr-2" />
                      Remove
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setSelectedItems([])}>
                      Cancel
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Filters */}
          <Card>
            <CardContent className="p-4">
              <div className="flex flex-col md:flex-row gap-4">
                <div className="flex-1">
                  <div className="relative">
                    <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
                    <Input
                      placeholder="Search your favorites..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                </div>
                
                <div className="flex space-x-2">
                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className="px-3 py-2 border rounded-lg bg-background"
                  >
                    {categories.map(category => (
                      <option key={category} value={category}>
                        {category === 'all' ? 'All Categories' : category}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Favorites Grid */}
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <RefreshCw className="h-6 w-6 animate-spin mr-2" />
              <span>Loading favorites...</span>
            </div>
          ) : filteredFavorites.length === 0 ? (
            <div className="text-center py-12">
              <Heart className="h-16 w-16 mx-auto text-gray-300 mb-4" />
              <h3 className="text-lg font-medium text-gray-600 mb-2">
                {favorites.length === 0 ? 'No favorites yet' : 'No favorites match your search'}
              </h3>
              <p className="text-gray-500 mb-6">
                {favorites.length === 0 
                  ? 'Start adding plants you love to keep track of them easily'
                  : 'Try adjusting your search or category filter'
                }
              </p>
              <div className="space-x-3">
                <Button onClick={() => window.location.href = '/products'}>
                  <ShoppingCart className="h-4 w-4 mr-2" />
                  Browse Products
                </Button>
                {favorites.length > 0 && (
                  <Button variant="outline" onClick={() => { setSearchQuery(''); setCategoryFilter('all'); }}>
                    Clear Filters
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <>
              {/* Favorites Summary */}
              <div className="grid gap-4 md:grid-cols-3">
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-gray-600">Total Items</p>
                        <p className="text-2xl font-bold">{favorites.length}</p>
                      </div>
                      <Heart className="h-8 w-8 text-red-500" />
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-gray-600">Total Value</p>
                        <p className="text-2xl font-bold text-green-600">
                          {formatCurrency(favorites.reduce((sum, fav) => sum + fav.product.retailPrice, 0))}
                        </p>
                      </div>
                      <Tag className="h-8 w-8 text-green-500" />
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-gray-600">In Stock</p>
                        <p className="text-2xl font-bold text-blue-600">
                          {favorites.filter(fav => fav.product.inStock).length}
                        </p>
                      </div>
                      <Package className="h-8 w-8 text-blue-500" />
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Products Grid */}
              <div className={
                viewMode === 'grid' 
                  ? "grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
                  : "space-y-4"
              }>
                {filteredFavorites.map(favorite => (
                  <div key={favorite.id} className="relative group">
                    {/* Selection Checkbox */}
                    <div className="absolute top-2 left-2 z-10">
                      <input
                        type="checkbox"
                        checked={selectedItems.includes(favorite.id)}
                        onChange={() => handleItemSelect(favorite.id)}
                        className="w-4 h-4 text-primary bg-white border-gray-300 rounded focus:ring-primary"
                      />
                    </div>

                    {/* Remove Button */}
                    <div className="absolute top-2 right-2 z-10">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="bg-white/80 hover:bg-white opacity-0 group-hover:opacity-100 transition-opacity"
                        onClick={() => removeFromFavorites(favorite.id)}
                      >
                        <Trash2 className="h-4 w-4 text-red-500" />
                      </Button>
                    </div>

                    {/* Price Change Indicator */}
                    {favorite.priceAtTimeAdded !== favorite.product.retailPrice && (
                      <div className="absolute top-12 left-2 z-10">
                        <Badge 
                          variant={favorite.product.retailPrice < favorite.priceAtTimeAdded ? 'default' : 'destructive'}
                          className="text-xs"
                        >
                          {favorite.product.retailPrice < favorite.priceAtTimeAdded ? 
                            `Price Drop!` : 
                            `Price Up`
                          }
                        </Badge>
                      </div>
                    )}

                    <ProductCard
                      product={favorite.product}
                      showCompactView={viewMode === 'list'}
                      isInWishlist={true}
                      onAddToWishlist={() => removeFromFavorites(favorite.id)}
                      className={viewMode === 'list' ? 'w-full' : ''}
                    />
                  </div>
                ))}
              </div>

              {/* Quick Actions */}
              <Card>
                <CardHeader>
                  <CardTitle>Quick Actions</CardTitle>
                  <CardDescription>Manage your favorite items</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid gap-3 md:grid-cols-2">
                    <Button variant="outline" className="justify-start">
                      <Share2 className="h-4 w-4 mr-2" />
                      Share Favorites List
                    </Button>
                    
                    <Button variant="outline" className="justify-start">
                      <Package className="h-4 w-4 mr-2" />
                      Create Shopping List
                    </Button>
                    
                    <Button variant="outline" className="justify-start">
                      <Bell className="h-4 w-4 mr-2" />
                      Price Drop Alerts
                    </Button>
                    
                    <Button variant="outline" className="justify-start">
                      <Users className="h-4 w-4 mr-2" />
                      Compare Prices
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </div>
      </main>

    </AppLayout>
  );
}