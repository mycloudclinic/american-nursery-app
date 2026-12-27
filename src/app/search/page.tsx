'use client';

import React from 'react';
import { useSearchParams } from 'next/navigation';
import { AdvancedSearch } from '@/components/search/AdvancedSearch';
import { AppLayout } from '@/components/layout/AppLayout';

/**
 * Search Page
 * 
 * Advanced search interface with comprehensive filtering and discovery features
 * Features: Intelligent search, faceted filtering, suggestions, recent searches
 */
export default function SearchPage() {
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