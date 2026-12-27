'use client';

import React, { Suspense } from 'react';
import { ProductCatalog } from '@/components/products/ProductCatalog';
import { AppLayout } from '@/components/layout/AppLayout';

/**
 * Products Page
 * 
 * Main product catalog page with comprehensive browsing features
 * Features: Advanced filtering, dual pricing display, search, sorting
 */
function ProductsPageContent() {
  return (
    <AppLayout>
      <div className="container mx-auto px-4 py-8">
        <ProductCatalog />
      </div>
    </AppLayout>
  );
}

// useSearchParams() needs a Suspense boundary for the page to prerender.
export default function ProductsPage() {
  return (
    <Suspense fallback={null}>
      <ProductsPageContent />
    </Suspense>
  );
}
