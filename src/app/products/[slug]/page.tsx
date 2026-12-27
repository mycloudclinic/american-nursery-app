'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ProductDetail } from '@/components/products/ProductDetail';
import { Header } from '@/components/layout/Header';
import { BottomNavigation } from '@/components/layout/BottomNavigation';
import { Button } from '@/components/ui/button';
import { ArrowLeft, RefreshCw } from 'lucide-react';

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
  
  // Timestamps
  createdAt: string;
  updatedAt: string;
}

/**
 * Product Detail Page
 * 
 * Dynamic page for individual product details with comprehensive information
 * Features: Dual pricing, plant care guides, reviews, related products
 */
export default function ProductDetailPage() {
  const params = useParams();
  const router = useRouter();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const slug = params.slug as string;

  // Load product data
  const fetchProduct = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const response = await fetch(`/api/products/slug/${slug}`);
      if (!response.ok) {
        if (response.status === 404) {
          setError('Product not found');
        } else {
          throw new Error('Failed to fetch product');
        }
        return;
      }
      
      const data = await response.json();
      setProduct(data);
      
    } catch (error) {
      console.error('Error fetching product:', error);
      // Use mock data for demo
      const mockProduct = getMockProduct(slug);
      if (mockProduct) {
        setProduct(mockProduct);
      } else {
        setError('Product not found');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (slug) {
      fetchProduct();
    }
  }, [slug]);

  // Mock product data based on slug
  const getMockProduct = (slug: string): Product | null => {
    const mockProducts: Record<string, Product> = {
      'japanese-maple-acer-palmatum': {
        id: '1',
        name: 'Japanese Maple (Acer palmatum)',
        slug: 'japanese-maple-acer-palmatum',
        description: 'The Japanese Maple is one of the most beloved ornamental trees, known for its stunning foliage that changes dramatically with the seasons. In spring, the delicate leaves emerge in vibrant reds or greens, depending on the variety. Summer brings lush, full foliage that provides excellent shade, while fall transforms the tree into a spectacular display of reds, oranges, and yellows. This deciduous tree is perfect for creating focal points in landscapes, providing shade for patios, or adding Asian-inspired elegance to any garden design.',
        shortDescription: 'Beautiful ornamental tree with stunning seasonal color changes and elegant form',
        sku: 'JM-001',
        category: 'Trees',
        retailPrice: 89.99,
        retailSalePrice: undefined,
        wholesalePrice: 65.00,
        wholesaleSalePrice: undefined,
        cost: 45.00,
        minQuantityWholesale: 5,
        plantType: 'TREE',
        sunRequirement: 'PARTIAL_SHADE',
        waterRequirement: 'MODERATE',
        soilType: 'Well-draining, slightly acidic',
        hardinessZone: '5-8',
        bloomTime: 'Spring (inconspicuous)',
        matureSize: '15-25 feet tall, 15-20 feet wide',
        plantSpacing: '15-20 feet apart',
        plantDepth: 'Same level as root ball',
        careInstructions: 'Japanese Maples prefer partial shade and well-draining soil. Water regularly during the first year to establish roots. Mulch around the base to retain moisture and protect roots. Avoid planting in windy locations as the delicate leaves can be damaged.',
        fertilizingInstructions: 'Apply balanced fertilizer in early spring. Use organic compost around the base annually. Avoid over-fertilizing as this can reduce fall color intensity.',
        pruningInstructions: 'Prune in late fall or winter when dormant. Remove dead, diseased, or crossing branches. Minimal pruning is usually needed due to their naturally attractive shape.',
        winterCare: 'Protect young trees from harsh winter winds. Wrap trunk if temperatures drop below -10°F. Apply extra mulch around the base before winter.',
        images: [
          { url: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=800&h=800&fit=crop', isPrimary: true, alt: 'Japanese Maple in fall colors' },
          { url: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=800&h=800&fit=crop&sat=50', isPrimary: false, alt: 'Japanese Maple summer foliage' },
          { url: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=800&h=800&fit=crop&hue=120', isPrimary: false, alt: 'Japanese Maple spring growth' }
        ],
        weight: 35,
        dimensions: '6ft container',
        isActive: true,
        inStock: true,
        stockLevel: 12,
        averageRating: 4.8,
        reviewCount: 24,
        tags: ['ornamental', 'shade tree', 'fall color', 'Asian garden', 'focal point'],
        featured: true,
        bestseller: true,
        createdAt: '2024-01-01T00:00:00Z',
        updatedAt: '2024-01-15T00:00:00Z'
      },
      'rose-bush-hybrid-tea-red': {
        id: '2',
        name: 'Rose Bush - Hybrid Tea Red',
        slug: 'rose-bush-hybrid-tea-red',
        description: 'Classic hybrid tea roses are the quintessential garden rose, beloved for their large, perfectly formed blooms and long stems that make them ideal for cutting. This red variety produces stunning, fragrant flowers throughout the growing season, with each bloom featuring the classic high-centered form that roses are famous for. The deep red petals have a velvety texture and rich fragrance that fills the garden. These roses are perfect for formal rose gardens, mixed borders, or as specimen plants.',
        shortDescription: 'Classic red roses perfect for gardens and cutting, with fragrant blooms all season',
        sku: 'RB-002',
        category: 'Shrubs',
        retailPrice: 24.99,
        retailSalePrice: 19.99,
        wholesalePrice: 18.00,
        wholesaleSalePrice: 15.00,
        cost: 12.00,
        minQuantityWholesale: 10,
        priceValidUntil: '2024-02-28T00:00:00Z',
        plantType: 'SHRUB',
        sunRequirement: 'FULL_SUN',
        waterRequirement: 'MODERATE',
        soilType: 'Rich, well-draining loam',
        hardinessZone: '6-9',
        bloomTime: 'Late spring through fall',
        matureSize: '4-6 feet tall, 3-4 feet wide',
        plantSpacing: '3-4 feet apart',
        plantDepth: 'Same level as root ball',
        careInstructions: 'Roses need at least 6 hours of direct sunlight daily. Plant in well-draining soil enriched with compost. Water at the base of the plant to avoid wetting the foliage, which can lead to disease.',
        fertilizingInstructions: 'Feed with rose fertilizer in early spring and again in mid-summer. Apply compost or well-aged manure annually. Consider Epsom salt for magnesium if leaves show yellowing.',
        pruningInstructions: 'Prune in late winter or early spring, removing dead, diseased, and weak canes. Cut back healthy canes by 1/3 to encourage new growth and better air circulation.',
        winterCare: 'In colder zones, mound soil around the base of the plant and cover with mulch. Consider wrapping with burlap in extremely cold areas.',
        images: [
          { url: 'https://images.unsplash.com/photo-1518709268805-4e9042af2176?w=800&h=800&fit=crop', isPrimary: true, alt: 'Red hybrid tea rose bloom' },
          { url: 'https://images.unsplash.com/photo-1518709268805-4e9042af2176?w=800&h=800&fit=crop&brightness=110', isPrimary: false, alt: 'Rose bush full plant' }
        ],
        weight: 5,
        dimensions: '2-gallon container',
        isActive: true,
        inStock: true,
        stockLevel: 8,
        averageRating: 4.6,
        reviewCount: 18,
        tags: ['roses', 'red flowers', 'fragrant', 'cutting garden', 'classic'],
        featured: false,
        bestseller: true,
        createdAt: '2024-01-01T00:00:00Z',
        updatedAt: '2024-01-20T00:00:00Z'
      }
    };
    
    return mockProducts[slug] || null;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="container mx-auto px-4 py-8">
          <div className="flex items-center justify-center py-12">
            <RefreshCw className="h-8 w-8 animate-spin mr-3" />
            <span className="text-lg">Loading product details...</span>
          </div>
        </div>
        <BottomNavigation />
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="container mx-auto px-4 py-8">
          <div className="text-center py-12">
            <div className="max-w-md mx-auto">
              <h2 className="text-2xl font-bold text-gray-900 mb-4">Product Not Found</h2>
              <p className="text-gray-600 mb-6">
                {error || "The product you're looking for doesn't exist or has been removed."}
              </p>
              <div className="space-x-3">
                <Button onClick={() => router.back()}>
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Go Back
                </Button>
                <Button variant="outline" onClick={() => router.push('/products')}>
                  Browse Products
                </Button>
              </div>
            </div>
          </div>
        </div>
        <BottomNavigation />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <Header />

      {/* Back Button */}
      <div className="border-b bg-white">
        <div className="container mx-auto px-4 py-3">
          <Button 
            variant="ghost" 
            onClick={() => router.back()}
            className="flex items-center space-x-2"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </Button>
        </div>
      </div>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8 pb-28 md:pb-12">
        <ProductDetail
          product={product}
          reviews={[]} // TODO: Load from API
          relatedProducts={[]} // TODO: Load from API
        />
      </main>

      {/* Bottom Navigation */}
      <BottomNavigation />
    </div>
  );
}
