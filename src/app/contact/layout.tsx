import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Contact Us & Custom Bespoke Jewelry Studio (Jaipur, India)',
  description:
    'Consult directly with ForeverJewells master artisans in Jaipur for custom engagement rings, bespoke CAD jewelry designs, and ring sizing support.',
  alternates: {
    canonical: 'https://www.foreverjewells.com/contact',
  },
};

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return children;
}

