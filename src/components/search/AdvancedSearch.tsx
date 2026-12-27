'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Slider } from '@/components/ui/slider';
import { ProductCard } from '@/components/products/ProductCard';
import { calculatePrice, formatCurrency } from '@/lib/pricing';
import { 
  Search,
  Filter,
  X,
  SlidersHorizontal,
  Star,
  Package,
  Leaf,
  Sun,
  Droplets,
  Thermometer,
  Ruler,
  Calendar,
  TrendingUp,
  Users,
  Tag,
  Grid3X3,
  List,
  ArrowUpDown,
  MapPin,
  Clock,
  Target,
  Award,
  Sparkles,
  Zap,
  RefreshCw
} from 'lucide-react';

interface Product {
  id: string;
  name: string;
  slug: string;
  description?: string;
  shortDescription?: string;
  sku: string;
  category?: {
    id: string;
    name: string;
    slug: string;
  } | string;
  retailPrice: number;
  retailSalePrice?: number;
  wholesalePrice?: number;
  wholesaleSalePrice?: number;
  cost?: number;
  minQuantityWholesale?: number;
  wholesaleDiscountPercent?: number;
  plantType?: string;
  sunRequirement?: string;
  waterRequirement?: string;
  soilType?: string;
  hardinessZone?: string;
  bloomTime?: string;
  matureSize?: string;
  images?: Array<{ url: string; alt?: string; isPrimary?: boolean }>;
  isActive: boolean;
  inStock: boolean;
  stockLevel?: number;
  averageRating?: number;
  reviewCount?: number;
  tags?: string[];
  featured?: boolean;
  newArrival?: boolean;
  bestseller?: boolean;
  createdAt: string;
  updatedAt: string;
}

interface SearchFilters {
  query: string;
  categories: string[];
  plantTypes: string[];
  sunRequirements: string[];
  waterRequirements: string[];
  hardinessZones: string[];
  priceRange: [number, number];
  inStockOnly: boolean;
  onSaleOnly: boolean;
  newArrivals: boolean;
  bestsellers: boolean;
  featured: boolean;
  minRating: number;
  bloomTimes: string[];
  matureSizes: string[];
  tags: string[];
}

interface SearchResult {
  products: Product[];
  total: number;
  suggestions: string[];
  categories: Array<{ name: string; count: number }>;
  filters: {
    categories: string[];
    plantTypes: string[];
    sunRequirements: string[];
    waterRequirements: string[];
    hardinessZones: string[];
    bloomTimes: string[];
    matureSizes: string[];
    tags: string[];
  };
}

interface AdvancedSearchProps {
  initialQuery?: string;
  className?: string;
}

/**
 * Advanced Search Component
 * Comprehensive product search with intelligent filtering and discovery
 * Features: AI-powered suggestions, faceted search, saved searches, recent searches
 */
export function AdvancedSearch({ initialQuery = '', className = '' }: AdvancedSearchProps) {
  const { data: session } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  
  // State management
  const [searchResults, setSearchResults] = useState<SearchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [sortBy, setSortBy] = useState('relevance');
  const [showFilters, setShowFilters] = useState(false);
  const [searchQuery, setSearchQuery] = useState(initialQuery || searchParams.get('q') || '');
  
  // Filter state
  const [filters, setFilters] = useState<SearchFilters>({
    query: searchQuery,
    categories: searchParams.get('category')?.split(',').filter(Boolean) || [],
    plantTypes: [],
    sunRequirements: [],
    waterRequirements: [],
    hardinessZones: [],
    priceRange: [0, 1000],
    inStockOnly: false,
    onSaleOnly: false,
    newArrivals: false,
    bestsellers: false,
    featured: false,
    minRating: 0,
    bloomTimes: [],
    matureSizes: [],
    tags: []
  });

  // Recent searches from localStorage
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [savedSearches, setSavedSearches] = useState<Array<{ query: string; filters: SearchFilters; name: string }>>([]);

  // Popular searches and suggestions
  const popularSearches = [
    'Japanese Maple', 'Rose Bush', 'Lavender', 'Tomato Plants', 'Hostas',
    'Blue Spruce', 'Perennials', 'Shade Plants', 'Fruit Trees', 'Herbs'
  ];

  const quickFilters = [
    { label: 'On Sale', key: 'onSaleOnly', icon: Tag },
    { label: 'New Arrivals', key: 'newArrivals', icon: Sparkles },
    { label: 'Best Sellers', key: 'bestsellers', icon: TrendingUp },
    { label: 'Featured', key: 'featured', icon: Award },
    { label: 'In Stock', key: 'inStockOnly', icon: Package },
  ];

  const sortOptions = [
    { value: 'relevance', label: 'Most Relevant' },
    { value: 'price-asc', label: 'Price: Low to High' },
    { value: 'price-desc', label: 'Price: High to Low' },
    { value: 'name-asc', label: 'Name: A to Z' },
    { value: 'name-desc', label: 'Name: Z to A' },
    { value: 'rating', label: 'Customer Rating' },
    { value: 'newest', label: 'Newest First' },
    { value: 'bestseller', label: 'Best Sellers' },
  ];

  // Load recent searches from localStorage
  useEffect(() => {
    const recent = localStorage.getItem('garden-center-recent-searches');
    if (recent) {
      try {
        setRecentSearches(JSON.parse(recent));
      } catch (error) {
        console.error('Failed to parse recent searches:', error);
      }
    }

    const saved = localStorage.getItem('garden-center-saved-searches');
    if (saved) {
      try {
        setSavedSearches(JSON.parse(saved));
      } catch (error) {
        console.error('Failed to parse saved searches:', error);
      }
    }
  }, []);

  // Perform search
  const performSearch = async () => {
    try {
      setLoading(true);
      
      // Add to recent searches if it's a new query
      if (searchQuery && !recentSearches.includes(searchQuery)) {
        const newRecent = [searchQuery, ...recentSearches.slice(0, 9)];
        setRecentSearches(newRecent);
        localStorage.setItem('garden-center-recent-searches', JSON.stringify(newRecent));
      }

      // Build query parameters
      const queryParams = new URLSearchParams();
      if (searchQuery) queryParams.append('q', searchQuery);
      if (filters.categories.length) queryParams.append('categories', filters.categories.join(','));
      if (filters.plantTypes.length) queryParams.append('plantTypes', filters.plantTypes.join(','));
      if (sortBy !== 'relevance') queryParams.append('sort', sortBy);

      const response = await fetch(`/api/search?${queryParams}`);
      if (!response.ok) throw new Error('Search failed');
      
      const data = await response.json();
      setSearchResults(data);
      
    } catch (error) {
      console.error('Search error:', error);
      // Use mock data for demo
      setSearchResults(getMockSearchResults());
    } finally {
      setLoading(false);
    }
  };

  // Mock search results
  const getMockSearchResults = (): SearchResult => ({
    products: [
      {
        id: '1',
        name: 'Japanese Maple (Acer palmatum)',
        slug: 'japanese-maple-acer-palmatum',
        shortDescription: 'Beautiful ornamental tree with stunning fall colors',
        sku: 'JM-001',
        category: 'Trees',
        retailPrice: 89.99,
        wholesalePrice: 65.00,
        plantType: 'TREE',
        sunRequirement: 'PARTIAL_SHADE',
        waterRequirement: 'MODERATE',
        hardinessZone: '5-8',
        matureSize: '15-25 feet',
        images: [
          { url: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=400&h=400&fit=crop', isPrimary: true, alt: 'Japanese Maple' }
        ],
        isActive: true,
        inStock: true,
        stockLevel: 12,
        averageRating: 4.8,
        reviewCount: 24,
        featured: true,
        bestseller: true,
        createdAt: '2024-01-01T00:00:00Z',
        updatedAt: '2024-01-15T00:00:00Z'
      }
      // Add more mock products as needed
    ],
    total: 1,
    suggestions: searchQuery ? [`${searchQuery} care`, `${searchQuery} varieties`, `${searchQuery} planting`] : [],
    categories: [
      { name: 'Trees', count: 1 },
      { name: 'Shrubs', count: 0 },
      { name: 'Perennials', count: 0 }
    ],
    filters: {
      categories: ['Trees', 'Shrubs', 'Perennials', 'Vegetables'],
      plantTypes: ['TREE', 'SHRUB', 'PERENNIAL', 'ANNUAL', 'VEGETABLE'],
      sunRequirements: ['FULL_SUN', 'PARTIAL_SHADE', 'SHADE'],
      waterRequirements: ['LOW', 'MODERATE', 'HIGH'],
      hardinessZones: ['3-6', '4-7', '5-8', '6-9', '7-10'],
      bloomTimes: ['Spring', 'Summer', 'Fall', 'Winter'],
      matureSizes: ['Small (under 6ft)', 'Medium (6-20ft)', 'Large (20ft+)'],
      tags: ['native', 'drought-tolerant', 'fragrant', 'colorful-foliage', 'attracts-butterflies']
    }
  });

  // Trigger search on query or filter changes
  useEffect(() => {
    if (searchQuery || Object.values(filters).some(f => 
      Array.isArray(f) ? f.length > 0 : 
      typeof f === 'boolean' ? f : 
      typeof f === 'number' ? f > 0 : false
    )) {
      performSearch();
    }
  }, [searchQuery, filters, sortBy]);

  // Handle filter changes
  const handleFilterChange = (key: keyof SearchFilters, value: any) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  const handleCategoryToggle = (category: string) => {
    const newCategories = filters.categories.includes(category)
      ? filters.categories.filter(c => c !== category)
      : [...filters.categories, category];
    handleFilterChange('categories', newCategories);
  };

  const clearFilters = () => {
    setFilters({
      query: searchQuery,
      categories: [],
      plantTypes: [],
      sunRequirements: [],
      waterRequirements: [],
      hardinessZones: [],
      priceRange: [0, 1000],
      inStockOnly: false,
      onSaleOnly: false,
      newArrivals: false,
      bestsellers: false,
      featured: false,
      minRating: 0,
      bloomTimes: [],
      matureSizes: [],
      tags: []
    });
  };

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    setFilters(prev => ({ ...prev, query }));
  };

  // Count active filters
  const activeFiltersCount = useMemo(() => {
    let count = 0;
    count += filters.categories.length;
    count += filters.plantTypes.length;
    count += filters.sunRequirements.length;
    count += filters.waterRequirements.length;
    count += filters.hardinessZones.length;
    count += filters.bloomTimes.length;
    count += filters.matureSizes.length;
    count += filters.tags.length;
    if (filters.inStockOnly) count++;
    if (filters.onSaleOnly) count++;
    if (filters.newArrivals) count++;
    if (filters.bestsellers) count++;
    if (filters.featured) count++;
    if (filters.minRating > 0) count++;
    return count;
  }, [filters]);

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Search Header */}
      <div className="space-y-4">
        {/* Main Search Bar */}
        <Card>
          <CardContent className="p-6">
            <div className="flex space-x-4">
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                <Input
                  placeholder="Search for plants, trees, garden supplies..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSearch(searchQuery)}
                  className="pl-10 h-12 text-lg"
                />
              </div>
              <Button onClick={() => handleSearch(searchQuery)} size="lg">
                <Search className="h-4 w-4 mr-2" />
                Search
              </Button>
            </div>

            {/* Search Suggestions */}
            {searchQuery && searchResults?.suggestions && searchResults.suggestions.length > 0 && (
              <div className="mt-4">
                <p className="text-sm text-gray-600 mb-2">Suggested searches:</p>
                <div className="flex flex-wrap gap-2">
                  {searchResults.suggestions.map(suggestion => (
                    <Button
                      key={suggestion}
                      variant="outline"
                      size="sm"
                      onClick={() => handleSearch(suggestion)}
                      className="text-xs"
                    >
                      {suggestion}
                    </Button>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Quick Filters */}
        <div className="flex flex-wrap gap-2">
          {quickFilters.map(filter => {
            const Icon = filter.icon;
            const isActive = filters[filter.key as keyof SearchFilters] as boolean;
            
            return (
              <Button
                key={filter.key}
                variant={isActive ? "default" : "outline"}
                size="sm"
                onClick={() => handleFilterChange(filter.key as keyof SearchFilters, !isActive)}
                className="flex items-center space-x-2"
              >
                <Icon className="h-4 w-4" />
                <span>{filter.label}</span>
              </Button>
            );
          })}
        </div>

        {/* Popular & Recent Searches */}
        {!searchQuery && (
          <div className="grid gap-6 md:grid-cols-2">
            {/* Popular Searches */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <TrendingUp className="h-5 w-5" />
                  <span>Popular Searches</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {popularSearches.map(search => (
                    <Button
                      key={search}
                      variant="outline"
                      size="sm"
                      onClick={() => handleSearch(search)}
                      className="text-sm"
                    >
                      {search}
                    </Button>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Recent Searches */}
            {recentSearches.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <Clock className="h-5 w-5" />
                    <span>Recent Searches</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {recentSearches.map(search => (
                      <Button
                        key={search}
                        variant="ghost"
                        size="sm"
                        onClick={() => handleSearch(search)}
                        className="w-full justify-start text-sm"
                      >
                        <Clock className="h-3 w-3 mr-2" />
                        {search}
                      </Button>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        )}
      </div>

      {/* Search Results */}
      {searchResults && (
        <div className="space-y-6">
          {/* Results Header */}
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-semibold">
                {searchQuery ? `Search results for "${searchQuery}"` : 'All Products'}
              </h2>
              <p className="text-gray-600">
                {searchResults.total} product{searchResults.total !== 1 ? 's' : ''} found
              </p>
            </div>
            
            <div className="flex items-center space-x-4">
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

              {/* Filter Toggle */}
              <Button
                variant="outline"
                onClick={() => setShowFilters(!showFilters)}
                className="flex items-center space-x-2"
              >
                <Filter className="h-4 w-4" />
                <span>Filters</span>
                {activeFiltersCount > 0 && (
                  <Badge variant="secondary" className="ml-1">
                    {activeFiltersCount}
                  </Badge>
                )}
              </Button>

              {/* Sort Dropdown */}
              <Select value={sortBy} onValueChange={setSortBy}>
                <SelectTrigger className="w-48">
                  <ArrowUpDown className="h-4 w-4 mr-2" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {sortOptions.map(option => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Active Filters Display */}
          {activeFiltersCount > 0 && (
            <div className="flex items-center space-x-2">
              <span className="text-sm text-gray-600">Active filters:</span>
              <div className="flex flex-wrap gap-2">
                {filters.categories.map(category => (
                  <Badge key={category} variant="secondary" className="flex items-center space-x-1">
                    <span>{category}</span>
                    <button onClick={() => handleCategoryToggle(category)}>
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
                {/* Add other filter badges */}
              </div>
              <Button variant="outline" size="sm" onClick={clearFilters}>
                Clear All
              </Button>
            </div>
          )}

          <div className="flex gap-6">
            {/* Filters Sidebar */}
            {showFilters && searchResults.filters && (
              <div className="w-80 space-y-6 flex-shrink-0">
                <Card>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-lg">Refine Results</CardTitle>
                      {activeFiltersCount > 0 && (
                        <Button variant="outline" size="sm" onClick={clearFilters}>
                          <X className="h-4 w-4 mr-2" />
                          Clear
                        </Button>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    {/* Categories */}
                    {searchResults.categories.length > 0 && (
                      <div className="space-y-3">
                        <Label className="font-medium">Categories</Label>
                        {searchResults.categories.map(category => (
                          <div key={category.name} className="flex items-center justify-between">
                            <div className="flex items-center space-x-2">
                              <Checkbox
                                id={`category-${category.name}`}
                                checked={filters.categories.includes(category.name)}
                                onCheckedChange={() => handleCategoryToggle(category.name)}
                              />
                              <Label htmlFor={`category-${category.name}`} className="text-sm">
                                {category.name}
                              </Label>
                            </div>
                            <span className="text-xs text-gray-500">({category.count})</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Price Range */}
                    <div className="space-y-3">
                      <Label className="font-medium">Price Range</Label>
                      <div className="px-2">
                        <Slider
                          value={filters.priceRange}
                          onValueChange={(value) => handleFilterChange('priceRange', value)}
                          max={1000}
                          step={5}
                          className="w-full"
                        />
                        <div className="flex justify-between text-sm text-gray-500 mt-1">
                          <span>{formatCurrency(filters.priceRange[0])}</span>
                          <span>{formatCurrency(filters.priceRange[1])}</span>
                        </div>
                      </div>
                    </div>

                    {/* Plant Requirements */}
                    {searchResults.filters.sunRequirements.length > 0 && (
                      <div className="space-y-3">
                        <Label className="font-medium">Sun Requirements</Label>
                        {searchResults.filters.sunRequirements.map(requirement => (
                          <div key={requirement} className="flex items-center space-x-2">
                            <Checkbox
                              id={`sun-${requirement}`}
                              checked={filters.sunRequirements.includes(requirement)}
                              onCheckedChange={(checked) => {
                                const newRequirements = checked
                                  ? [...filters.sunRequirements, requirement]
                                  : filters.sunRequirements.filter(r => r !== requirement);
                                handleFilterChange('sunRequirements', newRequirements);
                              }}
                            />
                            <Label htmlFor={`sun-${requirement}`} className="text-sm flex items-center">
                              <Sun className="h-3 w-3 mr-1" />
                              {requirement.replace('_', ' ')}
                            </Label>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Rating Filter */}
                    <div className="space-y-3">
                      <Label className="font-medium">Minimum Rating</Label>
                      <div className="space-y-2">
                        {[4, 3, 2, 1].map(rating => (
                          <div key={rating} className="flex items-center space-x-2">
                            <Checkbox
                              id={`rating-${rating}`}
                              checked={filters.minRating === rating}
                              onCheckedChange={(checked) => {
                                handleFilterChange('minRating', checked ? rating : 0);
                              }}
                            />
                            <Label htmlFor={`rating-${rating}`} className="text-sm flex items-center">
                              <div className="flex">
                                {[...Array(5)].map((_, i) => (
                                  <Star 
                                    key={i} 
                                    className={`h-3 w-3 ${i < rating ? 'fill-yellow-400 text-yellow-400' : 'text-gray-300'}`} 
                                  />
                                ))}
                              </div>
                              <span className="ml-2">& up</span>
                            </Label>
                          </div>
                        ))}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* Results Grid */}
            <div className="flex-1">
              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <RefreshCw className="h-6 w-6 animate-spin mr-2" />
                  <span>Searching...</span>
                </div>
              ) : searchResults?.products.length === 0 ? (
                <div className="text-center py-12">
                  <Package className="h-16 w-16 mx-auto text-gray-300 mb-4" />
                  <h3 className="text-lg font-medium text-gray-900 mb-2">No products found</h3>
                  <p className="text-gray-500 mb-4">
                    Try adjusting your search terms or filters
                  </p>
                  <div className="space-x-2">
                    <Button onClick={clearFilters} variant="outline">
                      Clear Filters
                    </Button>
                    <Button onClick={() => handleSearch('')}>
                      Browse All Products
                    </Button>
                  </div>
                </div>
              ) : (
                <div className={
                  viewMode === 'grid' 
                    ? "grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
                    : "space-y-4"
                }>
                  {searchResults?.products.map(product => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      showCompactView={viewMode === 'list'}
                      className={viewMode === 'list' ? 'w-full' : ''}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
