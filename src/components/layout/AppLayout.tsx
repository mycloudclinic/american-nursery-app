'use client';

import React from 'react';
import { Header } from './Header';
import { BottomNavigation } from './BottomNavigation';

interface AppLayoutProps {
  children: React.ReactNode;
  showNavigation?: boolean;
}

/**
 * App Layout Component
 * Provides consistent header and bottom navigation across pages
 * Can be optionally disabled for special pages (auth, admin, etc.)
 */
export function AppLayout({ children, showNavigation = true }: AppLayoutProps) {
  if (!showNavigation) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="pb-16">
        {children}
      </main>
      <BottomNavigation />
    </div>
  );
}
