import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Shop All Moissanite Rings, Bands & Fine Jewelry',
  description:
    'Browse 280+ handcrafted GRA-certified VVS1 D-Color Moissanite solitaire rings, bridal sets, eternity bands, necklaces, and earrings by ForeverJewells India.',
  alternates: {
    canonical: 'https://www.foreverjewells.com/shop',
  },
  openGraph: {
    title: 'Shop All Jewelry | ForeverJewells India',
    description:
      'Explore certified VVS1 Moissanite rings, BIS hallmarked 14K/18K gold, and 925 silver jewelry handcrafted in Jaipur.',
    url: 'https://www.foreverjewells.com/shop',
    siteName: 'ForeverJewells',
    type: 'website',
  },
};

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return children;
}

