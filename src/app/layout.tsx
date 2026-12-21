import type { Metadata } from 'next';
import { Suspense, type ReactNode } from 'react';
import { StudioProvider } from '@/lib/StudioProvider';
import { WorkflowProvider } from '@/lib/WorkflowProvider';
import { Chrome } from '@/components/Chrome';
import './globals.css';
export const metadata: Metadata = {
  title: 'Inventory studio | MIDAS + Brewventory',
  description: 'Explore how fictional plants can use spare stock, reconsider a purchase and review the estimated savings.',
  icons: { icon: '/icons/inventory.png' },
  robots: { index: false, follow: false },
};
export default function RootLayout({children}:{children:ReactNode}) {return <html lang="en"><body><Suspense fallback={<main className="panel"><h1>Inventory studio</h1><p>Preparing the local scenario…</p></main>}><StudioProvider><WorkflowProvider><Chrome>{children}</Chrome></WorkflowProvider></StudioProvider></Suspense></body></html>;}
