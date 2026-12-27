'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useSession } from 'next-auth/react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { 
  Tabs, 
  TabsContent, 
  TabsList, 
  TabsTrigger 
} from '@/components/ui/tabs';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { ProductCard } from './ProductCard';
import { calculatePrice, formatCurrency, isWholesaleEligible } from '@/lib/pricing';
import { useCart } from '@/components/cart/CartContext';
import { 
  Search,
  Filter,
  Grid3X3,
  List,
  SlidersHorizontal,
  X,
  ChevronDown,
  ChevronUp,
  ArrowUpDown,
  Star,
  Package,
  Leaf,
  Users,
  Tag,
  MapPin,
  Truck,
  Shield,
  Award,
  RefreshCw,
  Eye,
  Heart
} from 'lucide-react';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';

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
  };
  retailPrice: number | string;
  retailSalePrice?: number | string | null;
  wholesalePrice?: number | string | null;
  wholesaleSalePrice?: number | string | null;
  cost?: number | string | null;
  minQuantityWholesale?: number | null;
  wholesaleDiscountPercent?: number | null;
  priceValidUntil?: string | null;
  images?: Array<{ url: string; alt?: string; isPrimary?: boolean }>;
  plantType?: string;
  sunRequirement?: string;
  waterRequirement?: string;
  hardinessZone?: string | null;
  matureSize?: string;
  bloomTime?: string | null;
  isActive?: boolean;
  inStock: boolean;
  stockLevel?: number;
  averageRating?: number | null;
  reviewCount?: number | null;
  tags?: string[];
  featured?: boolean;
  newArrival?: boolean;
  bestseller?: boolean;
  createdAt: string;
  updatedAt: string;
  // Additional API fields
  price?: number | string;
  originalPrice?: number | string | null;
  isWholesalePrice?: boolean;
  sizeToken?: string;
  sizeType?: string;
  sizeGallons?: number;
  weight?: number | null;
  dimensions?: string | null;
  soilType?: string;
  status?: string;
  isFeatured?: boolean;
  requiresShipping?: boolean;
  supplier?: {
    id: string;
    name: string;
    businessName: string;
  };
  primaryImage?: string | null;
  variantCount?: number;
  availableQuantity?: number;
  publishedAt?: string | null;
}

interface FilterState {
  search: string;
  categories: string[];
  plantTypes: string[];
  sunRequirements: string[];
  waterRequirements: string[];
  priceRange: [number, number];
  inStockOnly: boolean;
  onSaleOnly: boolean;
  newArrivals: boolean;
  bestsellers: boolean;
  featured: boolean;
  wholesaleAvailable: boolean;
  minRating: number;
  // Size facet
  sizeType?: 'HEIGHT' | 'CONTAINER' | '' | undefined;
  sizeMin?: number;
  sizeMax?: number;
}

interface SortOption {
  value: string;
  label: string;
  field: string;
  direction: 'asc' | 'desc';
}

const sortOptions: SortOption[] = [
  { value: 'featured', label: 'Featured', field: 'featured', direction: 'desc' },
  { value: 'name-asc', label: 'Name (A-Z)', field: 'name', direction: 'asc' },
  { value: 'name-desc', label: 'Name (Z-A)', field: 'name', direction: 'desc' },
  { value: 'price-asc', label: 'Price (Low to High)', field: 'retailPrice', direction: 'asc' },
  { value: 'price-desc', label: 'Price (High to Low)', field: 'retailPrice', direction: 'desc' },
  { value: 'rating', label: 'Customer Rating', field: 'averageRating', direction: 'desc' },
  { value: 'newest', label: 'Newest Arrivals', field: 'createdAt', direction: 'desc' },
  { value: 'bestseller', label: 'Best Sellers', field: 'bestseller', direction: 'desc' },
];

interface ProductCatalogProps {
  initialProducts?: Product[];
  featuredCategories?: string[];
  className?: string;
}

/**
 * Product Catalog Component
 * Complete e-commerce product browsing experience with advanced filtering
 * Features: Search, filtering, sorting, grid/list views, dual pricing display
 */
export function ProductCatalog({ 
  initialProducts = [], 
  featuredCategories = [],
  className = '' 
}: ProductCatalogProps) {
  const { data: session } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { addItem } = useCart();
  
  // State management
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [loading, setLoading] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [showFilters, setShowFilters] = useState(false);
  const [currentSort, setCurrentSort] = useState('featured');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(24);
  const [totalItems, setTotalItems] = useState(0);

  // Filter state
  const [filters, setFilters] = useState<FilterState>({
    search: searchParams.get('search') || '',
    categories: searchParams.get('category')?.split(',').filter(Boolean) || [],
    plantTypes: searchParams.get('plantType') ? [String(searchParams.get('plantType'))] : [],
    sunRequirements: [],
    waterRequirements: [],
    priceRange: [0, 1000],
    inStockOnly: false,
    onSaleOnly: false,
    newArrivals: false,
    bestsellers: false,
    featured: false,
    wholesaleAvailable: false,
    minRating: 0,
    sizeType: '',
    sizeMin: undefined,
    sizeMax: undefined
  });

  // State for all available filter options (fetched separately)
  const [allCategories, setAllCategories] = useState<{id: string, name: string, slug: string}[]>([]);
  const [allPlantTypes, setAllPlantTypes] = useState<string[]>([]);
  const [allSunRequirements, setAllSunRequirements] = useState<string[]>([]);
  const [allWaterRequirements, setAllWaterRequirements] = useState<string[]>([]);

  // Fetch all available filter options
  const fetchFilterOptions = async () => {
    try {
      const response = await fetch('/api/categories');
      if (response.ok) {
        const data = await response.json();
        setAllCategories(data.categories?.map((c: any) => ({id: c.id, name: c.name, slug: c.slug})) || []);
      }
    } catch (error) {
      console.error('Error fetching filter options:', error);
      // Fallback to hardcoded options
      setAllCategories([
        {id: 'shrubs', name: 'Shrubs', slug: 'shrubs'},
        {id: 'evergreens', name: 'Evergreens', slug: 'evergreens'}, 
        {id: 'boxwood', name: 'Boxwood', slug: 'boxwood'},
        {id: 'trees', name: 'Trees', slug: 'trees'},
        {id: 'perennials', name: 'Perennials', slug: 'perennials'},
        {id: 'annuals', name: 'Annuals', slug: 'annuals'}
      ]);
      setAllPlantTypes(['SHRUB', 'TREE', 'PERENNIAL', 'ANNUAL', 'HERB', 'VEGETABLE']);
      setAllSunRequirements(['FULL_SUN', 'PARTIAL_SUN', 'PARTIAL_SHADE', 'FULL_SHADE']);
      setAllWaterRequirements(['LOW', 'MODERATE', 'HIGH']);
    }
  };

  const filterOptions = {
    categories: allCategories.map(c => c.name),
    plantTypes: allPlantTypes,
    sunRequirements: allSunRequirements,
    waterRequirements: allWaterRequirements
  };

      // Load products from API
      const fetchProducts = useCallback(async () => {
        try {
          setLoading(true);
          
          const queryParams = new URLSearchParams();
          queryParams.append('page', currentPage.toString());
          queryParams.append('limit', itemsPerPage.toString());
          queryParams.append('sort', currentSort);
      
      // Add server-side filters to query (API supports single values)
      if (filters.search) queryParams.append('search', filters.search);
      if (filters.categories.length) {
        // Resolve the selected category to its slug for the API
        const selectedCategoryName = filters.categories[0];
        const selectedCategory = allCategories.find(
          c => c.name === selectedCategoryName || c.slug === selectedCategoryName
        );
        if (selectedCategory) {
          queryParams.append('category', selectedCategory.slug);
        } else {
          // Fallback: pass the raw value — the API handles slug/name/id lookup
          queryParams.append('category', selectedCategoryName);
        }
      }
      if (filters.plantTypes.length) queryParams.append('plantType', filters.plantTypes[0]);
      if (filters.sunRequirements.length) queryParams.append('sunRequirement', filters.sunRequirements[0]);
      if (filters.waterRequirements.length) queryParams.append('waterRequirement', filters.waterRequirements[0]);
      if (filters.featured) queryParams.append('featured', 'true');
      // Size facet
      if (filters.sizeType === 'HEIGHT' || filters.sizeType === 'CONTAINER') {
        queryParams.append('sizeType', filters.sizeType);
        if (typeof filters.sizeMin === 'number') {
          queryParams.append('sizeMin', String(filters.sizeMin));
        }
        if (typeof filters.sizeMax === 'number') {
          queryParams.append('sizeMax', String(filters.sizeMax));
        }
      }
      // Note: inStockOnly, onSaleOnly, etc. are handled client-side
      
          const url = `/api/products?${queryParams}`;
          const response = await fetch(url);
          if (!response.ok) throw new Error('Failed to fetch products');
          
          const data = await response.json();
      
      // Transform API data to ensure proper types
      const transformedProducts = (data.products || []).map((product: any) => ({
        ...product,
        retailPrice: parseFloat(product.retailPrice || product.price || 0),
        retailSalePrice: product.retailSalePrice ? parseFloat(product.retailSalePrice) : undefined,
        wholesalePrice: product.wholesalePrice ? parseFloat(product.wholesalePrice) : undefined,
        wholesaleSalePrice: product.wholesaleSalePrice ? parseFloat(product.wholesaleSalePrice) : undefined,
        cost: product.cost ? parseFloat(product.cost) : undefined,
        price: parseFloat(product.retailPrice || product.price || 0), // Legacy field
        averageRating: product.averageRating || 0,
        reviewCount: product.reviewCount || 0,
        featured: product.isFeatured || false,
        bestseller: false, // Not in API yet
        newArrival: false, // Not in API yet
        images: product.primaryImage ? [{ url: product.primaryImage, isPrimary: true }] : [],
      }));
      
      
          setProducts(transformedProducts);
          setTotalItems(data.pagination?.totalCount || 0);
          
        } catch (error) {
          console.error('Error fetching products:', error);
          setProducts([]);
          setTotalItems(0);
        } finally {
          setLoading(false);
        }
  }, [currentPage, itemsPerPage, currentSort, filters.search, filters.categories, filters.plantTypes, filters.sunRequirements, filters.waterRequirements, filters.featured, filters.sizeType, filters.sizeMin, filters.sizeMax, allCategories]);


  // Apply client-side filters for unsupported API filters
  const filteredProducts = useMemo(() => {
    return products.filter(product => {
      // Price range filter (use appropriate price for user)
      const priceInfo = calculatePrice(product, session?.user, 1);
      
      if (priceInfo.displayPrice < filters.priceRange[0] || priceInfo.displayPrice > filters.priceRange[1]) {
        return false;
      }

      // Stock filter
      if (filters.inStockOnly && !product.inStock) {
        return false;
      }

      // Sale filter
      if (filters.onSaleOnly && !product.retailSalePrice && !product.originalPrice) {
        return false;
      }

      // Feature filters
      if (filters.newArrivals && !product.newArrival) {
        return false;
      }
      if (filters.bestsellers && !product.bestseller) {
        return false;
      }
      if (filters.featured && !product.featured && !product.isFeatured) {
        return false;
      }

      // Wholesale available filter
      if (filters.wholesaleAvailable && !product.wholesalePrice && !product.wholesaleDiscountPercent) {
        return false;
      }

      // Rating filter
      if (filters.minRating > 0 && (product.averageRating || 0) < filters.minRating) {
        return false;
      }

      return true;
    });
  }, [products, filters, session?.user]);

  // Sort products
  const sortedProducts = useMemo(() => {
    const sortOption = sortOptions.find(opt => opt.value === currentSort);
    if (!sortOption) return filteredProducts;

    return [...filteredProducts].sort((a, b) => {
      let aValue: any = a[sortOption.field as keyof Product];
      let bValue: any = b[sortOption.field as keyof Product];

      // Special handling for price sorting - use appropriate price for user
      if (sortOption.field === 'retailPrice') {
        aValue = calculatePrice(a, session?.user, 1).displayPrice;
        bValue = calculatePrice(b, session?.user, 1).displayPrice;
      }

      // Handle undefined values
      if (aValue === undefined) aValue = 0;
      if (bValue === undefined) bValue = 0;

      // String comparison
      if (typeof aValue === 'string' && typeof bValue === 'string') {
        const comparison = aValue.localeCompare(bValue);
        return sortOption.direction === 'asc' ? comparison : -comparison;
      }

      // Numeric comparison
      const comparison = aValue - bValue;
      return sortOption.direction === 'asc' ? comparison : -comparison;
    });
  }, [filteredProducts, currentSort, session?.user]);

  // Use products directly since API handles pagination
  const paginatedProducts = sortedProducts;

  const totalPages = Math.ceil(totalItems / itemsPerPage);

  // Load filter options on mount
  useEffect(() => {
    fetchFilterOptions();
  }, []);

  // Resolve slug-based category params once categories are loaded
  useEffect(() => {
    if (!allCategories.length) return;
    const categoryParam = searchParams.get('category');
    if (!categoryParam) return;

    const slugOrNames = categoryParam.split(',').filter(Boolean);
    const resolved = slugOrNames.map(val => {
      // Already a known category name?
      const byName = allCategories.find(c => c.name === val);
      if (byName) return byName.name;
      // Match by slug?
      const bySlug = allCategories.find(c => c.slug === val);
      if (bySlug) return bySlug.name;
      // Case-insensitive name match
      const byNameCI = allCategories.find(c => c.name.toLowerCase() === val.toLowerCase());
      if (byNameCI) return byNameCI.name;
      return val;
    });

    // Only update if the resolved names differ from current filter
    const current = filters.categories.join(',');
    const next = resolved.join(',');
    if (current !== next) {
      setFilters(prev => ({ ...prev, categories: resolved }));
    }
  }, [allCategories, searchParams]);

  // Only trigger API calls when server-side filters change
  const serverSideFilters = useMemo(() => ({
    search: filters.search,
    categories: filters.categories,
    plantTypes: filters.plantTypes,
    sunRequirements: filters.sunRequirements,
    waterRequirements: filters.waterRequirements,
    featured: filters.featured
  }), [filters.search, filters.categories, filters.plantTypes, filters.sunRequirements, filters.waterRequirements, filters.featured]);

      // Initial load of products
      useEffect(() => {
        fetchProducts();
      }, [fetchProducts]);

  // Refetch products when filters change
  useEffect(() => {
    if (currentPage === 1) {
      fetchProducts();
    } else {
      setCurrentPage(1); // Reset to first page when filters change
    }
  }, [filters.search, filters.categories, filters.plantTypes, filters.sunRequirements, filters.waterRequirements, filters.featured, filters.sizeType, filters.sizeMin, filters.sizeMax]);

  // Update URL when filters change
  useEffect(() => {
    const params = new URLSearchParams();
    
    if (filters.search) params.set('search', filters.search);
    if (filters.categories.length) params.set('category', filters.categories.join(','));
    if (filters.plantTypes.length) params.set('plantType', filters.plantTypes[0]);
    if (currentSort !== 'featured') params.set('sort', currentSort);
    if (currentPage !== 1) params.set('page', currentPage.toString());

    const newUrl = params.toString() ? `?${params.toString()}` : '';
    window.history.replaceState(null, '', newUrl);
  }, [filters, currentSort, currentPage]);

  // Handle filter changes
  const handleFilterChange = (key: keyof FilterState, value: any) => {
    setCurrentPage(1); // Reset to first page when filters change
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  const handleCategoryToggle = (category: string) => {
    setCurrentPage(1); // Reset to first page when filters change
    const newCategories = filters.categories.includes(category)
      ? filters.categories.filter(c => c !== category)
      : [...filters.categories, category];
    setFilters(prev => ({ ...prev, categories: newCategories }));
  };

  const clearFilters = () => {
    setFilters({
      search: '',
      categories: [],
      plantTypes: [],
      sunRequirements: [],
      waterRequirements: [],
      priceRange: [0, 1000],
      inStockOnly: false,
      onSaleOnly: false,
      newArrivals: false,
      bestsellers: false,
      featured: false,
      wholesaleAvailable: false,
      minRating: 0,
      sizeType: '',
      sizeMin: undefined,
      sizeMax: undefined
    });
    setCurrentPage(1);
  };

  // Count active filters
  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (filters.search) count++;
    count += filters.categories.length;
    count += filters.plantTypes.length;
    count += filters.sunRequirements.length;
    count += filters.waterRequirements.length;
    if (filters.inStockOnly) count++;
    if (filters.onSaleOnly) count++;
    if (filters.newArrivals) count++;
    if (filters.bestsellers) count++;
    if (filters.featured) count++;
    if (filters.wholesaleAvailable) count++;
    if (filters.minRating > 0) count++;
    if (filters.sizeType === 'HEIGHT' || filters.sizeType === 'CONTAINER') count++;
    return count;
  }, [filters]);

  const isWholesaleUser = isWholesaleEligible(session?.user);

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Products</h1>
          <p className="text-muted-foreground">
            Discover our complete selection of plants and garden supplies
            {isWholesaleUser && (
              <Badge variant="outline" className="ml-2 bg-blue-50 text-blue-700 border-blue-200">
                <Users className="h-3 w-3 mr-1" />
                Wholesale Pricing Active
              </Badge>
            )}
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
          <Select value={currentSort} onValueChange={setCurrentSort}>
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

      <div className="flex gap-6">
        {/* Filters Sidebar */}
        {showFilters && (
          <div className="w-80 space-y-6 flex-shrink-0">
            <Card>
              <CardHeader className="pb-4">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg">Filters</CardTitle>
                  {activeFiltersCount > 0 && (
                    <Button variant="outline" size="sm" onClick={clearFilters}>
                      <X className="h-4 w-4 mr-2" />
                      Clear All
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Search */}
                <div className="space-y-2">
                  <Label>Search Products</Label>
                  <div className="relative">
                    <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
                    <Input
                      placeholder="Search plants, tools..."
                      value={filters.search}
                      onChange={(e) => handleFilterChange('search', e.target.value)}
                      className="pl-10"
                    />
                  </div>
                </div>

                {/* Categories */}
                <Collapsible defaultOpen>
                  <CollapsibleTrigger asChild>
                    <Button variant="ghost" className="w-full justify-between p-0">
                      <span className="font-medium">Categories</span>
                      <ChevronDown className="h-4 w-4" />
                    </Button>
                  </CollapsibleTrigger>
                  <CollapsibleContent className="space-y-2 mt-3">
                    {filterOptions.categories.map(category => (
                      <div key={category} className="flex items-center space-x-2">
                        <Checkbox
                          id={`category-${category}`}
                          checked={filters.categories.includes(category)}
                          onCheckedChange={() => handleCategoryToggle(category)}
                        />
                        <Label htmlFor={`category-${category}`} className="text-sm">
                          {category}
                        </Label>
                      </div>
                    ))}
                  </CollapsibleContent>
                </Collapsible>

                {/* Price Range */}
                <div className="space-y-2">
                  <Label>Price Range</Label>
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

                {/* Size Facet */}
                <div className="space-y-3">
                  <Label>Size</Label>
                  <div className="flex items-center gap-2">
                    <Button
                      variant={(filters.sizeType || '') === 'HEIGHT' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => handleFilterChange('sizeType', (filters.sizeType || '') === 'HEIGHT' ? '' : 'HEIGHT')}
                    >
                      Height (ft)
                    </Button>
                    <Button
                      variant={(filters.sizeType || '') === 'CONTAINER' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => handleFilterChange('sizeType', (filters.sizeType || '') === 'CONTAINER' ? '' : 'CONTAINER')}
                    >
                      Container (gal)
                    </Button>
                  </div>
                  {(filters.sizeType || '') !== '' && (
                    <div className="px-2">
                      <Slider
                        value={[
                          typeof filters.sizeMin === 'number' ? filters.sizeMin : 0,
                          typeof filters.sizeMax === 'number' ? filters.sizeMax : (filters.sizeType === 'HEIGHT' ? 30 : 25)
                        ]}
                        onValueChange={(vals) => {
                          handleFilterChange('sizeMin', vals[0]);
                          handleFilterChange('sizeMax', vals[1]);
                        }}
                        max={filters.sizeType === 'HEIGHT' ? 30 : 25}
                        step={filters.sizeType === 'HEIGHT' ? 0.5 : 1}
                        className="w-full"
                      />
                      <div className="flex justify-between text-sm text-gray-500 mt-1">
                        <span>
                          {(filters.sizeType === 'HEIGHT' ? `${filters.sizeMin ?? 0} ft` : `${filters.sizeMin ?? 0} gal`)}
                        </span>
                        <span>
                          {(filters.sizeType === 'HEIGHT' ? `${filters.sizeMax ?? 30} ft` : `${filters.sizeMax ?? 25} gal`)}
                        </span>
                      </div>
                      <div className="flex justify-end mt-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            handleFilterChange('sizeType', '');
                            handleFilterChange('sizeMin', undefined);
                            handleFilterChange('sizeMax', undefined);
                          }}
                        >
                          Clear Size
                        </Button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Quick Filters */}
                <div className="space-y-3">
                  <Label>Quick Filters</Label>
                  
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="in-stock"
                      checked={filters.inStockOnly}
                      onCheckedChange={(checked) => handleFilterChange('inStockOnly', checked)}
                    />
                    <Label htmlFor="in-stock" className="text-sm">In Stock Only</Label>
                  </div>

                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="on-sale"
                      checked={filters.onSaleOnly}
                      onCheckedChange={(checked) => handleFilterChange('onSaleOnly', checked)}
                    />
                    <Label htmlFor="on-sale" className="text-sm">On Sale</Label>
                  </div>

                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="new-arrivals"
                      checked={filters.newArrivals}
                      onCheckedChange={(checked) => handleFilterChange('newArrivals', checked)}
                    />
                    <Label htmlFor="new-arrivals" className="text-sm">New Arrivals</Label>
                  </div>

                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="bestsellers"
                      checked={filters.bestsellers}
                      onCheckedChange={(checked) => handleFilterChange('bestsellers', checked)}
                    />
                    <Label htmlFor="bestsellers" className="text-sm">Best Sellers</Label>
                  </div>

                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="featured"
                      checked={filters.featured}
                      onCheckedChange={(checked) => handleFilterChange('featured', checked)}
                    />
                    <Label htmlFor="featured" className="text-sm">Featured</Label>
                  </div>

                  {isWholesaleUser && (
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="wholesale-available"
                        checked={filters.wholesaleAvailable}
                        onCheckedChange={(checked) => handleFilterChange('wholesaleAvailable', checked)}
                      />
                      <Label htmlFor="wholesale-available" className="text-sm">
                        <Users className="h-3 w-3 inline mr-1" />
                        Wholesale Available
                      </Label>
                    </div>
                  )}
                </div>

                {/* Plant Requirements */}
                {filterOptions.sunRequirements.length > 0 && (
                  <Collapsible>
                    <CollapsibleTrigger asChild>
                      <Button variant="ghost" className="w-full justify-between p-0">
                        <span className="font-medium">Sun Requirements</span>
                        <ChevronDown className="h-4 w-4" />
                      </Button>
                    </CollapsibleTrigger>
                    <CollapsibleContent className="space-y-2 mt-3">
                      {filterOptions.sunRequirements.map(requirement => (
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
                          <Label htmlFor={`sun-${requirement}`} className="text-sm">
                            {requirement.replace('_', ' ')}
                          </Label>
                        </div>
                      ))}
                    </CollapsibleContent>
                  </Collapsible>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* Product Grid/List */}
        <div className="flex-1">
          {/* Results Header */}
          <div className="flex items-center justify-between mb-6">
            <div className="text-sm text-gray-600">
              Showing {paginatedProducts.length > 0 ? ((currentPage - 1) * itemsPerPage) + 1 : 0}-{Math.min(((currentPage - 1) * itemsPerPage) + paginatedProducts.length, totalItems)} of {totalItems} products
              {filters.search && (
                <span> for "{filters.search}"</span>
              )}
            </div>
            
            <div className="flex items-center space-x-2">
              <Label htmlFor="items-per-page" className="text-sm">Show:</Label>
              <Select value={itemsPerPage.toString()} onValueChange={(value) => setItemsPerPage(Number(value))}>
                <SelectTrigger className="w-20">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="12">12</SelectItem>
                  <SelectItem value="24">24</SelectItem>
                  <SelectItem value="48">48</SelectItem>
                  <SelectItem value="96">96</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-12">
              <RefreshCw className="h-6 w-6 animate-spin mr-2" />
              <span>Loading products...</span>
            </div>
          ) : paginatedProducts.length === 0 ? (
            <div className="text-center py-12">
              <Package className="h-16 w-16 mx-auto text-gray-300 mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No products found</h3>
              <p className="text-gray-500 mb-4">
                Try adjusting your filters or search terms
              </p>
              <Button onClick={clearFilters} variant="outline">
                Clear Filters
              </Button>
            </div>
          ) : (
            <>
              {/* Product Grid/List */}
              <div className={
                viewMode === 'grid' 
                  ? "grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
                  : "space-y-4"
              }>
                {paginatedProducts.map(product => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    showCompactView={viewMode === 'list'}
                    onAddToCart={(productId, quantity) => addItem(product, quantity)}
                    className={viewMode === 'list' ? 'w-full' : ''}
                  />
                ))}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-center space-x-2 mt-8 mb-6">
                  <Button
                    variant="outline"
                    onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                    disabled={currentPage === 1}
                  >
                    Previous
                  </Button>
                  
                  {[...Array(Math.min(5, totalPages))].map((_, index) => {
                    const page = Math.max(1, Math.min(totalPages - 4, currentPage - 2)) + index;
                    if (page > totalPages) return null;
                    
                    return (
                      <Button
                        key={page}
                        variant={currentPage === page ? 'default' : 'outline'}
                        onClick={() => setCurrentPage(page)}
                      >
                        {page}
                      </Button>
                    );
                  })}
                  
                  <Button
                    variant="outline"
                    onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                    disabled={currentPage === totalPages}
                  >
                    Next
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
