'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { AdvancedSearch } from '@/components/search/AdvancedSearch';
import { AppLayout } from '@/components/layout/AppLayout';

/**
 * Search Page
 * 
 * Advanced search interface with comprehensive filtering and discovery features
 * Features: Intelligent search, faceted filtering, suggestions, recent searches
 */
function SearchPageContent() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get('q') || '';

  return (
    <AppLayout>
      <div className="container mx-auto px-4 py-8">
        <AdvancedSearch initialQuery={initialQuery} />
      </div>
    </AppLayout>
  );
}

// useSearchParams() needs a Suspense boundary for the page to prerender.
export default function SearchPage() {
  return (
    <Suspense fallback={null}>
      <SearchPageContent />
    </Suspense>
  );
}
