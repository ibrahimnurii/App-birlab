import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = { title: 'BIRLAB — Loyalty OS', description: 'Loyalty, commerce and customer insights in one workspace.' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="az"><body>{children}</body></html>; }